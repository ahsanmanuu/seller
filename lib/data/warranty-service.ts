import fs from 'fs';
import path from 'path';
import { ordersService } from './orders';
import { productsService } from './products';
import { getOrderDelivery } from './order-delivery-service';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { emitRealtimeEvent } from '../realtime/event-bus';

// Warranty vault records derived from delivered orders × seller product
// warranty specs (additive JSON store; order/product pipelines unchanged).
// A warranty is applicable only when the seller's product specs declare one.

export interface WarrantyClaim {
  id: string;
  serviceType: string;
  issue: string;
  status: 'REQUESTED' | 'RESOLVED' | 'CLOSED';
  requestedAt: string;
  resolvedAt?: string;
  resolution?: string;
  resolvedBy?: string;
}

export interface WarrantyRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  productId: string;
  productTitle: string;
  storeId: string;
  customerEmail: string;
  customerName: string;
  serialNumber: string;
  warrantyText: string;
  warrantyDetails?: string;
  claimUrl?: string;
  productImage?: string;
  pricePaid?: number;
  quantity?: number;
  deliveredAt?: string | null;
  warrantyMonths: number | null; // null = lifetime
  purchasedAt: string;
  expiresAt: string | null; // null = lifetime
  claims: WarrantyClaim[];
  createdAt: string;
  updatedAt: string;
}

export type WarrantyDisplayStatus = 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'CLAIM_PENDING' | 'LIFETIME';

const FILE = path.resolve(process.cwd(), 'data', 'warranties.json');

function readAll(): WarrantyRecord[] {
  try {
    if (!fs.existsSync(FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.records) ? parsed.records : [];
  } catch {
    return [];
  }
}

function writeAll(records: WarrantyRecord[]) {
  const dir = path.dirname(FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(records, null, 2), 'utf-8');
  emitRealtimeEvent({ table: 'customer_warranties', eventType: 'UPDATE', storeId: null, recordId: 'warranties' });
  if (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') {
    import('../storage/supabase-settings-sync')
      .then((m) => m.syncWarrantiesToSupabaseSilently(records))
      .catch(() => {});
  }
}

export function parseWarrantyMonths(texts: Array<string | undefined | null>): { months: number | null; text: string } | null {
  const combined = texts.filter(Boolean).join(' • ').trim();
  if (!combined) return null;
  if (/lifetime/i.test(combined)) return { months: null, text: combined };
  const yearMatch = combined.match(/(\d+)\s*(?:year|yr)s?/i);
  if (yearMatch) return { months: Math.max(1, parseInt(yearMatch[1], 10)) * 12, text: combined };
  const monthMatch = combined.match(/(\d+)\s*(?:month|mo)s?/i);
  if (monthMatch) return { months: Math.max(1, parseInt(monthMatch[1], 10)), text: combined };
  // Warranty declared but no explicit period parseable -> default 12 months
  if (/warranty|guarantee/i.test(combined)) return { months: 12, text: combined };
  return null;
}

function addMonths(iso: string, months: number): string {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}

function displayStatus(r: WarrantyRecord, now = new Date()): WarrantyDisplayStatus {
  if ((r.claims || []).some((c) => c.status === 'REQUESTED')) return 'CLAIM_PENDING';
  if (!r.expiresAt) return 'LIFETIME';
  const exp = new Date(r.expiresAt).getTime();
  if (exp < now.getTime()) return 'EXPIRED';
  if (exp - now.getTime() <= 30 * 24 * 3600 * 1000) return 'EXPIRING_SOON';
  return 'ACTIVE';
}

export function withStatus(r: WarrantyRecord) {
  return { ...r, displayStatus: displayStatus(r) };
}

async function deriveForEmail(email: string): Promise<WarrantyRecord[]> {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return [];
  const orders = (await ordersService.list().catch(() => [] as any[])) as any[];
  const mine = orders.filter((o) => String(o.email || '').trim().toLowerCase() === target);
  const records = readAll();
  const byId = new Map(records.map((r) => [r.id, r]));
  let changed = false;

  for (const order of mine) {
    const delivery = getOrderDelivery(order.id);
    const deliveredAt = delivery?.milestones?.delivered || null;
    const stateStr = `${order.fulfillmentStatus || ''} ${order.status || ''}`.toLowerCase();
    const isDelivered = Boolean(deliveredAt) || (/delivered/.test(stateStr) && !/out_for|out for/.test(stateStr));
    if (!isDelivered) continue;
    const purchasedAt = order.createdAt || deliveredAt || order.updatedAt || new Date().toISOString();
    const coverageStart = deliveredAt || purchasedAt;
    const items = Array.isArray(order.items) ? order.items : [];
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const productId = String(item.productId || item.product?.id || '');
      const existingId = `war_${String(order.id).replace(/[^a-zA-Z0-9_-]/g, '')}_${idx}`;
      if (byId.has(existingId)) {
        // Backfill relevance fields once (image/terms) for pre-existing records
        const existing = byId.get(existingId)!;
        if (!existing.productImage && !existing.warrantyDetails && productId) {
          try {
            const product: any = await productsService.get(productId, order.storeId);
            if (product) {
              existing.productImage = product.coverImageUrl || (Array.isArray(product.images) ? product.images[0] : undefined) || product.image || undefined;
              existing.warrantyDetails = product.warrantyDetails || undefined;
              existing.claimUrl = product.warrantyClaimUrl || undefined;
              existing.pricePaid = Number(item.price || 0) || existing.pricePaid;
              existing.quantity = Number(item.quantity || 1) || existing.quantity;
              existing.deliveredAt = deliveredAt || existing.deliveredAt || null;
              existing.updatedAt = new Date().toISOString();
              changed = true;
            }
          } catch {}
        }
        continue; // already derived — avoid repeat product lookups
      }
      let warrantyInfo: { months: number | null; text: string } | null = null;
      let productTitle = item.product?.name || item.name || productId || 'Product';
      let productImage: string | undefined;
      let warrantyDetails: string | undefined;
      let claimUrl: string | undefined;
      if (productId) {
        try {
          const product: any = await productsService.get(productId, order.storeId);
          if (product) {
            productTitle = product.title || product.name || productTitle;
            productImage = product.coverImageUrl || (Array.isArray(product.images) ? product.images[0] : undefined) || product.image || undefined;
            const specs: any = (product as any).specs || {};
            warrantyDetails = product.warrantyDetails || specs['Warranty Details'] || undefined;
            claimUrl = product.warrantyClaimUrl || specs['Warranty Claim Portal'] || undefined;
            warrantyInfo = parseWarrantyMonths([
              (product as any).warranty,
              (product as any).warrantyDetails,
              specs.Warranty,
              specs['Warranty Details'],
              Array.isArray((product as any).highlights) ? (product as any).highlights.join(' ') : undefined,
            ]);
          }
        } catch {}
      }
      if (!warrantyInfo) continue; // only applicable (warranty-bearing) products
      const id = `war_${String(order.id).replace(/[^a-zA-Z0-9_-]/g, '')}_${idx}`;
      if (!byId.has(id)) {
        const digits = String(order.orderNumber || order.id).replace(/\D/g, '').padStart(6, '0').slice(-6);
        const rec: WarrantyRecord = {
          id,
          orderId: order.id,
          orderNumber: order.orderNumber || order.id,
          productId,
          productTitle,
          storeId: order.storeId || '',
          customerEmail: target,
          customerName: order.customerName || '',
          serialNumber: `SN-${digits}-${idx + 1}`,
          warrantyText: warrantyInfo.text,
          warrantyDetails,
          claimUrl,
          productImage,
          pricePaid: Number(item.price || 0) || undefined,
          quantity: Number(item.quantity || 1),
          deliveredAt: deliveredAt || null,
          warrantyMonths: warrantyInfo.months,
          purchasedAt: String(purchasedAt),
          expiresAt: warrantyInfo.months ? addMonths(String(coverageStart), warrantyInfo.months) : null,
          claims: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        byId.set(id, rec);
        records.push(rec);
        changed = true;
      }
    }
  }
  if (changed) writeAll(records);
  return records
    .filter((r) => r.customerEmail === target)
    .sort((a, b) => String(a.expiresAt || '9999').localeCompare(String(b.expiresAt || '9999')));
}

export async function listBuyerWarranties(email: string) {
  const records = await deriveForEmail(email);
  return records.map(withStatus);
}

export function listStoreWarranties(storeId: string) {
  const target = normalizeTenantStoreId(storeId, '');
  return readAll()
    .filter((r) => isTenantMatch(r.storeId, target))
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .map(withStatus);
}

export function listAllWarranties() {
  return readAll()
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .map(withStatus);
}

export function findWarranty(id: string): WarrantyRecord | null {
  return readAll().find((r) => r.id === id) || null;
}

export function requestWarrantyService(
  warrantyId: string,
  input: { serviceType: string; issue: string }
): WarrantyRecord {
  const records = readAll();
  const rec = records.find((r) => r.id === warrantyId);
  if (!rec) throw new Error('Warranty not found.');
  if (rec.expiresAt && new Date(rec.expiresAt).getTime() < Date.now()) {
    throw new Error('This warranty has expired and can no longer be claimed.');
  }
  if (!input.issue?.trim()) throw new Error('Please describe the issue.');
  const claim: WarrantyClaim = {
    id: `wcl_${Date.now().toString(36)}_${Math.floor(Math.random() * 100000).toString(36)}`,
    serviceType: String(input.serviceType || 'SERVICE').toUpperCase(),
    issue: input.issue.trim(),
    status: 'REQUESTED',
    requestedAt: new Date().toISOString(),
  };
  rec.claims = [...(rec.claims || []), claim];
  rec.updatedAt = new Date().toISOString();
  writeAll(records);
  return rec;
}

export function resolveWarrantyClaim(
  warrantyId: string,
  claimId: string,
  input: { resolution?: string; status?: 'RESOLVED' | 'CLOSED'; resolvedBy?: string }
): WarrantyRecord {
  const records = readAll();
  const rec = records.find((r) => r.id === warrantyId);
  if (!rec) throw new Error('Warranty not found.');
  const claim = (rec.claims || []).find((c) => c.id === claimId);
  if (!claim) throw new Error('Claim not found.');
  claim.status = input.status || 'RESOLVED';
  claim.resolution = input.resolution || 'Serviced under warranty.';
  claim.resolvedAt = new Date().toISOString();
  claim.resolvedBy = input.resolvedBy || 'Seller/Admin';
  rec.updatedAt = new Date().toISOString();
  writeAll(records);
  return rec;
}
