import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { safeSupabaseUpsert } from '../geo/persist-location';
import { normalizeTenantStoreId } from '../security/tenant';
import { emitRealtimeEvent } from '../realtime/event-bus';

// Delivery meta per order: milestone timestamps, carrier/AWB copy,
// delivery instructions, contact numbers, and the delivery OTP.
// Stored additively alongside the existing order record (no schema
// migration, existing order workflows untouched). Seller/admin updates
// flow in through their existing order-status surfaces; the buyer
// dashboard polls it silently via /api/buyer/orders/:delivery below.

export type MilestoneKey = 'confirmed' | 'quality_pass' | 'dispatched' | 'out_for_delivery' | 'delivered';

export const MILESTONE_DEFS: Array<{ key: MilestoneKey; label: string }> = [
  { key: 'confirmed', label: 'Order Confirmed' },
  { key: 'quality_pass', label: 'Quality Pass' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export interface OrderDeliveryMeta {
  orderId: string;
  orderNumber?: string;
  storeId?: string;
  carrier?: string;
  awb?: string;
  instructions?: string;
  contactPhone?: string;
  milestones: Partial<Record<MilestoneKey, string>>;
  otp?: string;
  otpStatus?: 'pending' | 'verified' | 'expired';
  otpGeneratedAt?: string;
  otpVerifiedAt?: string;
  otpAttempts?: number;
  promoCode?: string;
  discount?: number;
  subtotal?: number;
  shipping?: number;
  paymentMethod?: string;
  invoiceNumber?: string;
  invoiceGeneratedAt?: string;
  updatedAt: string;
}

const FILE = path.resolve(process.cwd(), 'data', 'order-delivery.json');

function readAll(): Record<string, OrderDeliveryMeta> {
  try {
    if (!fs.existsSync(FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, OrderDeliveryMeta>) {
  const dir = path.dirname(FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(all, null, 2), 'utf-8');
  emitRealtimeEvent({ table: 'order_tracking_events', eventType: 'UPDATE', storeId: null, recordId: 'delivery' });
}

export function getOrderDelivery(orderId: string): OrderDeliveryMeta | null {
  return readAll()[orderId] || null;
}

export function listAllDeliveries(): OrderDeliveryMeta[] {
  return Object.values(readAll()).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function upsert(orderId: string, patch: Partial<OrderDeliveryMeta>): OrderDeliveryMeta {
  const all = readAll();
  const now = new Date().toISOString();
  const current: OrderDeliveryMeta = all[orderId] || {
    orderId,
    milestones: {},
    otpStatus: 'expired',
    updatedAt: now,
  };
  const next: OrderDeliveryMeta = {
    ...current,
    ...patch,
    milestones: { ...(current.milestones || {}), ...(patch.milestones || {}) },
    updatedAt: now,
  };
  all[orderId] = next;
  writeAll(all);
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    const sid = normalizeTenantStoreId(next.storeId || 'artisancrafts', 'artisancrafts');
    void (async () => {
      try {
        const { data: existing } = await supabaseAdmin!
          .from('store_settings')
          .select('settings')
          .eq('store_id', sid)
          .maybeSingle();
        const prev = (existing?.settings && typeof existing.settings === 'object' ? existing.settings : {}) as Record<string, any>;
        const prevDeliveries = (prev.orderDeliveries && typeof prev.orderDeliveries === 'object' ? prev.orderDeliveries : {}) as Record<string, any>;
        await safeSupabaseUpsert(
          'store_settings',
          {
            store_id: sid,
            settings: {
              ...prev,
              orderDeliveries: { ...prevDeliveries, [orderId]: next },
              updatedAt: now,
            },
            updated_at: now,
          },
          'store_id'
        );
      } catch {}
    })();
  }
  return next;
}

export function recordMilestone(
  orderId: string,
  milestone: MilestoneKey,
  extra?: { orderNumber?: string; storeId?: string; awb?: string; carrier?: string; at?: string }
): OrderDeliveryMeta {
  const current = getOrderDelivery(orderId);
  const at = extra?.at || new Date().toISOString();
  const milestones = { ...(current?.milestones || {}) };
  // Fill any earlier milestones that were skipped, in order, at same timestamp.
  const idx = MILESTONE_DEFS.findIndex((d) => d.key === milestone);
  for (let i = 0; i <= idx; i++) {
    const key = MILESTONE_DEFS[i].key;
    if (!milestones[key]) milestones[key] = at;
  }
  const patch: Partial<OrderDeliveryMeta> = {
    milestones,
    orderNumber: extra?.orderNumber || current?.orderNumber,
    storeId: extra?.storeId || current?.storeId,
  };
  if (extra?.awb) patch.awb = extra.awb;
  if (extra?.carrier) patch.carrier = extra.carrier;
  // Reaching out-for-delivery auto-issues an OTP if none is active.
  if (milestone === 'out_for_delivery' && current?.otpStatus !== 'pending') {
    patch.otp = generateOtp();
    patch.otpStatus = 'pending';
    patch.otpGeneratedAt = at;
    patch.otpAttempts = 0;
  }
  if (milestone === 'delivered' && current?.otpStatus === 'pending') {
    patch.otpStatus = 'verified';
    patch.otpVerifiedAt = at;
  }
  return upsert(orderId, patch);
}

export function updateDeliveryFields(
  orderId: string,
  fields: { carrier?: string; awb?: string; instructions?: string; contactPhone?: string; orderNumber?: string; storeId?: string; promoCode?: string; discount?: number; subtotal?: number; shipping?: number; paymentMethod?: string; invoiceNumber?: string; invoiceGeneratedAt?: string }
): OrderDeliveryMeta {
  const patch: Partial<OrderDeliveryMeta> = {};
  if (fields.carrier !== undefined) patch.carrier = fields.carrier;
  if (fields.awb !== undefined) patch.awb = fields.awb;
  if (fields.instructions !== undefined) patch.instructions = fields.instructions;
  if (fields.contactPhone !== undefined) patch.contactPhone = fields.contactPhone;
  if (fields.promoCode !== undefined) patch.promoCode = fields.promoCode;
  if (fields.discount !== undefined) patch.discount = fields.discount;
  if (fields.subtotal !== undefined) patch.subtotal = fields.subtotal;
  if (fields.shipping !== undefined) patch.shipping = fields.shipping;
  if (fields.paymentMethod !== undefined) patch.paymentMethod = fields.paymentMethod;
  if (fields.invoiceNumber !== undefined) patch.invoiceNumber = fields.invoiceNumber;
  if (fields.invoiceGeneratedAt !== undefined) patch.invoiceGeneratedAt = fields.invoiceGeneratedAt;
  if (fields.orderNumber) patch.orderNumber = fields.orderNumber;
  if (fields.storeId) patch.storeId = fields.storeId;
  return upsert(orderId, patch);
}

export function generateOtpValue(): string {
  return String(crypto.randomInt(100000, 1000000));
}
function generateOtp(): string {
  return generateOtpValue();
}

export function issueDeliveryOtp(orderId: string, extra?: { orderNumber?: string; storeId?: string }): OrderDeliveryMeta {
  const at = new Date().toISOString();
  return upsert(orderId, {
    otp: generateOtp(),
    otpStatus: 'pending',
    otpGeneratedAt: at,
    otpAttempts: 0,
    orderNumber: extra?.orderNumber,
    storeId: extra?.storeId,
  });
}

export function verifyDeliveryOtp(
  orderId: string,
  otp: string
): { ok: boolean; delivery: OrderDeliveryMeta | null; error?: string } {
  const current = getOrderDelivery(orderId);
  if (!current || !current.otp || current.otpStatus !== 'pending') {
    return { ok: false, delivery: current, error: 'No active delivery OTP for this order.' };
  }
  const attempts = (current.otpAttempts || 0) + 1;
  if (String(otp || '').trim() !== String(current.otp)) {
    const next = upsert(orderId, { otpAttempts: attempts, ...(attempts >= 5 ? { otpStatus: 'expired' as const } : {}) });
    return { ok: false, delivery: next, error: attempts >= 5 ? 'OTP expired after 5 incorrect attempts. Ask the seller to reissue.' : 'Incorrect OTP.' };
  }
  const at = new Date().toISOString();
  const milestones = { ...(current.milestones || {}) };
  for (const def of MILESTONE_DEFS) if (!milestones[def.key]) milestones[def.key] = at;
  const delivery = upsert(orderId, { otpStatus: 'verified', otpVerifiedAt: at, otpAttempts: attempts, milestones });
  return { ok: true, delivery };
}

export function mapFulfillmentToMilestone(fulfillmentStatus?: string | null, status?: string | null): MilestoneKey | null {
  const s = `${fulfillmentStatus || ''} ${status || ''}`.toLowerCase();
  if (/deliver/.test(s) && !/out_for|out for/.test(s)) return 'delivered';
  if (/out_for|out for/.test(s)) return 'out_for_delivery';
  if (/ship|dispatch|transit|fulfilled/.test(s)) return 'dispatched';
  if (/processing|confirmed/.test(s)) return 'quality_pass';
  return null;
}
