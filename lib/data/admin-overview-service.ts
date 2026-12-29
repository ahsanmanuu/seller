import fs from 'fs';
import path from 'path';
import { listAllKycRecords, MEMBERSHIP_PLAN_RULES, computeDaysRemaining, getKycLastMutatedAt, type StoreKycRecord } from './kyc-service';
import { listAllSupportTickets, type SupportConversation } from './support-service';
import { listAllWarranties, withStatus, type WarrantyRecord } from './warranty-service';
import { ordersService } from './orders';
import { getTenantStoreAliases, normalizeTenantStoreId } from '../security/tenant';
import { prisma } from '../prisma';
import { resolvePublishedStoreUrl } from '../branding/store-url';
import {
  fetchSupabaseDomainStates,
  fetchSupabaseStoresAndSettings,
  fetchSupabaseSupportTickets,
  fetchSupabaseUsers,
  fetchSupabaseWarranties,
} from '../storage/supabase-settings-sync';
import { registerRealtimeCacheInvalidator } from '../realtime/event-bus';

const EPHEMERAL_ADMIN_TEST_ID_RE =
  /(?:^|[-_])(kyc_iso|kyc_guard|kyc_full|kyc_exp|upi_flow|support_iso|support_flow|support_exp|sup_a|sup_b|sup_exp|ord_test|wallet_pay|wallet_iso|fb_exp|fb_iso|fb_rem|sub_guard|cf_flow|cf_live|soc_sched|soc_a|soc_b|soc_crud|soc_pub|soc_exp|crm_test|int_test|polstore|polver|antigravity_e2e|audit|smoke|test)[-_]|^ld_\d|_\d{12,}(?:_|$)|^ORD-(?:PAY|WA)-/i;
const EPHEMERAL_ADMIN_TEST_EMAIL_RE =
  /(?:^user_\d{10,}@|^acct\.test\.|@example\.com$|@test\.in$|@buyer\.in$|^=cmd\(|^support@sellerhub\.in$)/i;

export function isEphemeralAdminTestRecord(raw: unknown): boolean {
  if (process.env.VITEST || process.env.SHOW_TEST_RECORDS_IN_ADMIN === '1') return false;
  const s = String(raw || '').trim();
  if (!s) return false;
  return EPHEMERAL_ADMIN_TEST_ID_RE.test(s) || EPHEMERAL_ADMIN_TEST_EMAIL_RE.test(s);
}

async function listFilteredAdminKycs(): Promise<StoreKycRecord[]> {
  const all = await listAllKycRecords();
  return all.filter(
    (k) => !isEphemeralAdminTestRecord(k?.storeId) && !isEphemeralAdminTestRecord(k?.owner?.email)
  );
}

async function listFilteredAdminOrders(): Promise<any[]> {
  const all = await ordersService.list();
  return all.filter(
    (o: any) =>
      !isEphemeralAdminTestRecord(o?.storeId) &&
      !isEphemeralAdminTestRecord(o?.id) &&
      !isEphemeralAdminTestRecord(o?.orderNumber) &&
      !isEphemeralAdminTestRecord(o?.email)
  );
}

/**
 * Normalizes mixed historical order.total units into canonical paise.
 * - Real checkout orders (e.g. SOV-*) store order.total in RUPEES while item.price is in PAISE.
 * - Legacy seeded orders (ord_101..ord_120) store both order.total and item.price in RUPEES.
 * - Automated test orders (ord_test_*, wallet_pay_*, wallet_iso_*, ORD-PAY-*, ORD-WA-*) store PAISE.
 */
export function normalizeOrderTotalPaise(order: any): number {
  const raw = Number(order?.total ?? order?.total_amount ?? 0);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  const items = Array.isArray(order?.items) ? order.items : [];
  const itemSum = items.reduce(
    (s: number, it: any) =>
      s + Number(it?.price ?? it?.unitPrice ?? it?.product?.price ?? 0) * Math.max(1, Number(it?.quantity || 1)),
    0
  );
  if (itemSum > 0 && Math.abs(raw * 100 - itemSum) <= Math.max(500, itemSum * 0.25)) {
    return Math.round(raw * 100);
  }
  const idHint = `${order?.storeId || ''} ${order?.id || ''} ${order?.orderNumber || ''}`;
  if (/(ord_test_|wallet_pay_|wallet_iso_|ORD-PAY-|ORD-WA-)/i.test(idHint)) {
    return Math.round(raw);
  }
  if (itemSum > 0 && Math.abs(raw - itemSum) <= Math.max(500, itemSum * 0.25)) {
    return Math.round(raw * 100);
  }
  return raw >= 100000 && raw % 100 === 0 ? Math.round(raw) : Math.round(raw * 100);
}

function normalizeOrderItemUnitPaise(item: any, order: any): number {
  const price = Number(item?.price ?? item?.unitPrice ?? item?.product?.price ?? 0);
  if (!Number.isFinite(price) || price <= 0) return 0;
  const rawTotal = Number(order?.total ?? order?.total_amount ?? 0);
  const rawSubtotal = Number(order?.subtotal ?? 0);
  const items = Array.isArray(order?.items) ? order.items : [];
  const itemSum = items.reduce(
    (s: number, it: any) =>
      s + Number(it?.price ?? it?.unitPrice ?? it?.product?.price ?? 0) * Math.max(1, Number(it?.quantity || 1)),
    0
  );
  // Real checkout orders store item.price in PAISE while order.total/subtotal are in RUPEES.
  if (rawTotal > 0 && itemSum > 0 && Math.abs(rawTotal * 100 - itemSum) <= Math.max(500, itemSum * 0.25)) {
    return Math.round(price);
  }
  if (rawSubtotal > 0 && itemSum > 0 && Math.abs(rawSubtotal * 100 - itemSum) <= Math.max(500, itemSum * 0.15)) {
    return Math.round(price);
  }
  // If sum of raw item prices exceeds the order total (e.g. ₹34 item = 3400 paise + ₹150 shipping => total 184),
  // item.price is unambiguously already in paise (never multiply by 100 again).
  if (rawTotal > 0 && itemSum > rawTotal * 1.05) {
    return Math.round(price);
  }
  const idHint = `${order?.storeId || ''} ${order?.id || ''} ${order?.orderNumber || ''}`;
  if (/(ord_test_|wallet_pay_|wallet_iso_|ORD-PAY-|ORD-WA-)/i.test(idHint)) {
    return Math.round(price);
  }
  return price >= 100000 && price % 100 === 0 ? Math.round(price) : Math.round(price * 100);
}

async function loadMergedAdminStores(): Promise<{
  rankings: any[];
  storeNames: Map<string, string>;
  registeredStoreIds: string[];
}> {
  const [dbStores, dbSettings, cloud, dbDeployments, dbArtifacts] = await Promise.all([
    prisma.store
      .findMany({
        select: {
          id: true,
          slug: true,
          name: true,
          ownerEmail: true,
          address: true,
          city: true,
          state: true,
          pincode: true,
          country: true,
          latitude: true,
          longitude: true,
        },
      })
      .catch(() => [] as any[]),
    prisma.storeSettings
      .findMany({
        select: {
          storeId: true,
          email: true,
          phone: true,
          address: true,
          city: true,
          state: true,
          pincode: true,
          country: true,
          latitude: true,
          longitude: true,
          socialLinks: true,
          logoUrl: true,
        },
      })
      .catch(() => [] as any[]),
    fetchSupabaseStoresAndSettings().catch(() => ({ stores: [], settingsRows: [], storeByKey: new Map() })),
    prisma.publishedDeployment.findMany({ select: { storeId: true } }).catch(() => [] as any[]),
    (prisma as any).publishedArtifact
      ?.findMany?.({ where: { relativePath: 'index.html' }, select: { storeId: true } })
      .catch(() => [] as any[]) ?? Promise.resolve([] as any[]),
  ]);

  const publishedSlugSet = new Set<string>();
  const addPublishedKey = (raw: any) => {
    const clean = String(raw || '').trim().toLowerCase();
    if (clean) publishedSlugSet.add(clean);
    const norm = normalizeTenantStoreId(String(raw || ''), '').toLowerCase();
    if (norm) publishedSlugSet.add(norm);
  };
  for (const d of dbDeployments || []) addPublishedKey(d?.storeId);
  for (const a of dbArtifacts || []) addPublishedKey(a?.storeId);
  try {
    const pubDir = path.resolve(process.cwd(), 'published');
    if (fs.existsSync(pubDir)) {
      for (const entry of fs.readdirSync(pubDir, { withFileTypes: true })) {
        if (entry.isDirectory() && fs.existsSync(path.join(pubDir, entry.name, 'index.html'))) {
          addPublishedKey(entry.name);
        }
      }
    }
  } catch {
    // ignore fs error
  }

  const settingsByKey = new Map<string, any>();
  for (const st of dbSettings) {
    if (st?.storeId) settingsByKey.set(String(st.storeId).toLowerCase(), st);
  }
  for (const row of cloud.settingsRows || []) {
    const key = String(row.store_id || '').toLowerCase();
    const s = row.settings || {};
    if (key && !settingsByKey.has(key)) {
      settingsByKey.set(key, {
        storeId: row.store_id,
        email: s.email || s.kyc?.owner?.email || '',
        phone: s.phone || s.kyc?.owner?.phone || '',
        address: (row as any).address || s.address || '',
        city: (row as any).city || s.city || s.socialLinks?._location?.city || '',
        state: (row as any).state || s.state || s.socialLinks?._location?.state || '',
        pincode: (row as any).pincode || s.pincode || s.socialLinks?._location?.pincode || '',
        country: (row as any).country || s.country || s.socialLinks?._location?.country || 'India',
        latitude: (row as any).latitude ?? s.latitude ?? s.socialLinks?._location?.latitude ?? null,
        longitude: (row as any).longitude ?? s.longitude ?? s.socialLinks?._location?.longitude ?? null,
        logoUrl: s.theme?.logoUrl || s.theme?.baseSettings?.logo?.logo_url || '',
      });
    }
  }

  const byKey = new Map<string, any>();
  const storeNames = new Map<string, string>();
  const addStore = (raw: any) => {
    const id = String(raw.id || raw.slug || '').trim();
    const slug = String(raw.slug || raw.id || '').trim();
    if (!id && !slug) return;
    if (isEphemeralAdminTestRecord(id) || isEphemeralAdminTestRecord(slug) || isEphemeralAdminTestRecord(raw.ownerEmail)) return;
    const keys = [id.toLowerCase(), slug.toLowerCase()].filter(Boolean);
    if (keys.some((k) => byKey.has(k))) return;
    const st = settingsByKey.get(id.toLowerCase()) || settingsByKey.get(slug.toLowerCase());
    let stSocialLoc: any = null;
    try {
      const soc = typeof st?.socialLinks === 'string' ? JSON.parse(st.socialLinks) : st?.socialLinks || {};
      stSocialLoc = soc?._location || null;
    } catch {}
    const locCity = raw.city || st?.city || stSocialLoc?.city || raw.preferences?.location?.city || '';
    const locState = raw.state || st?.state || stSocialLoc?.state || raw.preferences?.location?.state || '';
    const locPin = raw.pincode || st?.pincode || stSocialLoc?.pincode || raw.preferences?.location?.pincode || '';
    const locStreet = raw.address || st?.address || stSocialLoc?.street || stSocialLoc?.address || '';
    const locLat = raw.latitude ?? st?.latitude ?? stSocialLoc?.latitude ?? raw.preferences?.location?.latitude ?? null;
    const locLng = raw.longitude ?? st?.longitude ?? stSocialLoc?.longitude ?? raw.preferences?.location?.longitude ?? null;
    const name = String(raw.name || slug || id || 'Store');
    const isPublished =
      publishedSlugSet.has(slug.toLowerCase()) ||
      publishedSlugSet.has(id.toLowerCase()) ||
      publishedSlugSet.has(normalizeTenantStoreId(slug, '').toLowerCase());
    const unifiedUrl = slug ? (isPublished ? resolvePublishedStoreUrl(slug) : `/store/${slug}`) : '';
    const item = {
      id: id || slug,
      slug: slug || id,
      name,
      isPublished,
      publishedUrl: isPublished && slug ? unifiedUrl : '',
      storefrontUrl: unifiedUrl,
      logoUrl: String(st?.logoUrl || ''),
      address:
        locStreet || locCity || locState || locPin
          ? {
              street: String(locStreet || ''),
              city: String(locCity || ''),
              state: String(locState || ''),
              pincode: String(locPin || ''),
              country: String(raw.country || st?.country || 'India'),
              lat: Number.isFinite(Number(locLat)) ? Number(locLat) : null,
              lng: Number.isFinite(Number(locLng)) ? Number(locLng) : null,
            }
          : undefined,
      owner: {
        name: '',
        phone: String(st?.phone || raw.phone || ''),
        email: String(st?.email || raw.ownerEmail || ''),
      },
    };
    for (const k of keys) {
      byKey.set(k, item);
      storeNames.set(k, name);
    }
  };

  for (const s of dbStores) addStore(s);
  for (const s of cloud.stores || []) {
    addStore({
      id: s.id,
      slug: s.slug,
      name: s.name,
      ownerEmail: s.owner_email,
      phone: s.phone,
      address: (s as any).address,
      city: (s as any).city,
      state: (s as any).state,
      pincode: (s as any).pincode,
      country: (s as any).country,
      latitude: (s as any).latitude,
      longitude: (s as any).longitude,
      preferences: s.preferences,
    });
  }

  const rankings = Array.from(new Set(byKey.values()));
  const registeredStoreIds = rankings.flatMap((s) => [s.id, s.slug]).filter(Boolean);
  return { rankings, storeNames, registeredStoreIds };
}

function mergeDomainStatesByStore<T extends { storeId?: string }>(localStates: T[], cloudStates: T[]): T[] {
  const out: T[] = [...(localStates || [])];
  const seen = new Set<string>();
  for (const item of out) {
    for (const a of getTenantStoreAliases(String(item?.storeId || ''))) seen.add(a.toLowerCase());
  }
  for (const item of cloudStates || []) {
    const aliases = getTenantStoreAliases(String(item?.storeId || '')).map((a) => a.toLowerCase());
    if (aliases.length && aliases.some((a) => seen.has(a))) continue;
    out.push(item);
    for (const a of aliases) seen.add(a);
  }
  return out;
}

async function loadMergedSupportTickets(): Promise<SupportConversation[]> {
  const [localList, cloudList] = await Promise.all([
    Promise.resolve().then(() => listAllSupportTickets()).catch(() => [] as SupportConversation[]),
    fetchSupabaseSupportTickets().catch(() => [] as SupportConversation[]),
  ]);
  const byId = new Map<string, SupportConversation>();
  for (const t of localList) if (t?.id) byId.set(String(t.id), t);
  for (const t of cloudList) if (t?.id && !byId.has(String(t.id))) byId.set(String(t.id), t);
  return Array.from(byId.values())
    .filter((t) => {
      if (isEphemeralAdminTestRecord(t?.storeId) || isEphemeralAdminTestRecord(t?.customerEmail) || isEphemeralAdminTestRecord(t?.customerName)) return false;
      if (!process.env.VITEST && /^conv_.*_welcome$/i.test(String(t?.id || ''))) return false;
      return true;
    })
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

async function loadMergedWarranties(): Promise<WarrantyRecord[]> {
  const [localList, cloudList] = await Promise.all([
    Promise.resolve().then(() => listAllWarranties()).catch(() => [] as WarrantyRecord[]),
    fetchSupabaseWarranties().catch(() => [] as WarrantyRecord[]),
  ]);
  const byId = new Map<string, WarrantyRecord>();
  for (const w of localList) if (w?.id) byId.set(String(w.id), w);
  for (const w of cloudList) if (w?.id && !byId.has(String(w.id))) byId.set(String(w.id), withStatus(w));
  return Array.from(byId.values())
    .filter((w) => !isEphemeralAdminTestRecord(w?.storeId) && !isEphemeralAdminTestRecord(w?.customerEmail))
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

async function loadMergedBuyers(): Promise<any[]> {
  const [dbBuyers, cloudBuyers] = await Promise.all([
    prisma.buyerAccount
      .findMany({ select: { id: true, email: true, name: true, phone: true, createdAt: true, storeId: true } })
      .catch(() => [] as any[]) as Promise<any[]>,
    fetchSupabaseUsers().catch(() => [] as any[]),
  ]);
  const merged: any[] = [];
  const seen = new Set<string>();
  const pushBuyer = (b: any) => {
    const em = String(b?.email || '').trim().toLowerCase();
    if (!em || seen.has(em)) return;
    if (isEphemeralAdminTestRecord(em) || isEphemeralAdminTestRecord(b?.name)) return;
    seen.add(em);
    merged.push(b);
  };
  for (const b of dbBuyers) pushBuyer(b);
  for (const b of cloudBuyers) pushBuyer(b);
  try {
    const fsMod = await import('fs');
    const pathMod = await import('path');
    const diskRaw = fsMod.readFileSync(pathMod.join(process.cwd(), 'data', 'buyers.json'), 'utf-8');
    const diskBuyers = JSON.parse(diskRaw);
    for (const b of Array.isArray(diskBuyers) ? diskBuyers : []) pushBuyer(b);
  } catch {}
  return merged;
}

// Additive SuperAdmin overview aggregation. Read-only: reuses the existing
// KYC / support / warranty / order pipelines without altering them.

export interface AdminOverviewInput {
  kycs: StoreKycRecord[];
  tickets: SupportConversation[];
  warranties: WarrantyRecord[];
  orders: Array<{ total?: number; createdAt?: string; storeId?: string }>;
  registeredStoreIds: string[];
  leads?: { total: number; hot: number; converted: number; newCount: number; pipelineValueInr: number; byChannel: Record<string, number> };
  now?: Date;
}

const DAY = 86400000;
const pct = (cur: number, prev: number) =>
  prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : cur > 0 ? 100 : 0;

export function buildAdminOverview(input: AdminOverviewInput) {
  const now = input.now || new Date();
  const nowMs = now.getTime();
  const kycs = (Array.isArray(input.kycs) ? input.kycs : []).filter(Boolean);
  const tickets = (Array.isArray(input.tickets) ? input.tickets : []).filter(Boolean);
  const warranties = (Array.isArray(input.warranties) ? input.warranties : []).filter(Boolean);
  const orders = (Array.isArray(input.orders) ? input.orders : []).filter(Boolean);

  // --- Stores (union of registered ids + KYC store ids, tenant-normalised upstream) ---
  const storeIds = new Set<string>([...input.registeredStoreIds, ...kycs.map((k) => k.storeId)].filter(Boolean));

  // --- KYC + Banking ---
  const kycDone = kycs.filter((k) => k.verificationStatus === 'VERIFIED').length;
  const kycPending = kycs.filter((k) => k.verificationStatus === 'IN_REVIEW').length;
  const kycActionRequired = kycs.filter((k) => k.verificationStatus === 'ACTION_REQUIRED').length;
  const bankVerified = kycs.filter((k) => k.bank?.verified).length;
  const bankPending = kycs.filter((k) => !k.bank?.verified && Boolean(k.bank?.accountNumberMasked || k.bank?.accountNumber)).length;

  // --- Membership / premium / renewal ---
  const plans: Record<string, number> = {};
  let premiumActive = 0, expiringSoon = 0, expired = 0, autoRenewOn = 0;
  const expiryList: Array<{ storeId: string; storeName: string; planLabel: string; expiresAt: string; daysRemaining: number; autoRenew: boolean }> = [];
  for (const k of kycs) {
    const m = k.membership;
    if (!m) continue;
    plans[m.planLabel || m.planType] = (plans[m.planLabel || m.planType] || 0) + 1;
    const days = computeDaysRemaining(m.expiresAt, now);
    const isExpired = m.status === 'EXPIRED' || days <= 0;
    const isPremium = (MEMBERSHIP_PLAN_RULES[m.planType]?.priceInr || 0) > 0;
    if (isExpired) expired += 1;
    else if (days <= 30) expiringSoon += 1;
    if (!isExpired && isPremium) premiumActive += 1;
    if (m.autoRenew) autoRenewOn += 1;
    if (!isExpired && days <= 90) expiryList.push({ storeId: k.storeId, storeName: k.storeName, planLabel: m.planLabel, expiresAt: m.expiresAt, daysRemaining: days, autoRenew: Boolean(m.autoRenew) });
  }
  expiryList.sort((a, b) => a.daysRemaining - b.daysRemaining);
  const newStores30d = kycs.filter((k) => {
    const t = new Date(k.membership?.startedAt || '').getTime();
    return Number.isFinite(t) && nowMs - t >= 0 && nowMs - t < 30 * DAY;
  }).length;

  // --- Support tickets / complaints / live chat ---
  const isOpen = (t: SupportConversation) => t.status === 'OPEN';
  const isProgress = (t: SupportConversation) => t.status === 'IN_PROGRESS' || t.status === 'WAITING_CUSTOMER';
  const isResolved = (t: SupportConversation) => t.status === 'RESOLVED' || t.status === 'CLOSED';
  const liveChat = tickets.filter((t) => t.channel === 'LIVE_CHAT');
  const lastTicketAt = tickets.reduce((acc, t) => (String(t.updatedAt) > acc ? String(t.updatedAt) : acc), '');

  // --- Growth (orders + GMV; normalized to canonical paise) ---
  const ts = (o: { createdAt?: string }) => new Date(o.createdAt || '').getTime();
  const inRange = (o: { createdAt?: string }, fromMs: number, toMs = nowMs) => { const t = ts(o); return Number.isFinite(t) && t >= fromMs && t <= toMs; };
  const orders30d = orders.filter((o) => inRange(o, nowMs - 30 * DAY));
  const ordersPrev30d = orders.filter((o) => inRange(o, nowMs - 60 * DAY, nowMs - 30 * DAY));
  const gmvPaise30d = orders30d.reduce((s, o) => s + normalizeOrderTotalPaise(o), 0);
  const gmvPaisePrev30d = ordersPrev30d.reduce((s, o) => s + normalizeOrderTotalPaise(o), 0);

  // --- Warranties mapped seller <-> buyer ---
  const storeNameById = new Map<string, string>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) storeNameById.set(a.toLowerCase(), k.storeName);
  const withSeller = warranties.map((w) => {
    const s = withStatus(w);
    return {
      id: s.id, productTitle: s.productTitle, productImage: s.productImage || '', serialNumber: s.serialNumber,
      storeId: s.storeId, sellerName: storeNameById.get(String(s.storeId).toLowerCase()) || s.storeId,
      buyerName: s.customerName, buyerEmail: s.customerEmail,
      orderNumber: s.orderNumber, displayStatus: s.displayStatus,
      expiresAt: s.expiresAt, warrantyText: s.warrantyText,
      pricePaid: s.pricePaid, openClaims: (Array.isArray(s.claims) ? s.claims : []).filter((c) => c?.status === 'REQUESTED').length,
      updatedAt: s.updatedAt,
    };
  });
  const claimPending = warranties.reduce((s, w) => s + (Array.isArray(w.claims) ? w.claims : []).filter((c) => c?.status === 'REQUESTED').length, 0);

  const statesCovered = new Set(kycs.flatMap((k) => (Array.isArray(k.locations) ? k.locations : []).map((l) => String(l?.state || '').trim()).filter(Boolean))).size;
  const leads = input.leads || { total: 0, hot: 0, converted: 0, newCount: 0, pipelineValueInr: 0, byChannel: {} };

  return {
    generatedAt: now.toISOString(),
    stores: { total: storeIds.size, newLast30d: newStores30d, statesCovered },
    leads,
    growth: {
      ordersTotal: orders.length, ordersLast7d: orders.filter((o) => inRange(o, nowMs - 7 * DAY)).length,
      ordersLast30d: orders30d.length, ordersPrev30d: ordersPrev30d.length,
      ordersGrowthPct: pct(orders30d.length, ordersPrev30d.length),
      gmvPaiseLast30d: gmvPaise30d, gmvGrowthPct: pct(gmvPaise30d, gmvPaisePrev30d),
    },
    kyc: { total: kycs.length, done: kycDone, pending: kycPending, actionRequired: kycActionRequired },
    banking: { verified: bankVerified, pending: bankPending, missing: Math.max(0, kycs.length - bankVerified - bankPending) },
    membership: { premiumActive, expiringSoon30d: expiringSoon, expired, autoRenewOn, plans, renewalsDue: expiryList.slice(0, 5) },
    tickets: {
      totalRaised: tickets.length,
      open: tickets.filter(isOpen).length,
      inProgress: tickets.filter(isProgress).length,
      pending: tickets.filter((t) => !isResolved(t)).length,
      resolved: tickets.filter(isResolved).length,
      urgent: tickets.filter((t) => t.priority === 'URGENT' && !isResolved(t)).length,
      liveChatTotal: liveChat.length,
      liveChatOpen: liveChat.filter((t) => !isResolved(t)).length,
      whatsapp: tickets.filter((t) => t.channel === 'WHATSAPP').length,
      lastActivityAt: lastTicketAt || null,
    },
    warranties: {
      totalRegistered: warranties.length,
      active: warranties.filter((w) => ['ACTIVE', 'LIFETIME'].includes(withStatus(w).displayStatus)).length,
      expiringSoon: warranties.filter((w) => withStatus(w).displayStatus === 'EXPIRING_SOON').length,
      expired: warranties.filter((w) => withStatus(w).displayStatus === 'EXPIRED').length,
      claimPending,
      recentMapped: withSeller.slice(0, 6),
    },
  };
}

export interface AdminStoreOverviewRow {
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  ownerName: string;
  ownerPhotoUrl: string;
  phone: string;
  email: string;
  address: string;
  locations: string[];
  kycStatus: string;
  bankStatus: 'VERIFIED' | 'PENDING' | 'NOT_ADDED';
  bankName: string;
  bankMasked: string;
  documents: Array<{ label: string; url: string; mimeType: string; fileName: string }>;
  documentsCount: number;
  membershipType: string;
  membershipLabel: string;
  membershipStart: string | null;
  membershipExpiry: string | null;
  daysRemaining: number | null;
  membershipStatus: string;
  accountStatus: 'ACTIVE' | 'SUSPENDED';
}

export function buildAdminStoresOverview(input: {
  rankings: any[];
  kycs: StoreKycRecord[];
  overrides: Map<string, boolean>;
  now?: Date;
}) {
  const now = input.now || new Date();
  const { rankings, kycs, overrides } = input;
  const byAlias = new Map<string, AdminStoreOverviewRow>();
  const rows: AdminStoreOverviewRow[] = [];
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);

  const ensure = (keys: string[], init: () => AdminStoreOverviewRow) => {
    for (const key of keys) {
      const hit = byAlias.get(String(key).toLowerCase());
      if (hit) return hit;
    }
    const row = init();
    rows.push(row);
    for (const key of keys) byAlias.set(String(key).toLowerCase(), row);
    return row;
  };
  const isActiveFor = (keys: string[]) => {
    for (const key of keys) {
      const v = overrides.get(String(key).toLowerCase());
      if (typeof v === 'boolean') return v;
    }
    return true;
  };
  const locStrings = (k?: StoreKycRecord, addr?: any) => {
    const fromKyc = (k?.locations || []).filter((l) => l.city || l.state).map((l) => `${l.label || 'Store'} — ${l.city || '—'}, ${l.state || '—'} ${l.pincode || ''}`.trim());
    if (fromKyc.length) return fromKyc;
    if (addr && (addr.city || addr.state)) return [`${addr.city || '—'}, ${addr.state || '—'} ${addr.pincode || ''}`.trim()];
    return [];
  };
  const addressOf = (k: StoreKycRecord | undefined, addr: any, locs: string[]) => {
    const fromRanking = [addr?.street, addr?.city, addr?.state, addr?.pincode].filter(Boolean).join(', ');
    if (fromRanking) return fromRanking;
    const fromKyc = (k?.locations || []).map((l) => [l.addressLine1, l.city, l.state, l.pincode].filter(Boolean).join(', ')).filter(Boolean).join('; ');
    return fromKyc || locs.join('; ');
  };
  const bankOf = (k?: StoreKycRecord) => {
    if (!k?.bank?.accountNumberMasked && !k?.bank?.accountNumber) return { bankStatus: 'NOT_ADDED' as const, bankName: '', bankMasked: '' };
    return {
      bankStatus: k.bank.verified ? ('VERIFIED' as const) : ('PENDING' as const),
      bankName: k.bank.bankName || '',
      bankMasked: k.bank.accountNumberMasked || '',
    };
  };
  const membershipOf = (k?: StoreKycRecord) => {
    const m = k?.membership;
    if (!m) return { membershipType: '', membershipLabel: '', membershipStart: null as string | null, membershipExpiry: null as string | null, daysRemaining: null as number | null, membershipStatus: '' };
    return {
      membershipType: String(m.planType || ''),
      membershipLabel: String(m.planLabel || ''),
      membershipStart: m.startedAt || null,
      membershipExpiry: m.expiresAt || null,
      daysRemaining: computeDaysRemaining(m.expiresAt, now),
      membershipStatus: String(m.status || ''),
    };
  };

  for (const r of rankings) {
    const kyc = [r.id, r.slug].map((x) => kycByAlias.get(String(x || '').toLowerCase())).find(Boolean) as StoreKycRecord | undefined;
    const locs = locStrings(kyc, r.address);
    ensure([r.id, r.slug], () => ({
      storeId: String(r.id || r.slug || ''),
      slug: String(r.slug || ''),
      name: String(r.name || r.slug || r.id || 'Store'),
      url: String(r.storefrontUrl || (r.slug ? `/store/${r.slug}` : '')),
      logoUrl: String(r.logoUrl || ''),
      ownerName: String(r.owner?.name || kyc?.owner?.fullName || ''),
      ownerPhotoUrl: String(kyc?.owner?.profilePhotoUrl || ''),
      phone: String(r.owner?.phone || kyc?.owner?.phone || ''),
      email: String(r.owner?.email || kyc?.owner?.email || ''),
      address: addressOf(kyc, r.address, locs),
      locations: locs,
      kycStatus: String(kyc?.verificationStatus || r.kyc?.status || (r.verified ? 'VERIFIED' : 'UNKNOWN')),
      ...bankOf(kyc),
      documents: (kyc?.documents || []).slice(0, 24).map((d) => ({ label: d.label, url: d.url, mimeType: d.mimeType, fileName: d.fileName })),
      documentsCount: (kyc?.documents || []).length,
      ...membershipOf(kyc),
      accountStatus: (r.isActive === false || r.status === 'SUSPENDED' ? false : isActiveFor([r.id, r.slug])) ? 'ACTIVE' : 'SUSPENDED',
    }));
  }
  for (const k of kycs) {
    const locs = locStrings(k);
    ensure([k.storeId], () => ({
      storeId: k.storeId,
      slug: k.storeId,
      name: k.storeName || k.storeId,
      url: `/store/${k.storeId}`,
      logoUrl: '',
      ownerName: k.owner?.fullName || '',
      ownerPhotoUrl: k.owner?.profilePhotoUrl || '',
      phone: k.owner?.phone || '',
      email: k.owner?.email || '',
      address: addressOf(k, undefined, locs),
      locations: locs,
      kycStatus: String(k.verificationStatus || 'UNKNOWN'),
      ...bankOf(k),
      documents: (k.documents || []).slice(0, 24).map((d) => ({ label: d.label, url: d.url, mimeType: d.mimeType, fileName: d.fileName })),
      documentsCount: (k.documents || []).length,
      ...membershipOf(k),
      accountStatus: isActiveFor([k.storeId]) ? 'ACTIVE' : 'SUSPENDED',
    }));
  }

  const premiumActive = rows.filter((r) => (MEMBERSHIP_PLAN_RULES[r.membershipType as keyof typeof MEMBERSHIP_PLAN_RULES]?.priceInr || 0) > 0 && r.accountStatus === 'ACTIVE').length;
  return {
    generatedAt: now.toISOString(),
    stats: {
      total: rows.length,
      active: rows.filter((r) => r.accountStatus === 'ACTIVE').length,
      suspended: rows.filter((r) => r.accountStatus === 'SUSPENDED').length,
      kycVerified: rows.filter((r) => r.kycStatus === 'VERIFIED').length,
      kycPending: rows.filter((r) => r.kycStatus === 'IN_REVIEW').length,
      kycActionRequired: rows.filter((r) => r.kycStatus === 'ACTION_REQUIRED').length,
      bankVerified: rows.filter((r) => r.bankStatus === 'VERIFIED').length,
      premiumActive,
      expiringSoon30d: rows.filter((r) => r.daysRemaining != null && r.daysRemaining > 0 && r.daysRemaining <= 30).length,
      users: new Set(rows.map((r) => String(r.email || '').trim().toLowerCase()).filter(Boolean)).size || rows.filter((r) => r.ownerName).length,
      transactions: rankings.reduce((s, r) => s + Number(r.metrics?.ordersCount || 0), 0),
      purchases: rankings.reduce((s, r) => s + Number(r.metrics?.purchasedCount || 0), 0),
    },
    trend: (() => {
      const orders = Array.from({ length: 12 }, () => 0);
      const sales = Array.from({ length: 12 }, () => 0);
      for (const r of rankings) {
        const mo = Array.isArray(r.metrics?.monthlyOrders) ? r.metrics.monthlyOrders : [];
        const ms = Array.isArray(r.metrics?.monthlySales) ? r.metrics.monthlySales : [];
        mo.slice(-12).forEach((v: number, i: number) => { orders[12 - Math.min(12, mo.length) + i] += Number(v || 0); });
        ms.slice(-12).forEach((v: number, i: number) => { sales[12 - Math.min(12, ms.length) + i] += Number(v || 0); });
      }
      const labels = Array.from({ length: 12 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
        return d.toLocaleDateString('en-IN', { month: 'short' });
      });
      return { labels, orders, sales };
    })(),
    rows,
  };
}

export async function getAdminStoresOverview() {
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [kycs] = await Promise.all([safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[])]);
  let rankings: any[] = [];
  try {
    const { getStoreRankings } = await import('./store-ranking-service');
    rankings = (await getStoreRankings()).rankings || [];
  } catch {}
  const overrides = new Map<string, boolean>();
  try {
    const { getStoreStatusOverridesBatch } = await import('./store-status-service');
    const entries = [
      ...rankings.map((r) => ({ id: r.id, slug: r.slug })),
      ...kycs.map((k) => ({ id: k.storeId, slug: k.storeId })),
    ];
    const batch = await getStoreStatusOverridesBatch(entries);
    batch.forEach((v, k) => overrides.set(k, v.isActive));
  } catch {}
  return buildAdminStoresOverview({ rankings, kycs, overrides });
}

export function invalidateAllAdminOverviewCaches(): void {
  overviewCache = null;
  activityCache = null;
  leadsOverviewCache = null;
  agentLoadCache = null;
  storeApiCache = null;
  registeredCache = null;
  kycRegistryCache = null;
  bankingRegistryCache = null;
  complaintsCache = null;
  premiumCache = null;
  liveChatCache = null;
  warrantyCache = null;
  usersCache = null;
}

registerRealtimeCacheInvalidator(invalidateAllAdminOverviewCaches);

let overviewCache: { at: number; data: ReturnType<typeof buildAdminOverview> } | null = null;
let overviewInFlight: Promise<ReturnType<typeof buildAdminOverview>> | null = null;

export interface GmvStoreRow {
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  address: string;
  locations: string[];
  phone: string;
  email: string;
  ownerName: string;
  ownerPhotoUrl: string;
  accountStatus: string;
  kycStatus: string;
  membershipType: string;
  membershipLabel: string;
  membershipExpiry: string | null;
  membershipStatus: string;
  earningsPaise: number;
  ordersCount: number;
  deliveredCount: number;
  rtoCount: number;
  cancelledCount: number;
  daily: number[];
}

export interface GmvSeriesPoint {
  label: string;
  earningsPaise: number;
  orders: number;
}

function classifyOrder(o: { status?: string; fulfillmentStatus?: string }): 'delivered' | 'cancelled' | 'rto' | 'other' {
  const status = String(o.status || '').toLowerCase();
  const fulfillment = String(o.fulfillmentStatus || '').toLowerCase();
  if (status === 'cancelled' || fulfillment === 'cancelled') return 'cancelled';
  if (['rto', 'returned', 'return', 'returned_to_origin'].includes(status) || ['rto', 'returned'].includes(fulfillment)) return 'rto';
  if (fulfillment === 'delivered' || status === 'delivered') return 'delivered';
  return 'other';
}

export function buildGmvDetails(input: {
  rankings: any[];
  kycs: StoreKycRecord[];
  orders: Array<{ storeId?: string; total?: number; createdAt?: string; status?: string; fulfillmentStatus?: string }>;
  from: Date;
  to: Date;
}) {
  const { rankings, kycs, orders, from, to } = input;
  const spanMs = Math.max(86400000, to.getTime() - from.getTime());
  const bucketCount = Math.min(31, Math.max(1, Math.ceil(spanMs / 86400000)));
  const bucketOf = (t: number) => Math.min(bucketCount - 1, Math.max(0, Math.floor(((t - from.getTime()) / spanMs) * bucketCount)));
  const zeroDaily = () => Array.from({ length: bucketCount }, () => 0);
  const zeroCounts = () => ({ deliveredCount: 0, rtoCount: 0, cancelledCount: 0 });
  const byAlias = new Map<string, GmvStoreRow>();
  const rows: GmvStoreRow[] = [];
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);

  const ensure = (keys: string[], init: () => GmvStoreRow) => {
    for (const key of keys) {
      const hit = byAlias.get(String(key).toLowerCase());
      if (hit) return hit;
    }
    const row = init();
    rows.push(row);
    for (const key of keys) byAlias.set(String(key).toLowerCase(), row);
    return row;
  };

  for (const r of rankings) {
    const kyc = [r.id, r.slug].map((x) => kycByAlias.get(String(x || '').toLowerCase())).find(Boolean) as StoreKycRecord | undefined;
    const addr: any = r.address || {};
    const locations = (kyc?.locations || [])
      .filter((l) => l.city || l.state)
      .map((l) => `${l.label || 'Store'} — ${l.city || '—'}, ${l.state || '—'} ${l.pincode || ''}`.trim());
    if (!locations.length && (addr.city || addr.state)) locations.push(`${addr.city || '—'}, ${addr.state || '—'} ${addr.pincode || ''}`.trim());
    ensure([r.id, r.slug], () => ({
      storeId: String(r.id || r.slug || ''),
      slug: String(r.slug || ''),
      name: String(r.name || r.slug || r.id || 'Store'),
      url: String(r.storefrontUrl || (r.slug ? `/store/${r.slug}` : '')),
      logoUrl: String(r.logoUrl || ''),
      address: [addr.street, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ') || locations.join('; '),
      locations,
      phone: String(r.owner?.phone || kyc?.owner?.phone || ''),
      email: String(r.owner?.email || kyc?.owner?.email || ''),
      ownerName: String(r.owner?.name || kyc?.owner?.fullName || ''),
      ownerPhotoUrl: String(kyc?.owner?.profilePhotoUrl || ''),
      accountStatus: r.isActive === false || r.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
      kycStatus: String(kyc?.verificationStatus || r.kyc?.status || (r.verified ? 'VERIFIED' : 'UNKNOWN')),
      membershipType: String(kyc?.membership?.planType || r.metrics?.membershipPlan || ''),
      membershipLabel: String(kyc?.membership?.planLabel || r.metrics?.membershipPlan || ''),
      membershipExpiry: kyc?.membership?.expiresAt || null,
      membershipStatus: String(kyc?.membership?.status || ''),
      earningsPaise: 0,
      ordersCount: 0,
      ...zeroCounts(),
      daily: zeroDaily(),
    }));
  }

  for (const k of kycs) {
    ensure([k.storeId], () => ({
      storeId: k.storeId,
      slug: k.storeId,
      name: k.storeName || k.storeId,
      url: `/store/${k.storeId}`,
      logoUrl: '',
      address: (k.locations || []).map((l) => [l.addressLine1, l.city, l.state, l.pincode].filter(Boolean).join(', ')).filter(Boolean).join('; '),
      locations: (k.locations || []).filter((l) => l.city || l.state).map((l) => `${l.label || 'Store'} — ${l.city || '—'}, ${l.state || '—'} ${l.pincode || ''}`.trim()),
      phone: k.owner?.phone || '',
      email: k.owner?.email || '',
      ownerName: k.owner?.fullName || '',
      ownerPhotoUrl: k.owner?.profilePhotoUrl || '',
      accountStatus: 'ACTIVE',
      kycStatus: String(k.verificationStatus || 'UNKNOWN'),
      membershipType: String(k.membership?.planType || ''),
      membershipLabel: String(k.membership?.planLabel || ''),
      membershipExpiry: k.membership?.expiresAt || null,
      membershipStatus: String(k.membership?.status || ''),
      earningsPaise: 0,
      ordersCount: 0,
      ...zeroCounts(),
      daily: zeroDaily(),
    }));
  }

  const series: GmvSeriesPoint[] = Array.from({ length: bucketCount }, (_, i) => ({
    label: new Date(from.getTime() + (spanMs * i) / bucketCount).toISOString(),
    earningsPaise: 0,
    orders: 0,
  }));
  const fromMs = from.getTime(), toMs = to.getTime();
  const prevFromMs = fromMs - spanMs;
  let prevEarningsPaise = 0;
  for (const o of orders) {
    const t = new Date(o.createdAt || '').getTime();
    if (Number.isFinite(t) && t >= prevFromMs && t < fromMs) prevEarningsPaise += normalizeOrderTotalPaise(o);
  }
  for (const o of orders) {
    const t = new Date(o.createdAt || '').getTime();
    if (!Number.isFinite(t) || t < fromMs || t > toMs) continue;
    const row = ensure([o.storeId || ''], () => ({
      storeId: String(o.storeId || 'unknown'), slug: String(o.storeId || ''), name: String(o.storeId || 'Unknown store'),
      url: o.storeId ? `/store/${o.storeId}` : '', logoUrl: '', address: '', locations: [], phone: '', email: '', ownerName: '', ownerPhotoUrl: '',
      accountStatus: 'ACTIVE', kycStatus: 'UNKNOWN', membershipType: '', membershipLabel: '', membershipExpiry: null, membershipStatus: '',
      earningsPaise: 0, ordersCount: 0, ...zeroCounts(), daily: zeroDaily(),
    }));
    const amt = normalizeOrderTotalPaise(o);
    row.earningsPaise += amt;
    row.ordersCount += 1;
    row.daily[bucketOf(t)] += amt;
    const cls = classifyOrder(o);
    if (cls === 'delivered') row.deliveredCount += 1;
    else if (cls === 'rto') row.rtoCount += 1;
    else if (cls === 'cancelled') row.cancelledCount += 1;
    series[bucketOf(t)].earningsPaise += amt;
    series[bucketOf(t)].orders += 1;
  }

  rows.sort((a, b) => b.earningsPaise - a.earningsPaise);
  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    totals: {
      earningsPaise: rows.reduce((s, r) => s + r.earningsPaise, 0),
      orders: rows.reduce((s, r) => s + r.ordersCount, 0),
      stores: rows.length,
      earningStores: rows.filter((r) => r.ordersCount > 0).length,
      delivered: rows.reduce((s, r) => s + r.deliveredCount, 0),
      rto: rows.reduce((s, r) => s + r.rtoCount, 0),
      cancelled: rows.reduce((s, r) => s + r.cancelledCount, 0),
    },
    series,
    prevEarningsPaise,
    prevRange: { from: new Date(prevFromMs).toISOString(), to: new Date(fromMs - 1).toISOString() },
    rows,
  };
}

export interface ActivityEvent {
  id: string;
  type: 'order' | 'delivered' | 'cancelled' | 'payment_failed' | 'payment_refunded' | 'support' | 'complaint' | 'feedback' | 'user_registered' | 'seller_registered';
  title: string;
  subtitle: string;
  storeId: string;
  storeName: string;
  actorName: string;
  actorDetail: string;
  amountPaise: number | null;
  at: string;
}

const ACTIVITY_DAY = 86400000;

export function buildAdminActivity(input: {
  orders: any[];
  tickets: SupportConversation[];
  reviews: any[];
  kycs: StoreKycRecord[];
  buyers: Array<{ id?: string; email?: string; name?: string; createdAt?: any; storeId?: string }>;
  storeNames: Map<string, string>;
  now?: Date;
}) {
  const now = input.now || new Date();
  const nowMs = now.getTime();
  const events: ActivityEvent[] = [];
  const nameOf = (storeId?: string) => {
    if (!storeId) return '';
    for (const a of getTenantStoreAliases(storeId)) {
      const n = input.storeNames.get(a.toLowerCase());
      if (n) return n;
    }
    return String(storeId);
  };
  const push = (e: ActivityEvent) => {
    if (e.at && Number.isFinite(new Date(e.at).getTime())) events.push(e);
  };

  const productMap = new Map<string, { productId: string; title: string; image: string; units: number; revenuePaise: number; orderIds: Set<string> }>();
  for (const o of input.orders) {
    const storeId = String(o.storeId || '');
    const storeName = nameOf(storeId);
    const buyerName = String(o.customerName || 'Buyer');
    const buyerDetail = String(o.email || o.phone || '');
    const orderLabel = String(o.orderNumber || o.id || 'Order');
    const items = Array.isArray(o.items) ? o.items : [];
    const amtPaise = normalizeOrderTotalPaise(o);
    push({
      id: `order-${o.id}`, type: 'order', title: `New order ${orderLabel}`,
      subtitle: `${buyerName} • ${items.length} item(s)`, storeId, storeName,
      actorName: buyerName, actorDetail: buyerDetail, amountPaise: amtPaise || null, at: String(o.createdAt || ''),
    });
    const cls = classifyOrder(o);
    if (cls === 'delivered') push({ id: `delivered-${o.id}`, type: 'delivered', title: `Order delivered ${orderLabel}`, subtitle: buyerName, storeId, storeName, actorName: buyerName, actorDetail: buyerDetail, amountPaise: amtPaise || null, at: String(o.updatedAt || o.createdAt || '') });
    if (cls === 'cancelled') push({ id: `cancelled-${o.id}`, type: 'cancelled', title: `Order cancelled ${orderLabel}`, subtitle: buyerName, storeId, storeName, actorName: buyerName, actorDetail: buyerDetail, amountPaise: amtPaise || null, at: String(o.updatedAt || o.createdAt || '') });
    if (String(o.paymentStatus || '').toLowerCase() === 'failed') push({ id: `payfail-${o.id}`, type: 'payment_failed', title: 'Payment failed', subtitle: `${orderLabel} • ${buyerName}`, storeId, storeName, actorName: buyerName, actorDetail: buyerDetail, amountPaise: amtPaise || null, at: String(o.updatedAt || o.createdAt || '') });
    if (String(o.paymentStatus || '').toLowerCase() === 'refunded') push({ id: `refund-${o.id}`, type: 'payment_refunded', title: 'Payment refunded', subtitle: `${orderLabel} • ${buyerName}`, storeId, storeName, actorName: buyerName, actorDetail: buyerDetail, amountPaise: amtPaise || null, at: String(o.updatedAt || o.createdAt || '') });
    for (const it of items) {
      const pid = String(it.productId || it.product?.id || it.title || it.name || 'product');
      const title = String(it.product?.name || it.name || it.title || pid);
      const img = String(it.product?.images?.[0] || it.image || it.coverImageUrl || '');
      const qty = Math.max(1, Number(it.quantity || 1));
      const price = normalizeOrderItemUnitPaise(it, o);
      const cur = productMap.get(pid) || { productId: pid, title, image: img, units: 0, revenuePaise: 0, orderIds: new Set<string>() };
      if (!cur.image && img) cur.image = img;
      cur.units += qty;
      cur.revenuePaise += price * qty;
      cur.orderIds.add(String(o.id || orderLabel));
      productMap.set(pid, cur);
    }
  }

  for (const t of input.tickets) {
    const urgent = t.priority === 'URGENT';
    push({
      id: `ticket-${t.id}`, type: urgent ? 'complaint' : 'support',
      title: urgent ? `Complaint ${t.ticketNumber}` : `Support request ${t.ticketNumber}`,
      subtitle: `${t.subject || 'Support ticket'} • ${t.customerName}`,
      storeId: t.storeId, storeName: nameOf(t.storeId), actorName: t.customerName, actorDetail: t.customerEmail, amountPaise: null, at: String(t.createdAt || ''),
    });
  }
  for (const r of input.reviews) {
    push({
      id: `review-${r.id}`, type: 'feedback',
      title: `${Number(r.rating || 5)}★ ${r.title || r.productTitle || 'Feedback'}`,
      subtitle: `${r.customerName || 'Buyer'} • ${r.productTitle || ''}`,
      storeId: String(r.storeId || ''), storeName: String(r.storeName || nameOf(r.storeId)), actorName: String(r.customerName || 'Buyer'), actorDetail: String(r.customerEmail || ''), amountPaise: null, at: String(r.createdAt || ''),
    });
  }
  for (const b of input.buyers) {
    push({
      id: `buyer-${b.id || b.email}`, type: 'user_registered', title: 'New user registration',
      subtitle: `${b.name || 'Buyer'} • ${b.email || ''}`, storeId: String(b.storeId || ''), storeName: nameOf(b.storeId),
      actorName: String(b.name || 'Buyer'), actorDetail: String(b.email || ''), amountPaise: null, at: b.createdAt ? new Date(b.createdAt).toISOString() : '',
    });
  }
  for (const k of input.kycs) {
    if (!k.submittedAt) continue;
    push({
      id: `seller-${k.storeId}`, type: 'seller_registered', title: 'New seller registration',
      subtitle: `${k.storeName} • ${k.owner?.fullName || ''}` + (k.membership?.planLabel ? ` • ${k.membership.planLabel}` : ''),
      storeId: k.storeId, storeName: k.storeName || k.storeId, actorName: k.owner?.fullName || k.storeName, actorDetail: k.owner?.email || '', amountPaise: null, at: String(k.submittedAt),
    });
  }

  events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  const trending = [...productMap.values()]
    .map((p) => ({ productId: p.productId, title: p.title, image: p.image || '', units: p.units, revenuePaise: p.revenuePaise, orders: p.orderIds.size }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise || b.units - a.units)
    .slice(0, 5);
  const cutoff30 = nowMs - 30 * ACTIVITY_DAY;
  const in30 = input.orders.filter((o) => { const t = new Date(o.createdAt || '').getTime(); return Number.isFinite(t) && t >= cutoff30 && t <= nowMs; });
  const buyerTs = input.buyers.map((b) => new Date(b.createdAt || '').getTime()).filter(Number.isFinite);
  return {
    generatedAt: now.toISOString(),
    users: {
      total: input.buyers.length,
      newToday: buyerTs.filter((t) => t >= nowMs - ACTIVITY_DAY).length,
      new7d: buyerTs.filter((t) => t >= nowMs - 7 * ACTIVITY_DAY).length,
    },
    transactions: {
      orders30d: in30.length,
      amount30dPaise: in30.reduce((s, o) => s + normalizeOrderTotalPaise(o), 0),
      ordersToday: input.orders.filter((o) => { const t = new Date(o.createdAt || '').getTime(); return Number.isFinite(t) && t >= nowMs - ACTIVITY_DAY; }).length,
      ordersTotal: input.orders.length,
    },
    trending,
    feed: events.slice(0, 80),
  };
}

let activityCache: { at: number; data: ReturnType<typeof buildAdminActivity> } | null = null;

export async function getAdminActivity() {
  if (activityCache && Date.now() - activityCache.at < 35000) return activityCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [orders, tickets, kycs, buyers, mergedStores] = await Promise.all([
    safe(() => listFilteredAdminOrders(), [] as any[]),
    safe(() => loadMergedSupportTickets(), [] as SupportConversation[]),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => loadMergedBuyers(), [] as any[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
  ]);
  let reviews: any[] = [];
  try {
    const { listAllFeedbackReviews } = await import('./feedback-service');
    reviews = listAllFeedbackReviews().filter(
      (r: any) => !isEphemeralAdminTestRecord(r?.storeId) && !isEphemeralAdminTestRecord(r?.authorName) && !isEphemeralAdminTestRecord(r?.reviewerEmail)
    );
  } catch {}
  const storeNames = new Map<string, string>(mergedStores.storeNames);
  for (const k of kycs) storeNames.set(String(k.storeId).toLowerCase(), k.storeName);
  const data = buildAdminActivity({ orders, tickets, reviews, kycs, buyers, storeNames });
  try {
    const missingIds = data.trending.filter((p) => !p.image && p.productId).map((p) => p.productId);
    if (missingIds.length) {
      const imgByKey = new Map<string, string>();
      const pickImg = (p: any): string => {
        if (!p) return '';
        let imgs = p.images;
        if (typeof imgs === 'string') { try { imgs = JSON.parse(imgs); } catch { imgs = [imgs]; } }
        if (Array.isArray(imgs) && imgs[0]) return String(imgs[0]);
        return String(p.coverImageUrl || p.image || p.imageUrl || '');
      };
      try {
        const dbProds = await prisma.product.findMany({
          where: { id: { in: missingIds } },
          select: { id: true, name: true, images: true },
        });
        for (const p of dbProds || []) {
          const url = pickImg(p);
          if (url) {
            imgByKey.set(String(p.id), url);
            if (p.name) imgByKey.set(String(p.name).toLowerCase(), url);
          }
        }
      } catch {}
      try {
        const dbFile = path.resolve(process.cwd(), 'data', 'db.json');
        if (fs.existsSync(dbFile)) {
          const raw = JSON.parse(fs.readFileSync(dbFile, 'utf-8'));
          for (const p of raw?.products || []) {
            const url = pickImg(p);
            if (!url) continue;
            if (p.id && !imgByKey.has(String(p.id))) imgByKey.set(String(p.id), url);
            const nm = String(p.name || p.title || '').toLowerCase();
            if (nm && !imgByKey.has(nm)) imgByKey.set(nm, url);
          }
        }
      } catch {}
      for (const item of data.trending) {
        if (!item.image) {
          item.image = imgByKey.get(item.productId) || imgByKey.get(String(item.title || '').toLowerCase()) || '';
        }
      }
    }
  } catch {}
  activityCache = { at: Date.now(), data };
  return data;
}

export interface TrendingStoreRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  seller: { ownerName: string; phone: string; email: string };
  topProduct: { title: string; units: number; revenuePaise: number; orders: number };
  mostRecentOrder: {
    number: string;
    at: string;
    amountPaise: number;
    statusLabel: string;
    tone: 'emerald' | 'rose' | 'amber' | 'slate';
    itemCount: number;
  } | null;
  buyer: { name: string; phone: string; email: string; location: string };
  revenuePaise: number;
  ordersCount: number;
}

export function buildTrendingStores(input: {
  orders: any[];
  rankings: any[];
  kycs: StoreKycRecord[];
  from: Date;
  to: Date;
}) {
  const { orders, rankings, kycs, from, to } = input;
  const fromMs = from.getTime(), toMs = to.getTime();
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);
  const rankByAlias = new Map<string, any>();
  for (const r of rankings) {
    for (const key of [r.slug, r.id]) {
      if (!key) continue;
      for (const a of getTenantStoreAliases(key)) rankByAlias.set(a.toLowerCase(), r);
    }
  }

  interface Acc {
    storeId: string;
    slug: string;
    name: string;
    url: string;
    logoUrl: string;
    seller: TrendingStoreRow['seller'];
    revenuePaise: number;
    ordersCount: number;
    products: Map<string, { title: string; units: number; revenuePaise: number; orderIds: Set<string> }>;
    recent: any;
    recentAt: number;
  }
  const byStore = new Map<string, Acc>();
  const resolveRow = (rawId: string): Acc => {
    const canonical = normalizeTenantStoreId(rawId, rawId);
    const ranking = rankByAlias.get(canonical.toLowerCase()) || rankByAlias.get(String(rawId).toLowerCase());
    const kyc = kycByAlias.get(canonical.toLowerCase()) || kycByAlias.get(String(rawId).toLowerCase());
    const key = String(ranking?.slug || ranking?.id || kyc?.storeId || canonical).toLowerCase();
    const existing = byStore.get(key);
    if (existing) return existing;
    const acc: Acc = {
      storeId: String(ranking?.id || kyc?.storeId || rawId),
      slug: String(ranking?.slug || kyc?.storeId || rawId),
      name: String(ranking?.name || kyc?.storeName || rawId),
      url: String(ranking?.storefrontUrl || (ranking?.slug ? `/store/${ranking.slug}` : kyc ? `/store/${kyc.storeId}` : '')),
      logoUrl: String(ranking?.logoUrl || ''),
      seller: {
        ownerName: String(ranking?.owner?.name || kyc?.owner?.fullName || ''),
        phone: String(ranking?.owner?.phone || kyc?.owner?.phone || ''),
        email: String(ranking?.owner?.email || kyc?.owner?.email || ''),
      },
      revenuePaise: 0,
      ordersCount: 0,
      products: new Map(),
      recent: null,
      recentAt: -Infinity,
    };
    byStore.set(key, acc);
    return acc;
  };

  for (const o of orders) {
    const t = new Date(o.createdAt || '').getTime();
    if (!Number.isFinite(t) || t < fromMs || t > toMs) continue;
    const acc = resolveRow(String(o.storeId || 'unknown'));
    const amt = normalizeOrderTotalPaise(o);
    acc.revenuePaise += amt;
    acc.ordersCount += 1;
    for (const it of Array.isArray(o.items) ? o.items : []) {
      const pid = String(it.productId || it.product?.id || it.title || it.name || 'product');
      const cur = acc.products.get(pid) || { title: String(it.product?.name || it.name || it.title || pid), units: 0, revenuePaise: 0, orderIds: new Set<string>() };
      const qty = Math.max(1, Number(it.quantity || 1));
      cur.units += qty;
      cur.revenuePaise += normalizeOrderItemUnitPaise(it, o) * qty;
      cur.orderIds.add(String(o.id || o.orderNumber || ''));
      acc.products.set(pid, cur);
    }
    if (t > acc.recentAt) {
      acc.recentAt = t;
      acc.recent = o;
    }
  }

  const rows: TrendingStoreRow[] = [...byStore.values()]
    .filter((a) => a.ordersCount > 0)
    .map((a) => {
      const top = [...a.products.values()].sort((x, y) => y.revenuePaise - x.revenuePaise || y.units - x.units)[0];
      const o = a.recent;
      const cls = o ? classifyOrder(o) : 'other';
      const addr = o?.shippingAddress && typeof o.shippingAddress === 'object' ? o.shippingAddress : null;
      return {
        rank: 0,
        storeId: a.storeId,
        slug: a.slug,
        name: a.name,
        url: a.url,
        logoUrl: a.logoUrl,
        seller: a.seller,
        topProduct: top ? { title: top.title, units: top.units, revenuePaise: top.revenuePaise, orders: top.orderIds.size } : { title: '—', units: 0, revenuePaise: 0, orders: 0 },
        mostRecentOrder: o
          ? {
              number: String(o.orderNumber || o.id || 'Order'),
              at: String(o.createdAt || ''),
              amountPaise: normalizeOrderTotalPaise(o),
              statusLabel: cls === 'delivered' ? 'Delivered' : cls === 'cancelled' ? 'Cancelled' : cls === 'rto' ? 'RTO' : (() => { const s = String(o.fulfillmentStatus || o.status || 'Processing'); return s.charAt(0).toUpperCase() + s.slice(1); })(),
              tone: (cls === 'delivered' ? 'emerald' : cls === 'cancelled' ? 'rose' : cls === 'rto' ? 'amber' : 'slate') as TrendingStoreRow['mostRecentOrder'] extends { tone: infer T } | null ? T : 'slate',
              itemCount: Array.isArray(o.items) ? o.items.length : 0,
            }
          : null,
        buyer: o
          ? {
              name: String(o.customerName || addr?.recipientName || 'Buyer'),
              phone: String(o.phone || addr?.phone || ''),
              email: String(o.email || ''),
              location: [addr?.city, addr?.state].filter(Boolean).join(', '),
            }
          : { name: '—', phone: '', email: '', location: '' },
        revenuePaise: a.revenuePaise,
        ordersCount: a.ordersCount,
      };
    })
    .sort((x, y) => y.topProduct.revenuePaise - x.topProduct.revenuePaise || y.revenuePaise - x.revenuePaise);
  rows.forEach((r, i) => { r.rank = i + 1; });

  const totalRevenue = rows.reduce((s, r) => s + r.revenuePaise, 0);
  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    stats: {
      stores: rows.length,
      orders: rows.reduce((s, r) => s + r.ordersCount, 0),
      revenuePaise: totalRevenue,
      topSharePercent: totalRevenue > 0 && rows[0] ? Math.min(100, Math.round((rows[0].topProduct.revenuePaise / totalRevenue) * 1000) / 10) : 0,
    },
    rows,
  };
}

export async function getTrendingStores(from: Date, to: Date) {
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [orders, kycs] = await Promise.all([
    safe(() => listFilteredAdminOrders(), [] as any[]),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
  ]);
  let rankings: any[] = [];
  try {
    const { getStoreRankings } = await import('./store-ranking-service');
    rankings = (await getStoreRankings()).rankings || [];
  } catch {}
  return buildTrendingStores({ orders, rankings, kycs, from, to });
}

export interface LeadsStoreRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  seller: { ownerName: string; phone: string; email: string; location: string };
  channels: { whatsapp: number; instagram: number; facebook: number; youtube: number; organic: number; store: number; other: number };
  totalLeads: number;
  ordersTotal: number;
  delivered: number;
  rto: number;
  cancelled: number;
  checkoutSuccessPct: number;
  revenuePaise: number;
  topProduct: { title: string; units: number; revenuePaise: number };
  mostRecentOrder: { number: string; at: string; amountPaise: number; statusLabel: string; tone: 'emerald' | 'rose' | 'amber' | 'slate' } | null;
  buyer: { name: string; phone: string; email: string; location: string };
  abandoned: {
    count: number;
    valuePaise: number;
    buyer: { name: string; phone: string; email: string; location: string } | null;
  };
}

const CHANNEL_KEYS: Record<string, keyof LeadsStoreRow['channels']> = {
  WHATSAPP: 'whatsapp',
  INSTAGRAM: 'instagram',
  FACEBOOK: 'facebook',
  YOUTUBE: 'youtube',
  GOOGLE_BUSINESS: 'organic',
  ORGANIC: 'organic',
  STOREFRONT_FORM: 'store',
  STORE: 'store',
  AI_AGENT: 'other',
};

export function buildLeadsOverview(input: {
  orders: any[];
  rankings: any[];
  kycs: StoreKycRecord[];
  leadsByStore: Map<string, { channels: Record<string, number>; total: number; latestLead?: { name: string; phone: string; email: string; productInterest?: string; at?: string } | null }>;
  from: Date;
  to: Date;
}) {
  const { orders, rankings, kycs, leadsByStore, from, to } = input;
  const fromMs = from.getTime(), toMs = to.getTime();
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);
  const leadByAlias = new Map<string, { channels: Record<string, number>; total: number; latestLead?: { name: string; phone: string; email: string; productInterest?: string; at?: string } | null }>();
  for (const [key, val] of leadsByStore) for (const a of getTenantStoreAliases(key)) leadByAlias.set(a.toLowerCase(), val);

  interface Acc {
    storeId: string; slug: string; name: string; url: string; logoUrl: string;
    seller: LeadsStoreRow['seller'];
    ordersTotal: number; delivered: number; rto: number; cancelled: number; revenuePaise: number;
    products: Map<string, { title: string; units: number; revenuePaise: number }>;
    recent: any; recentAt: number;
    abandonedCount: number; abandonedValue: number; abandonedBuyer: LeadsStoreRow['abandoned']['buyer']; abandonedAt: number;
  }
  const byStore = new Map<string, Acc>();
  const rankByAlias = new Map<string, any>();
  for (const r of rankings) {
    for (const key of [r.slug, r.id]) {
      if (!key) continue;
      for (const a of getTenantStoreAliases(key)) rankByAlias.set(a.toLowerCase(), r);
    }
  }
  const resolve = (rawId: string): Acc => {
    const canonical = normalizeTenantStoreId(rawId, rawId);
    const ranking = rankByAlias.get(canonical.toLowerCase()) || rankByAlias.get(String(rawId).toLowerCase());
    const kyc = kycByAlias.get(canonical.toLowerCase()) || kycByAlias.get(String(rawId).toLowerCase());
    const key = String(ranking?.slug || ranking?.id || kyc?.storeId || canonical).toLowerCase();
    const existing = byStore.get(key);
    if (existing) return existing;
    const acc: Acc = {
      storeId: String(ranking?.id || kyc?.storeId || rawId),
      slug: String(ranking?.slug || kyc?.storeId || rawId),
      name: String(ranking?.name || kyc?.storeName || rawId),
      url: String(ranking?.storefrontUrl || (ranking?.slug ? `/store/${ranking.slug}` : kyc ? `/store/${kyc.storeId}` : '')),
      logoUrl: String(ranking?.logoUrl || ''),
      seller: {
        ownerName: String(ranking?.owner?.name || kyc?.owner?.fullName || ''),
        phone: String(ranking?.owner?.phone || kyc?.owner?.phone || ''),
        email: String(ranking?.owner?.email || kyc?.owner?.email || ''),
        location: (() => {
          const addr: any = ranking?.address;
          if (typeof addr === 'string' && addr.trim()) return addr.trim();
          if (addr && typeof addr === 'object') {
            const loc = [addr.city, addr.state].filter(Boolean).join(', ');
            if (loc) return loc;
          }
          const kycLoc = (kyc?.locations || []).find((l) => l.city || l.state);
          return kycLoc ? [kycLoc.city, kycLoc.state].filter(Boolean).join(', ') : '';
        })(),
      },
      ordersTotal: 0, delivered: 0, rto: 0, cancelled: 0, revenuePaise: 0,
      products: new Map(), recent: null, recentAt: -Infinity,
      abandonedCount: 0, abandonedValue: 0, abandonedBuyer: null, abandonedAt: -Infinity,
    };
    byStore.set(key, acc);
    // Pre-seed stores that have leads but no orders in range
    return acc;
  };

  // Seed rows for every store with leads (even zero orders in range)
  for (const key of leadsByStore.keys()) resolve(key);

  for (const o of orders) {
    const t = new Date(o.createdAt || '').getTime();
    if (!Number.isFinite(t) || t < fromMs || t > toMs) continue;
    const acc = resolve(String(o.storeId || 'unknown'));
    acc.ordersTotal += 1;
    acc.revenuePaise += normalizeOrderTotalPaise(o);
    const cls = classifyOrder(o);
    if (cls === 'delivered') acc.delivered += 1;
    else if (cls === 'rto') acc.rto += 1;
    else if (cls === 'cancelled') acc.cancelled += 1;
    if (String(o.status || '').toLowerCase() === 'pending' && String(o.paymentStatus || '').toLowerCase() === 'pending') {
      acc.abandonedCount += 1;
      acc.abandonedValue += normalizeOrderTotalPaise(o);
      if (t > acc.abandonedAt) {
        acc.abandonedAt = t;
        const addr = o.shippingAddress && typeof o.shippingAddress === 'object' ? o.shippingAddress : null;
        acc.abandonedBuyer = {
          name: String(o.customerName || addr?.recipientName || 'Buyer'),
          phone: String(o.phone || addr?.phone || ''),
          email: String(o.email || ''),
          location: [addr?.city, addr?.state].filter(Boolean).join(', '),
        };
      }
    }
    for (const it of Array.isArray(o.items) ? o.items : []) {
      const pid = String(it.productId || it.product?.id || it.title || it.name || 'product');
      const cur = acc.products.get(pid) || { title: String(it.product?.name || it.name || it.title || pid), units: 0, revenuePaise: 0 };
      const qty = Math.max(1, Number(it.quantity || 1));
      cur.units += qty;
      cur.revenuePaise += Number(it.price || 0) * qty;
      acc.products.set(pid, cur);
    }
    if (t > acc.recentAt) { acc.recentAt = t; acc.recent = o; }
  }

  const rows: LeadsStoreRow[] = [...byStore.values()].map((a) => {
    const leadEntry = leadByAlias.get(a.slug.toLowerCase()) || leadByAlias.get(a.storeId.toLowerCase());
    const channels: LeadsStoreRow['channels'] = { whatsapp: 0, instagram: 0, facebook: 0, youtube: 0, organic: 0, store: 0, other: 0 };
    if (leadEntry) {
      for (const [src, count] of Object.entries(leadEntry.channels || {})) {
        const key = CHANNEL_KEYS[String(src).toUpperCase()] || 'other';
        channels[key] += Number(count || 0);
      }
    }
    const totalLeads = leadEntry ? Math.max(Number(leadEntry.total || 0), Object.values(channels).reduce((s, v) => s + v, 0)) : 0;
    const top = [...a.products.values()].sort((x, y) => y.revenuePaise - x.revenuePaise || y.units - x.units)[0];
    const o = a.recent;
    const cls = o ? classifyOrder(o) : 'other';
    const addr = o?.shippingAddress && typeof o.shippingAddress === 'object' ? o.shippingAddress : null;
    const successDenom = a.ordersTotal;
    return {
      rank: 0,
      storeId: a.storeId,
      slug: a.slug,
      name: a.name,
      url: a.url,
      logoUrl: a.logoUrl,
      seller: a.seller,
      channels,
      totalLeads,
      ordersTotal: a.ordersTotal,
      delivered: a.delivered,
      rto: a.rto,
      cancelled: a.cancelled,
      checkoutSuccessPct: successDenom > 0 ? Math.round(((successDenom - a.cancelled) / successDenom) * 1000) / 10 : 0,
      revenuePaise: a.revenuePaise,
      topProduct: top ? { title: top.title, units: top.units, revenuePaise: top.revenuePaise } : { title: '—', units: 0, revenuePaise: 0 },
      mostRecentOrder: o
        ? {
            number: String(o.orderNumber || o.id || 'Order'),
            at: String(o.createdAt || ''),
            amountPaise: normalizeOrderTotalPaise(o),
            statusLabel: cls === 'delivered' ? 'Delivered' : cls === 'cancelled' ? 'Cancelled' : cls === 'rto' ? 'RTO' : (() => { const s = String(o.fulfillmentStatus || o.status || 'Processing'); return s.charAt(0).toUpperCase() + s.slice(1); })(),
            tone: (cls === 'delivered' ? 'emerald' : cls === 'cancelled' ? 'rose' : cls === 'rto' ? 'amber' : 'slate') as 'emerald' | 'rose' | 'amber' | 'slate',
          }
        : null,
      buyer: o
        ? {
            name: String(o.customerName || addr?.recipientName || 'Buyer'),
            phone: String(o.phone || addr?.phone || ''),
            email: String(o.email || ''),
            location: [addr?.city, addr?.state].filter(Boolean).join(', '),
          }
        : leadEntry?.latestLead
          ? {
              // No order yet: surface the most recent lead's contact (mobile/email)
              // from the existing lead pipeline. Lead records carry no location field.
              name: String(leadEntry.latestLead.name || '—'),
              phone: String(leadEntry.latestLead.phone || ''),
              email: String(leadEntry.latestLead.email || ''),
              location: '',
            }
          : { name: '—', phone: '', email: '', location: '' },
      abandoned: { count: a.abandonedCount, valuePaise: a.abandonedValue, buyer: a.abandonedBuyer },
    };
  });
  rows.sort((x, y) => y.totalLeads - x.totalLeads || y.revenuePaise - x.revenuePaise);
  rows.forEach((r, i) => { r.rank = i + 1; });

  const byChannel: LeadsStoreRow['channels'] = { whatsapp: 0, instagram: 0, facebook: 0, youtube: 0, organic: 0, store: 0, other: 0 };
  for (const r of rows) for (const k of Object.keys(byChannel) as Array<keyof typeof byChannel>) byChannel[k] += r.channels[k];
  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    stats: {
      totalLeads: rows.reduce((s, r) => s + r.totalLeads, 0),
      byChannel,
      stores: rows.length,
      orders: rows.reduce((s, r) => s + r.ordersTotal, 0),
      revenuePaise: rows.reduce((s, r) => s + r.revenuePaise, 0),
      delivered: rows.reduce((s, r) => s + r.delivered, 0),
      rto: rows.reduce((s, r) => s + r.rto, 0),
      cancelled: rows.reduce((s, r) => s + r.cancelled, 0),
      abandonedCarts: rows.reduce((s, r) => s + r.abandoned.count, 0),
      abandonedValuePaise: rows.reduce((s, r) => s + r.abandoned.valuePaise, 0),
    },
    rows,
  };
}

let leadsOverviewCache: { at: number; key: string; data: ReturnType<typeof buildLeadsOverview> } | null = null;

export async function getLeadsOverview(from: Date, to: Date) {
  const cacheKey = from.toISOString() + '|' + to.toISOString();
  if (leadsOverviewCache && leadsOverviewCache.key === cacheKey && Date.now() - leadsOverviewCache.at < 35000) {
    return leadsOverviewCache.data;
  }
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [orders, kycs, mergedStores, cloudLeads] = await Promise.all([
    safe(() => listFilteredAdminOrders(), [] as any[]),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
    safe(() => fetchSupabaseDomainStates<any>('leads'), [] as any[]),
  ]);
  const rankings: any[] = mergedStores.rankings;
  const leadsByStore = new Map<string, { channels: Record<string, number>; total: number; latestLead?: { name: string; phone: string; email: string; productInterest?: string; at?: string } | null }>();
  try {
    const { listAllLeadChannelCounts } = await import('./lead-generation-service');
    for (const s of listAllLeadChannelCounts()) {
      if (isEphemeralAdminTestRecord(s?.storeId)) continue;
      const channels = s.channels || {};
      const total = Number(s.total || 0);
      if (total <= 0 && Object.keys(channels).length === 0) continue;
      leadsByStore.set(String(s.storeId), { channels, total, latestLead: s.latestLead || null });
    }
  } catch {}
  for (const cs of cloudLeads) {
    const sid = String(cs.storeId || '');
    if (!sid || isEphemeralAdminTestRecord(sid)) continue;
    const aliases = getTenantStoreAliases(sid).map((a) => a.toLowerCase());
    if (Array.from(leadsByStore.keys()).some((k) => aliases.includes(k.toLowerCase()))) continue;
    const leadsList = Array.isArray(cs.leads) ? cs.leads : [];
    const channels: Record<string, number> = {};
    let latestLead: any = null;
    for (const l of leadsList) {
      const ch = String(l.source || l.channel || 'OTHER').toUpperCase();
      channels[ch] = (channels[ch] || 0) + 1;
      const t = String(l.updatedAt || l.createdAt || '');
      if (!latestLead || t > String(latestLead.at || '')) {
        latestLead = { name: String(l.name || ''), phone: String(l.phone || ''), email: String(l.email || ''), productInterest: String(l.productInterest || ''), at: t };
      }
    }
    const total = Math.max(leadsList.length, Number(cs.summary?.totalLeads || 0));
    if (total > 0 || Object.keys(channels).length > 0) {
      leadsByStore.set(sid, { channels, total, latestLead });
    }
  }
  const data = buildLeadsOverview({ orders, rankings, kycs, leadsByStore, from, to });
  leadsOverviewCache = { at: Date.now(), key: cacheKey, data };
  return data;
}

export const AGENT_LOAD_CATEGORIES = [
  'customer', 'order', 'transactions', 'support', 'inventory', 'social',
  'leaderboard', 'logistics', 'finance', 'marketing', 'seo', 'supervisor',
] as const;

export type AgentCategoryStatus = 'HEALTHY' | 'ATTENTION' | 'DEGRADED' | 'PAUSED' | 'OFF' | 'NONE';

export interface AgentLoadCategory {
  category: string;
  label: string;
  status: AgentCategoryStatus;
  agents: number;
  requests: number;
  responses: number;
  errors: number;
  title: string;
}

export interface AgentLoadAgentDetail {
  id: string;
  name: string;
  category: string;
  enabled: boolean;
  healthStatus: string;
  healthScore: number;
  requests: number;
  responses: number;
  successRatePercent: number;
  errorLogs: number;
  criticalOpen: number;
  uptimePercent: number;
  avgLatencyMs: number;
  lastRunAt: string;
}

export interface AgentLoadStoreRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  seller: { ownerName: string; phone: string; email: string; location: string };
  categories: AgentLoadCategory[];
  agents: AgentLoadAgentDetail[];
  totalAgents: number;
  activeAgents: number;
  requests: number;
  responses: number;
  successRatePercent: number;
  recentRequests: number;
  todayRequests: number;
  errors: number;
  criticalOpen: number;
  pendingApprovals: number;
  loadPercent: number;
  avgHealthScore: number;
  providersConnected: number;
  providersTotal: number;
  lastRunAt: string | null;
  updatedAt: string;
}

const HEALTH_SEVERITY: Record<string, number> = { HEALTHY: 0, PAUSED: 1, ATTENTION: 2, DEGRADED: 3 };
const SEVERITY_STATUS: AgentCategoryStatus[] = ['HEALTHY', 'PAUSED', 'ATTENTION', 'DEGRADED'];

export function buildAgentLoadOverview(input: {
  aiStates: any[];
  rankings: any[];
  kycs: StoreKycRecord[];
}) {
  const { aiStates, rankings, kycs } = input;
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);
  const rankByAlias = new Map<string, any>();
  for (const r of rankings) {
    for (const key of [r.slug, r.id]) {
      if (!key) continue;
      for (const a of getTenantStoreAliases(key)) rankByAlias.set(a.toLowerCase(), r);
    }
  }

  const labelOf = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);
  const rows: AgentLoadStoreRow[] = aiStates.map((st: any) => {
    const canonical = normalizeTenantStoreId(String(st.storeId || ''), String(st.storeId || ''));
    const ranking = rankByAlias.get(canonical.toLowerCase()) || rankByAlias.get(String(st.storeId || '').toLowerCase());
    const kyc = kycByAlias.get(canonical.toLowerCase()) || kycByAlias.get(String(st.storeId || '').toLowerCase());
    const logs: any[] = Array.isArray(st.logs) ? st.logs : [];
    const critical: any[] = Array.isArray(st.criticalIssues) ? st.criticalIssues : [];

    const agents: AgentLoadAgentDetail[] = (Array.isArray(st.agents) ? st.agents : []).map((a: any) => {
      const requests = Math.max(0, Number(a.actionsExecuted || 0));
      const sr = a.successRatePercent != null ? Number(a.successRatePercent) : null;
      const errorLogs = logs.filter((l) => l.agentId === a.id && l.status === 'ERROR').length;
      const responses = sr != null && Number.isFinite(sr) ? Math.round((requests * Math.min(100, Math.max(0, sr))) / 100) : Math.max(0, requests - errorLogs);
      return {
        id: String(a.id || ''),
        name: String(a.name || a.id || 'Agent'),
        category: String(a.category || 'custom'),
        enabled: Boolean(a.enabled),
        healthStatus: String(a.healthStatus || (a.enabled ? 'HEALTHY' : 'PAUSED')),
        healthScore: Number(a.healthScore || 0),
        requests,
        responses,
        successRatePercent: sr != null && Number.isFinite(sr) ? Math.round(sr * 10) / 10 : requests > 0 ? Math.round((responses / requests) * 1000) / 10 : 0,
        errorLogs,
        criticalOpen: critical.filter((c) => c.agentId === a.id && !c.resolved).length,
        uptimePercent: Number(a.uptimePercent || 0),
        avgLatencyMs: Number(a.avgLatencyMs || 0),
        lastRunAt: String(a.lastRunAt || ''),
      };
    });

    const extraCats = [...new Set(agents.map((a) => a.category))].filter(
      (c) => !(AGENT_LOAD_CATEGORIES as readonly string[]).includes(c)
    );
    const allCats = [...AGENT_LOAD_CATEGORIES, ...extraCats];
    const categories: AgentLoadCategory[] = allCats.map((cat) => {
      const inCat = agents.filter((a) => a.category === cat);
      const enabled = inCat.filter((a) => a.enabled);
      let status: AgentCategoryStatus = 'NONE';
      if (inCat.length > 0) {
        if (enabled.length === 0) status = 'OFF';
        else {
          const worst = Math.max(...enabled.map((a) => HEALTH_SEVERITY[a.healthStatus] ?? 0));
          status = SEVERITY_STATUS[worst] || 'HEALTHY';
        }
      }
      const requests = inCat.reduce((s, a) => s + a.requests, 0);
      const responses = inCat.reduce((s, a) => s + a.responses, 0);
      const errors = inCat.reduce((s, a) => s + a.errorLogs + a.criticalOpen, 0);
      const title =
        inCat.length > 0
          ? inCat
              .map((a) => `${a.name} — ${a.enabled ? a.healthStatus : 'OFF'} ${a.healthScore}% · ${a.requests} req · ${a.responses} res · ${a.errorLogs + a.criticalOpen} err`)
              .join('\n')
          : 'No agents in this category';
      return { category: cat, label: labelOf(cat), status, agents: inCat.length, requests, responses, errors, title };
    });

    const requests = agents.reduce((s, a) => s + a.requests, 0);
    const responses = agents.reduce((s, a) => s + a.responses, 0);
    // Live activity signal: swarm runs append to each agent's dailySeries
    // (last slot = today). Cumulative totals are dominated by identical
    // seed defaults across stores, so recent windows drive the chart.
    const rawAgents: any[] = Array.isArray(st.agents) ? st.agents : [];
    const recentRequests = rawAgents.reduce((s, a) => {
      const ds: any[] = Array.isArray(a.dailySeries) ? a.dailySeries : [];
      return s + ds.slice(-7).reduce((x, y) => x + (Number(y) || 0), 0);
    }, 0);
    const todayRequests = rawAgents.reduce((s, a) => {
      const ds: any[] = Array.isArray(a.dailySeries) ? a.dailySeries : [];
      return s + (Number(ds[ds.length - 1]) || 0);
    }, 0);
    const addr: any = ranking?.address;
    const kycLoc = (kyc?.locations || []).find((l) => l.city || l.state);
    return {
      rank: 0,
      storeId: String(ranking?.id || kyc?.storeId || st.storeId || ''),
      slug: String(ranking?.slug || kyc?.storeId || st.storeId || ''),
      name: String(ranking?.name || kyc?.storeName || st.storeId || 'Store'),
      url: String(ranking?.storefrontUrl || (ranking?.slug ? `/store/${ranking.slug}` : st.storeId ? `/store/${st.storeId}` : '')),
      logoUrl: String(ranking?.logoUrl || ''),
      seller: {
        ownerName: String(ranking?.owner?.name || kyc?.owner?.fullName || ''),
        phone: String(ranking?.owner?.phone || kyc?.owner?.phone || ''),
        email: String(ranking?.owner?.email || kyc?.owner?.email || ''),
        location:
          typeof addr === 'string' && addr.trim()
            ? addr.trim()
            : addr && typeof addr === 'object'
              ? [addr.city, addr.state].filter(Boolean).join(', ')
              : kycLoc
                ? [kycLoc.city, kycLoc.state].filter(Boolean).join(', ')
                : '',
      },
      categories,
      agents,
      totalAgents: agents.length,
      activeAgents: agents.filter((a) => a.enabled).length,
      requests,
      responses,
      successRatePercent: requests > 0 ? Math.round((responses / requests) * 1000) / 10 : 0,
      recentRequests,
      todayRequests,
      errors: agents.reduce((s, a) => s + a.errorLogs, 0),
      criticalOpen: critical.filter((c) => !c.resolved).length,
      pendingApprovals: (Array.isArray(st.approvalQueue) ? st.approvalQueue : []).filter((ap: any) => ap.status === 'PENDING_OWNER_APPROVAL').length,
      loadPercent: 0,
      avgHealthScore: agents.length > 0 ? Math.round(agents.reduce((s, a) => s + a.healthScore, 0) / agents.length) : 0,
      providersConnected: (Array.isArray(st.providers) ? st.providers : []).filter((p: any) => p.enabled && p.status === 'CONNECTED').length,
      providersTotal: Array.isArray(st.providers) ? st.providers.length : 0,
      lastRunAt: agents.reduce((acc: string | null, a) => (a.lastRunAt && (!acc || a.lastRunAt > acc) ? a.lastRunAt : acc), null as string | null),
      updatedAt: String(st.updatedAt || ''),
    } satisfies AgentLoadStoreRow;
  });

  // Dedupe alias-collision states (e.g. a legacy 'artisancrafts' state and
  // the canonical 'store_artisan_01' state resolving to the same store):
  // keep the row with real activity (criticals, last run, health) over the
  // pristine clone. Storage itself is untouched.
  const dedupeScore = (x: AgentLoadStoreRow) => x.criticalOpen * 100 + (x.lastRunAt ? 10 : 0) + (x.avgHealthScore || 0) + x.requests / 10000;
  const deduped = new Map<string, AgentLoadStoreRow>();
  for (const r of rows) {
    const key = String(r.slug || r.storeId).toLowerCase();
    const prev = deduped.get(key);
    if (!prev || dedupeScore(r) > dedupeScore(prev)) deduped.set(key, r);
  }
  if (deduped.size !== rows.length) {
    rows.length = 0;
    rows.push(...deduped.values());
  }

  const totalRequests = rows.reduce((s, r) => s + r.requests, 0);
  for (const r of rows) r.loadPercent = totalRequests > 0 ? Math.round((r.requests / totalRequests) * 1000) / 10 : 0;
  rows.sort((x, y) => y.requests - x.requests || y.errors - x.errors || x.name.localeCompare(y.name));
  rows.forEach((r, i) => { r.rank = i + 1; });

  const catalogById = new Map<string, { id: string; name: string; category: string }>();
  for (const st of aiStates) {
    for (const a of Array.isArray(st.agents) ? st.agents : []) {
      const id = String(a.id || '');
      if (id && !catalogById.has(id)) {
        catalogById.set(id, { id, name: String(a.name || id), category: String(a.category || 'custom') });
      }
    }
  }
  const aggCatIndex = (c: string) => {
    const i = (AGENT_LOAD_CATEGORIES as readonly string[]).indexOf(c);
    return i < 0 ? AGENT_LOAD_CATEGORIES.length : i;
  };
  const agentCatalog = [...catalogById.values()].sort((x, y) => aggCatIndex(x.category) - aggCatIndex(y.category));

  const totalResponses = rows.reduce((s, r) => s + r.responses, 0);
  return {
    generatedAt: new Date().toISOString(),
    categories: [...AGENT_LOAD_CATEGORIES],
    agentCatalog,
    stats: {
      stores: rows.length,
      totalAgents: rows.reduce((s, r) => s + r.totalAgents, 0),
      activeAgents: rows.reduce((s, r) => s + r.activeAgents, 0),
      requests: totalRequests,
      responses: totalResponses,
      successRatePercent: totalRequests > 0 ? Math.round((totalResponses / totalRequests) * 1000) / 10 : 0,
      recentRequests: rows.reduce((s, r) => s + r.recentRequests, 0),
      todayRequests: rows.reduce((s, r) => s + r.todayRequests, 0),
      errors: rows.reduce((s, r) => s + r.errors, 0),
      criticalOpen: rows.reduce((s, r) => s + r.criticalOpen, 0),
      pendingApprovals: rows.reduce((s, r) => s + r.pendingApprovals, 0),
      providersConnected: rows.reduce((s, r) => s + r.providersConnected, 0),
    },
    rows,
  };
}

let agentLoadCache: { at: number; data: ReturnType<typeof buildAgentLoadOverview> } | null = null;

export async function getAgentLoadOverview() {
  if (agentLoadCache && Date.now() - agentLoadCache.at < 35000) return agentLoadCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [kycs, mergedStores, cloudAiStates] = await Promise.all([
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
    safe(() => fetchSupabaseDomainStates<any>('aiAgents'), [] as any[]),
  ]);
  const rankings: any[] = mergedStores.rankings;
  let localAiStates: any[] = [];
  try {
    const { listAllAiAgentStates } = await import('./ai-agents-service');
    localAiStates = listAllAiAgentStates() as any[];
  } catch {}
  const aiStates = mergeDomainStatesByStore(localAiStates, cloudAiStates).filter(
    (st: any) => !isEphemeralAdminTestRecord(st?.storeId)
  );
  const data = buildAgentLoadOverview({ aiStates, rankings, kycs });
  agentLoadCache = { at: Date.now(), data };
  return data;
}

export type ApiChannelStatus = 'CONNECTED' | 'PARTIAL' | 'ERROR' | 'OFF' | 'NONE';

export interface ApiChannelCell {
  status: ApiChannelStatus;
  detail: string;
}

export interface StoreApiRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  seller: { ownerName: string; phone: string; email: string; location: string };
  channels: {
    whatsapp: ApiChannelCell;
    facebook: ApiChannelCell;
    instagram: ApiChannelCell;
    sms: ApiChannelCell;
    email: ApiChannelCell;
    aiProviders: ApiChannelCell;
    payments: ApiChannelCell;
  };
  overall: 'HEALTHY' | 'DEGRADED' | 'PARTIAL' | 'NOT_CONFIGURED';
  connectedCount: number;
  errorCount: number;
  partialCount: number;
  updatedAt: string;
}

const apiNone = (): ApiChannelCell => ({ status: 'NONE', detail: 'Not configured' });

export function deriveStoreApiChannels(input: {
  notif?: any;
  social?: any;
  payment?: any;
  ai?: any;
}): StoreApiRow['channels'] {
  const { notif, social, payment, ai } = input;
  const socialAccount = (platform: string) =>
    (Array.isArray(social?.accounts) ? social.accounts : []).find((a: any) => String(a.platform || '').toLowerCase() === platform);

  let whatsapp: ApiChannelCell;
  if (notif) {
    whatsapp = notif.channels?.whatsapp
      ? notif.apiMcp?.whatsappProviderId
        ? { status: 'CONNECTED', detail: String(notif.apiMcp.whatsappProviderId) }
        : { status: 'PARTIAL', detail: 'Provider not configured' }
      : { status: 'OFF', detail: 'Channel disabled' };
  } else {
    const acc = socialAccount('whatsapp');
    whatsapp = acc ? (acc.connected ? { status: 'CONNECTED', detail: String(acc.handleOrUrl || acc.name || 'Connected') } : { status: 'ERROR', detail: 'Disconnected' }) : apiNone();
  }

  const socialCell = (platform: string): ApiChannelCell => {
    const acc = socialAccount(platform);
    if (!acc) return apiNone();
    return acc.connected
      ? { status: 'CONNECTED', detail: String(acc.handleOrUrl || acc.name || 'Connected') }
      : { status: 'ERROR', detail: 'Disconnected' };
  };

  const sms: ApiChannelCell = !notif
    ? apiNone()
    : notif.channels?.sms
      ? notif.apiMcp?.dltSenderHeader
        ? { status: 'CONNECTED', detail: String(notif.apiMcp.dltSenderHeader) }
        : { status: 'PARTIAL', detail: 'DLT header missing' }
      : { status: 'OFF', detail: 'Channel disabled' };

  const email: ApiChannelCell = !notif
    ? apiNone()
    : !notif.channels?.email
      ? { status: 'OFF', detail: 'Channel disabled' }
      : notif.smtp?.enableSmtpOverride && notif.smtp?.smtpHost && notif.smtp?.smtpUser
        ? { status: 'CONNECTED', detail: String(notif.smtp.activeProviderId || notif.smtp.smtpHost) }
        : { status: 'PARTIAL', detail: 'Sandbox (no SMTP)' };

  let aiProviders: ApiChannelCell;
  if (!ai) {
    aiProviders = apiNone();
  } else {
    const providers: any[] = Array.isArray(ai.providers) ? ai.providers : [];
    const enabled = providers.filter((p) => p.enabled);
    const connected = enabled.filter((p) => p.status === 'CONNECTED');
    const hasError = enabled.some((p) => p.status === 'ERROR');
    aiProviders =
      providers.length === 0
        ? { status: 'OFF', detail: 'No providers' }
        : enabled.length === 0
          ? { status: 'OFF', detail: 'All providers disabled' }
          : connected.length > 0
            ? { status: hasError ? 'PARTIAL' : 'CONNECTED', detail: `${connected.length}/${enabled.length} connected` }
            : { status: 'ERROR', detail: 'None connected' };
  }

  let payments: ApiChannelCell;
  if (!payment) {
    payments = apiNone();
  } else {
    const gateways: any[] = Array.isArray(payment.gateways) ? payment.gateways : [];
    const live = gateways.filter((g) => g.enabled && String(g.mode || '').toUpperCase() === 'LIVE');
    payments =
      gateways.length === 0
        ? apiNone()
        : live.length > 0
          ? { status: 'CONNECTED', detail: live.slice(0, 3).map((g) => g.shortCode || g.name).join(', ') }
          : { status: 'ERROR', detail: 'Gateways disabled' };
  }

  return { whatsapp, facebook: socialCell('facebook'), instagram: socialCell('instagram'), sms, email, aiProviders, payments };
}

export function buildStoreApiStatus(input: {
  notifStates: any[];
  socialStates: any[];
  paymentStates: any[];
  aiStates: any[];
  rankings: any[];
  kycs: StoreKycRecord[];
  from: Date;
  to: Date;
}) {
  const { notifStates, socialStates, paymentStates, aiStates, rankings, kycs, from, to } = input;
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);
  const rankByAlias = new Map<string, any>();
  for (const r of rankings) {
    for (const keyVal of [r.slug, r.id]) {
      if (!keyVal) continue;
      for (const a of getTenantStoreAliases(keyVal)) rankByAlias.set(a.toLowerCase(), r);
    }
  }

  interface Acc {
    key: string;
    rawIds: string[];
    notif?: any;
    social?: any;
    payment?: any;
    ai?: any;
  }
  const groups = new Map<string, Acc>();
  const groupFor = (rawId: string): Acc => {
    const canonical = normalizeTenantStoreId(rawId, rawId);
    const ranking = rankByAlias.get(canonical.toLowerCase()) || rankByAlias.get(String(rawId).toLowerCase());
    const kyc = kycByAlias.get(canonical.toLowerCase());
    const key = String(ranking?.slug || ranking?.id || kyc?.storeId || canonical).toLowerCase();
    let acc = groups.get(key);
    if (!acc) {
      acc = { key, rawIds: [] };
      groups.set(key, acc);
    }
    if (!acc.rawIds.includes(rawId)) acc.rawIds.push(rawId);
    return acc;
  };
  for (const s of notifStates) { const g = groupFor(String(s.storeId || '')); if (!g.notif) g.notif = s; }
  for (const s of socialStates) { const g = groupFor(String(s.storeId || '')); if (!g.social) g.social = s; }
  for (const s of paymentStates) { const g = groupFor(String(s.storeId || '')); if (!g.payment) g.payment = s; }
  for (const s of aiStates) { const g = groupFor(String(s.storeId || '')); if (!g.ai) g.ai = s; }

  const rows: StoreApiRow[] = [...groups.values()].map((g) => {
    const ranking = rankByAlias.get(g.key);
    const kyc = kycByAlias.get(g.key) || g.rawIds.map((id) => kycByAlias.get(normalizeTenantStoreId(id, id).toLowerCase())).find(Boolean);
    const channels = deriveStoreApiChannels({ notif: g.notif, social: g.social, payment: g.payment, ai: g.ai });
    const cells = Object.values(channels);
    const connectedCount = cells.filter((c) => c.status === 'CONNECTED').length;
    const errorCount = cells.filter((c) => c.status === 'ERROR').length;
    const partialCount = cells.filter((c) => c.status === 'PARTIAL').length;
    const overall: StoreApiRow['overall'] =
      errorCount > 0 ? 'DEGRADED' : partialCount > 0 ? 'PARTIAL' : connectedCount > 0 ? 'HEALTHY' : 'NOT_CONFIGURED';
    const addr: any = ranking?.address;
    const kycLoc = (kyc?.locations || []).find((l) => l.city || l.state);
    const updatedAt = [g.notif?.updatedAt, g.social?.updatedAt, g.payment?.updatedAt, g.ai?.updatedAt]
      .map((x) => String(x || ''))
      .filter(Boolean)
      .sort()
      .pop() || '';
    return {
      rank: 0,
      storeId: String(ranking?.id || kyc?.storeId || g.rawIds[0] || ''),
      slug: String(ranking?.slug || kyc?.storeId || g.rawIds[0] || ''),
      name: String(ranking?.name || kyc?.storeName || g.rawIds[0] || 'Store'),
      url: String(ranking?.storefrontUrl || (ranking?.slug ? `/store/${ranking.slug}` : g.rawIds[0] ? `/store/${g.rawIds[0]}` : '')),
      logoUrl: String(ranking?.logoUrl || ''),
      seller: {
        ownerName: String(ranking?.owner?.name || kyc?.owner?.fullName || ''),
        phone: String(ranking?.owner?.phone || kyc?.owner?.phone || ''),
        email: String(ranking?.owner?.email || kyc?.owner?.email || ''),
        location:
          typeof addr === 'string' && addr.trim()
            ? addr.trim()
            : addr && typeof addr === 'object'
              ? [addr.city, addr.state].filter(Boolean).join(', ')
              : kycLoc
                ? [kycLoc.city, kycLoc.state].filter(Boolean).join(', ')
                : '',
      },
      channels,
      overall,
      connectedCount,
      errorCount,
      partialCount,
      updatedAt,
    };
  });
  rows.sort(
    (x, y) =>
      y.errorCount - x.errorCount ||
      (x.overall === 'NOT_CONFIGURED' ? 1 : 0) - (y.overall === 'NOT_CONFIGURED' ? 1 : 0) ||
      x.connectedCount - y.connectedCount ||
      x.name.localeCompare(y.name)
  );
  rows.forEach((r, i) => { r.rank = i + 1; });

  // Aggregate API status events over time: AI supervision logs (status per
  // event) + provider last-tested timestamps, bucketed by day in range.
  const fromMs = from.getTime();
  const toMs = to.getTime();
  const days: Array<{ date: string; ok: number; warn: number; error: number }> = [];
  const dayIndex = new Map<string, number>();
  for (let t = fromMs; t <= toMs; t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10);
    dayIndex.set(d, days.length);
    days.push({ date: d, ok: 0, warn: 0, error: 0 });
  }
  const bump = (iso: string, kind: 'ok' | 'warn' | 'error') => {
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t) || t < fromMs || t > toMs) return;
    const idx = dayIndex.get(new Date(t).toISOString().slice(0, 10));
    if (idx != null) days[idx][kind] += 1;
  };
  for (const st of aiStates) {
    for (const l of Array.isArray(st.logs) ? st.logs : []) {
      if (l.status === 'SUCCESS') bump(String(l.timestamp || ''), 'ok');
      else if (l.status === 'ERROR') bump(String(l.timestamp || ''), 'error');
      else bump(String(l.timestamp || ''), 'warn');
    }
    for (const p of Array.isArray(st.providers) ? st.providers : []) {
      if (p.lastTestedAt) bump(String(p.lastTestedAt), p.status === 'CONNECTED' ? 'ok' : 'error');
    }
  }

  const channelKeys = Object.keys(rows[0]?.channels || {}) as Array<keyof StoreApiRow['channels']>;
  const perChannelConnected: Record<string, number> = {};
  for (const k of channelKeys) perChannelConnected[k] = rows.filter((r) => r.channels[k].status === 'CONNECTED').length;

  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    stats: {
      stores: rows.length,
      connectedChannels: rows.reduce((s, r) => s + r.connectedCount, 0),
      errorChannels: rows.reduce((s, r) => s + r.errorCount, 0),
      partialChannels: rows.reduce((s, r) => s + r.partialCount, 0),
      healthyStores: rows.filter((r) => r.overall === 'HEALTHY').length,
      degradedStores: rows.filter((r) => r.overall === 'DEGRADED').length,
      partialStores: rows.filter((r) => r.overall === 'PARTIAL').length,
      notConfiguredStores: rows.filter((r) => r.overall === 'NOT_CONFIGURED').length,
      perChannelConnected,
    },
    series: days,
    rows,
  };
}

let storeApiCache: { at: number; key: string; data: ReturnType<typeof buildStoreApiStatus> } | null = null;

export async function getStoreApiStatus(from: Date, to: Date) {
  const cacheKey = from.toISOString() + '|' + to.toISOString();
  if (storeApiCache && storeApiCache.key === cacheKey && Date.now() - storeApiCache.at < 35000) {
    return storeApiCache.data;
  }
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [kycs, mergedStores, cloudNotif, cloudSocial, cloudPay, cloudAi] = await Promise.all([
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
    safe(() => fetchSupabaseDomainStates<any>('notifications'), [] as any[]),
    safe(() => fetchSupabaseDomainStates<any>('socialMedia'), [] as any[]),
    safe(() => fetchSupabaseDomainStates<any>('paymentGateways'), [] as any[]),
    safe(() => fetchSupabaseDomainStates<any>('aiAgents'), [] as any[]),
  ]);
  const rankings: any[] = mergedStores.rankings;
  const [localNotif, localSocial, localPay, localAi] = await Promise.all([
    (async () => { try { const m = await import('./notification-service'); return m.listAllNotificationStates() as any[]; } catch { return []; } })(),
    (async () => { try { const m = await import('./social-media-service'); return m.listAllSocialMediaStates() as any[]; } catch { return []; } })(),
    (async () => { try { const m = await import('./payment-gateways-service'); return m.listAllPaymentGatewayStates() as any[]; } catch { return []; } })(),
    (async () => { try { const m = await import('./ai-agents-service'); return m.listAllAiAgentStates() as any[]; } catch { return []; } })(),
  ]);
  const notifStates = mergeDomainStatesByStore(localNotif, cloudNotif);
  const socialStates = mergeDomainStatesByStore(localSocial, cloudSocial);
  const paymentStates = mergeDomainStatesByStore(localPay, cloudPay);
  const aiStates = mergeDomainStatesByStore(localAi, cloudAi);
  const data = buildStoreApiStatus({ notifStates, socialStates, paymentStates, aiStates, rankings, kycs, from, to });
  storeApiCache = { at: Date.now(), key: cacheKey, data };
  return data;
}

export interface RegisteredStoreRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  ownerName: string;
  phone: string;
  email: string;
  locations: string[];
  kycStatus: string;
  bankStatus: string;
  accountStatus: string;
  membershipType: string;
  membershipLabel: string;
  membershipStart: string | null;
  membershipExpiry: string | null;
  daysRemaining: number | null;
  membershipStatus: string;
  membershipTimesTaken: number;
  retentionDays: number | null;
  productsSold: number;
  ordersCount: number;
  earningsPaise: number;
  suggestedAction: string;
  suggestedTone: 'rose' | 'amber' | 'sky' | 'emerald' | 'slate';
}

export function buildRegisteredStores(input: {
  overviewRows: any[];
  kycs: StoreKycRecord[];
  orders: any[];
  from: Date;
  to: Date;
  now?: Date;
}) {
  const now = input.now || new Date();
  const { overviewRows, kycs, orders, from, to } = input;
  const fromMs = from.getTime();
  const toMs = to.getTime();
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);

  const rowByAlias = new Map<string, any>();
  for (const r of overviewRows) {
    for (const keyVal of [r.slug, r.storeId]) {
      if (!keyVal) continue;
      for (const a of getTenantStoreAliases(keyVal)) rowByAlias.set(a.toLowerCase(), r);
    }
  }
  interface SalesAgg { units: number; orders: number; earningsPaise: number }
  const salesByRow = new Map<any, SalesAgg>();
  for (const o of orders) {
    const t = new Date(o.createdAt || '').getTime();
    if (!Number.isFinite(t) || t < fromMs || t > toMs) continue;
    const row =
      rowByAlias.get(normalizeTenantStoreId(String(o.storeId || ''), '').toLowerCase()) ||
      rowByAlias.get(String(o.storeId || '').toLowerCase());
    if (!row) continue;
    const agg = salesByRow.get(row) || { units: 0, orders: 0, earningsPaise: 0 };
    agg.orders += 1;
    agg.earningsPaise += normalizeOrderTotalPaise(o);
    for (const it of Array.isArray(o.items) ? o.items : []) agg.units += Math.max(1, Number(it.quantity || 1));
    salesByRow.set(row, agg);
  }

  const rows: RegisteredStoreRow[] = overviewRows.map((r: any) => {
    const kyc = kycByAlias.get(String(r.slug || '').toLowerCase()) || kycByAlias.get(String(r.storeId || '').toLowerCase());
    const sales = salesByRow.get(r) || { units: 0, orders: 0, earningsPaise: 0 };
    const startMs = r.membershipStart ? new Date(r.membershipStart).getTime() : NaN;
    const expiryMs = r.membershipExpiry ? new Date(r.membershipExpiry).getTime() : NaN;
    const cycleDays =
      kyc?.membership?.billingCycle === 'MONTHLY'
        ? 30.44
        : kyc?.membership?.billingCycle === 'ANNUAL'
          ? 365.25
          : kyc?.membership?.durationMonths
            ? Math.max(30, Number(kyc.membership.durationMonths) * 30.44)
            : 365.25;
    const spanDays = Number.isFinite(startMs) && Number.isFinite(expiryMs) ? Math.max(0, (expiryMs - startMs) / 86400000) : 0;
    const membershipTimesTaken = !r.membershipStart ? 0 : kyc?.membership?.billingCycle === 'LIFETIME' ? 1 : Math.max(1, Math.round(spanDays / cycleDays));
    const retentionRef = Number.isFinite(startMs) ? startMs : kyc?.submittedAt ? new Date(kyc.submittedAt).getTime() : NaN;
    const retentionDays = Number.isFinite(retentionRef) ? Math.max(0, Math.floor((now.getTime() - retentionRef) / 86400000)) : null;
    const daysRemaining: number | null = r.daysRemaining ?? null;

    let suggestedAction = 'On track — grow sales';
    let suggestedTone: RegisteredStoreRow['suggestedTone'] = 'emerald';
    if (r.accountStatus === 'SUSPENDED') { suggestedAction = 'Reactivate store'; suggestedTone = 'rose'; }
    else if (r.kycStatus === 'ACTION_REQUIRED') { suggestedAction = 'Complete KYC documents'; suggestedTone = 'rose'; }
    else if (daysRemaining !== null && daysRemaining < 0) { suggestedAction = 'Renew membership now'; suggestedTone = 'rose'; }
    else if (daysRemaining !== null && daysRemaining <= 30) { suggestedAction = `Renewal nudge · ${daysRemaining}d left`; suggestedTone = 'amber'; }
    else if (r.kycStatus === 'IN_REVIEW') { suggestedAction = 'Follow up KYC review'; suggestedTone = 'amber'; }
    else if (r.bankStatus === 'NOT_ADDED') { suggestedAction = 'Add bank details'; suggestedTone = 'amber'; }
    else if (!r.membershipType) { suggestedAction = 'Assign membership plan'; suggestedTone = 'sky'; }
    else if (sales.units === 0) { suggestedAction = 'List first product'; suggestedTone = 'sky'; }

    return {
      rank: 0,
      storeId: String(r.storeId || ''),
      slug: String(r.slug || ''),
      name: String(r.name || r.slug || r.storeId || 'Store'),
      url: String(r.url || ''),
      logoUrl: String(r.logoUrl || ''),
      ownerName: String(r.ownerName || ''),
      phone: String(r.phone || ''),
      email: String(r.email || ''),
      locations: Array.isArray(r.locations) ? r.locations : [],
      kycStatus: String(r.kycStatus || 'UNKNOWN'),
      bankStatus: String(r.bankStatus || 'NOT_ADDED'),
      accountStatus: String(r.accountStatus || 'ACTIVE'),
      membershipType: String(r.membershipType || ''),
      membershipLabel: String(r.membershipLabel || ''),
      membershipStart: r.membershipStart || null,
      membershipExpiry: r.membershipExpiry || null,
      daysRemaining,
      membershipStatus: String(r.membershipStatus || ''),
      membershipTimesTaken,
      retentionDays,
      productsSold: sales.units,
      ordersCount: sales.orders,
      earningsPaise: sales.earningsPaise,
      suggestedAction,
      suggestedTone,
    };
  });
  rows.sort((x, y) => y.earningsPaise - x.earningsPaise || y.productsSold - x.productsSold || x.name.localeCompare(y.name));
  rows.forEach((r, i) => { r.rank = i + 1; });

  // Joins (membership starts) + expiries per month, trailing 12 months.
  const series: Array<{ month: string; joins: number; expiries: number }> = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    series.push({ month: monthKey, joins: 0, expiries: 0 });
  }
  const monthIdx = new Map(series.map((s, i) => [s.month, i]));
  for (const r of rows) {
    if (r.membershipStart) {
      const idx = monthIdx.get(String(r.membershipStart).slice(0, 7));
      if (idx != null) series[idx].joins += 1;
    }
    if (r.membershipExpiry) {
      const idx = monthIdx.get(String(r.membershipExpiry).slice(0, 7));
      if (idx != null) series[idx].expiries += 1;
    }
  }

  return {
    generatedAt: now.toISOString(),
    range: { from: from.toISOString(), to: to.toISOString() },
    stats: {
      stores: rows.length,
      activeMemberships: rows.filter((r) => r.daysRemaining !== null && r.daysRemaining >= 0).length,
      expiring30d: rows.filter((r) => r.daysRemaining !== null && r.daysRemaining >= 0 && r.daysRemaining <= 30).length,
      expired: rows.filter((r) => r.daysRemaining !== null && r.daysRemaining < 0).length,
      noMembership: rows.filter((r) => !r.membershipStart).length,
      totalEarningsPaise: rows.reduce((s, r) => s + r.earningsPaise, 0),
      totalProductsSold: rows.reduce((s, r) => s + r.productsSold, 0),
      totalOrders: rows.reduce((s, r) => s + r.ordersCount, 0),
      avgRetentionDays: rows.filter((r) => r.retentionDays !== null).length
        ? Math.round(rows.reduce((s, r) => s + (r.retentionDays || 0), 0) / rows.filter((r) => r.retentionDays !== null).length)
        : 0,
    },
    series,
    rows,
  };
}

let registeredCache: { at: number; key: string; data: ReturnType<typeof buildRegisteredStores> } | null = null;

export async function getRegisteredStores(from: Date, to: Date, forceRefresh = false) {
  const cacheKey = from.toISOString() + '|' + to.toISOString();
  const mutatedAt = getKycLastMutatedAt();
  if (!forceRefresh && registeredCache && registeredCache.key === cacheKey && Date.now() - registeredCache.at < 35000 && registeredCache.at >= mutatedAt) {
    return registeredCache.data;
  }
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [overview, kycs, orders] = await Promise.all([
    safe(() => getAdminStoresOverview(), { rows: [] } as any),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => listFilteredAdminOrders(), [] as any[]),
  ]);
  const data = buildRegisteredStores({ overviewRows: overview.rows || [], kycs, orders, from, to });
  registeredCache = { at: Date.now(), key: cacheKey, data };
  return data;
}

export interface KycRegistryRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  ownerName: string;
  phone: string;
  email: string;
  locations: string[];
  kycStatus: string;
  bankStatus: string;
  bankName: string;
  bankMasked: string;
  readinessScore: number;
  documents: Array<{ label: string; url: string; mimeType: string; fileName: string }>;
  documentsCount: number;
  docs: { aadhaar: boolean; pan: boolean; cheque: boolean; gst: boolean; licence: boolean };
  missingRequired: string[];
  missingOptional: string[];
  accountStatus: string;
}

const KYC_REQUIRED_DOCS: Array<{ key: 'aadhaar' | 'pan' | 'cheque'; label: string; pattern: RegExp }> = [
  { key: 'aadhaar', label: 'Aadhaar', pattern: /aadhaar|aadhar/ },
  { key: 'pan', label: 'PAN', pattern: /\bpan\b|permanent account/ },
  { key: 'cheque', label: 'Cancelled Cheque', pattern: /cheque|check|cancelled/ },
];
const KYC_OPTIONAL_DOCS: Array<{ key: 'gst' | 'licence'; label: string; pattern: RegExp }> = [
  { key: 'gst', label: 'GST', pattern: /\bgst\b|goods and service/ },
  { key: 'licence', label: 'Shop Licence', pattern: /licen[cs]e|shop act|trade licence/ },
];

export function buildKycRegistry(input: { overviewRows: any[]; kycs: StoreKycRecord[] }) {
  const { overviewRows, kycs } = input;
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);

  const rows: KycRegistryRow[] = overviewRows.map((r: any) => {
    const docs: KycRegistryRow['docs'] = { aadhaar: false, pan: false, cheque: false, gst: false, licence: false };
    for (const d of Array.isArray(r.documents) ? r.documents : []) {
      const hay = `${d.label || ''} ${d.fileName || ''}`.toLowerCase();
      for (const spec of [...KYC_REQUIRED_DOCS, ...KYC_OPTIONAL_DOCS]) {
        if (spec.pattern.test(hay)) docs[spec.key] = true;
      }
    }
    const kyc = kycByAlias.get(String(r.slug || '').toLowerCase()) || kycByAlias.get(String(r.storeId || '').toLowerCase());
    return {
      rank: 0,
      storeId: String(r.storeId || ''),
      slug: String(r.slug || ''),
      name: String(r.name || r.slug || r.storeId || 'Store'),
      url: String(r.url || ''),
      logoUrl: String(r.logoUrl || ''),
      ownerName: String(r.ownerName || kyc?.owner?.fullName || ''),
      phone: String(r.phone || kyc?.owner?.phone || ''),
      email: String(r.email || kyc?.owner?.email || ''),
      locations: Array.isArray(r.locations) ? r.locations : [],
      kycStatus: String(r.kycStatus || 'UNKNOWN'),
      bankStatus: String(r.bankStatus || 'NOT_ADDED'),
      bankName: String(r.bankName || ''),
      bankMasked: String(r.bankMasked || ''),
      readinessScore: Number(kyc?.readinessScore || 0),
      documents: Array.isArray(r.documents) ? r.documents : [],
      documentsCount: Number(r.documentsCount || (Array.isArray(r.documents) ? r.documents.length : 0)),
      docs,
      missingRequired: KYC_REQUIRED_DOCS.filter((s) => !docs[s.key]).map((s) => s.label),
      missingOptional: KYC_OPTIONAL_DOCS.filter((s) => !docs[s.key]).map((s) => s.label),
      accountStatus: String(r.accountStatus || 'ACTIVE'),
    };
  });

  const statusPriority = (s: string) => (s === 'ACTION_REQUIRED' ? 0 : s === 'IN_REVIEW' ? 1 : s === 'VERIFIED' ? 3 : 2);
  rows.sort(
    (x, y) =>
      statusPriority(x.kycStatus) - statusPriority(y.kycStatus) ||
      y.missingRequired.length - x.missingRequired.length ||
      x.name.localeCompare(y.name)
  );
  rows.forEach((r, i) => { r.rank = i + 1; });

  return {
    generatedAt: new Date().toISOString(),
    stats: {
      total: rows.length,
      verified: rows.filter((r) => r.kycStatus === 'VERIFIED').length,
      inReview: rows.filter((r) => r.kycStatus === 'IN_REVIEW').length,
      actionRequired: rows.filter((r) => r.kycStatus === 'ACTION_REQUIRED').length,
      unknown: rows.filter((r) => r.kycStatus !== 'VERIFIED' && r.kycStatus !== 'IN_REVIEW' && r.kycStatus !== 'ACTION_REQUIRED').length,
      bankVerified: rows.filter((r) => r.bankStatus === 'VERIFIED').length,
      bankPending: rows.filter((r) => r.bankStatus === 'PENDING').length,
      bankNotAdded: rows.filter((r) => r.bankStatus === 'NOT_ADDED').length,
      completeDocs: rows.filter((r) => r.missingRequired.length === 0).length,
      missingAadhaar: rows.filter((r) => !r.docs.aadhaar).length,
      missingPan: rows.filter((r) => !r.docs.pan).length,
      missingCheque: rows.filter((r) => !r.docs.cheque).length,
    },
    rows,
  };
}

let kycRegistryCache: { at: number; data: ReturnType<typeof buildKycRegistry> } | null = null;

export async function getKycRegistry() {
  if (kycRegistryCache && Date.now() - kycRegistryCache.at < 35000) return kycRegistryCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [overview, kycs] = await Promise.all([
    safe(() => getAdminStoresOverview(), { rows: [] } as any),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
  ]);
  const data = buildKycRegistry({ overviewRows: overview.rows || [], kycs });
  kycRegistryCache = { at: Date.now(), data };
  return data;
}

export interface BankingRegistryRow extends KycRegistryRow {
  upi: { status: 'CONNECTED' | 'OFF' | 'NONE'; detail: string };
}

export function buildBankingRegistry(input: {
  overviewRows: any[];
  kycs: StoreKycRecord[];
  paymentStates: any[];
}) {
  const base = buildKycRegistry({ overviewRows: input.overviewRows, kycs: input.kycs });
  const payByAlias = new Map<string, any>();
  for (const st of input.paymentStates || []) {
    for (const a of getTenantStoreAliases(String(st.storeId || ''))) payByAlias.set(a.toLowerCase(), st);
  }
  const rows: BankingRegistryRow[] = base.rows.map((r) => {
    const pay =
      payByAlias.get(String(r.slug || '').toLowerCase()) || payByAlias.get(String(r.storeId || '').toLowerCase());
    const gateways: any[] = Array.isArray(pay?.gateways) ? pay.gateways : [];
    const upiGw = gateways.find(
      (g) => String(g.shortCode || '').toUpperCase() === 'UPI' || /upi/i.test(String(g.name || ''))
    );
    const upi: BankingRegistryRow['upi'] = !pay
      ? { status: 'NONE', detail: 'Not configured' }
      : !upiGw
        ? { status: 'NONE', detail: 'No UPI gateway' }
        : upiGw.enabled && String(upiGw.mode || '').toUpperCase() === 'LIVE'
          ? { status: 'CONNECTED', detail: 'UPI LIVE' }
          : { status: 'OFF', detail: 'UPI disabled' };
    return { ...r, upi };
  });
  const bankPriority = (s: string) => (s === 'NOT_ADDED' ? 0 : s === 'PENDING' ? 1 : s === 'VERIFIED' ? 3 : 2);
  rows.sort(
    (x, y) =>
      bankPriority(x.bankStatus) - bankPriority(y.bankStatus) ||
      y.missingRequired.length - x.missingRequired.length ||
      x.name.localeCompare(y.name)
  );
  rows.forEach((r, i) => { r.rank = i + 1; });
  return {
    generatedAt: base.generatedAt,
    stats: {
      ...base.stats,
      upiConnected: rows.filter((r) => r.upi.status === 'CONNECTED').length,
      upiOff: rows.filter((r) => r.upi.status === 'OFF').length,
      upiNone: rows.filter((r) => r.upi.status === 'NONE').length,
    },
    rows,
  };
}

let bankingRegistryCache: { at: number; data: ReturnType<typeof buildBankingRegistry> } | null = null;

export async function getBankingRegistry() {
  if (bankingRegistryCache && Date.now() - bankingRegistryCache.at < 35000) return bankingRegistryCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [overview, kycs] = await Promise.all([
    safe(() => getAdminStoresOverview(), { rows: [] } as any),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
  ]);
  let paymentStates: any[] = [];
  try {
    const { listAllPaymentGatewayStates } = await import('./payment-gateways-service');
    paymentStates = listAllPaymentGatewayStates() as any[];
  } catch {}
  const data = buildBankingRegistry({ overviewRows: overview.rows || [], kycs, paymentStates });
  bankingRegistryCache = { at: Date.now(), data };
  return data;
}

export interface ComplaintsStoreRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  seller: { ownerName: string; phone: string; email: string; location: string };
  user: { name: string; email: string; phone: string };
  complaintType: string;
  channel: string;
  ticketNumber: string;
  orderNumber: string;
  topic: string;
  latestStatus: string;
  resolvedStatusLabel: string;
  totalTickets: number;
  pendingTickets: number;
  resolvedTickets: number;
  urgentTickets: number;
  latestAt: string;
  oldestPendingAt: string | null;
}

const COMPLAINT_CATEGORY_LABELS: Record<string, string> = {
  ORDER_ISSUE: 'Order Issue',
  RETURN_REFUND: 'Return / Refund',
  PAYMENT_PAYOUT: 'Payment / Payout',
  PRODUCT_QUERY: 'Product Query',
  TECHNICAL: 'Technical',
};

const COMPLAINT_CHANNEL_LABELS: Record<string, string> = {
  LIVE_CHAT: 'Live Chat',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'Email',
  PLATFORM_SUPPORT: 'Platform Support',
};

export function buildComplaintsRegistry(input: {
  tickets: any[];
  rankings: any[];
  kycs: StoreKycRecord[];
}) {
  const { tickets, rankings, kycs } = input;
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);
  const rankByAlias = new Map<string, any>();
  for (const r of rankings) {
    for (const keyVal of [r.slug, r.id]) {
      if (!keyVal) continue;
      for (const a of getTenantStoreAliases(keyVal)) rankByAlias.set(a.toLowerCase(), r);
    }
  }

  const byKey = new Map<string, any[]>();
  const keyFor = (rawId: string) => {
    const canonical = normalizeTenantStoreId(rawId, rawId);
    const ranking = rankByAlias.get(canonical.toLowerCase()) || rankByAlias.get(String(rawId).toLowerCase());
    return String(ranking?.slug || ranking?.id || canonical).toLowerCase();
  };
  for (const t of tickets || []) {
    const key = keyFor(String(t.storeId || 'unknown'));
    const list = byKey.get(key) || [];
    list.push(t);
    byKey.set(key, list);
  }

  const isPending = (t: any) => ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER'].includes(String(t.status || ''));
  const isResolved = (t: any) => ['RESOLVED', 'CLOSED'].includes(String(t.status || ''));

  const rows: ComplaintsStoreRow[] = [...byKey.entries()].map(([key, list]) => {
    const ranking = rankByAlias.get(key);
    const kyc = kycByAlias.get(key);
    const sorted = [...list].sort((a: any, b: any) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
    const latest: any = sorted[0] || {};
    const pending = list.filter(isPending);
    const addr: any = ranking?.address;
    const kycLoc = (kyc?.locations || []).find((l) => l.city || l.state);
    const oldestPending = pending
      .map((t: any) => String(t.createdAt || ''))
      .filter(Boolean)
      .sort()[0];
    return {
      rank: 0,
      storeId: String(ranking?.id || kyc?.storeId || latest.storeId || ''),
      slug: String(ranking?.slug || kyc?.storeId || latest.storeId || ''),
      name: String(ranking?.name || kyc?.storeName || latest.storeId || 'Store'),
      url: String(ranking?.storefrontUrl || (ranking?.slug ? `/store/${ranking.slug}` : latest.storeId ? `/store/${latest.storeId}` : '')),
      logoUrl: String(ranking?.logoUrl || ''),
      seller: {
        ownerName: String(ranking?.owner?.name || kyc?.owner?.fullName || ''),
        phone: String(ranking?.owner?.phone || kyc?.owner?.phone || ''),
        email: String(ranking?.owner?.email || kyc?.owner?.email || ''),
        location:
          typeof addr === 'string' && addr.trim()
            ? addr.trim()
            : addr && typeof addr === 'object'
              ? [addr.city, addr.state].filter(Boolean).join(', ')
              : kycLoc
                ? [kycLoc.city, kycLoc.state].filter(Boolean).join(', ')
                : '',
      },
      user: {
        name: String(latest.customerName || '—'),
        email: String(latest.customerEmail || ''),
        phone: String(latest.customerPhone || ''),
      },
      complaintType: COMPLAINT_CATEGORY_LABELS[String(latest.category || '')] || String(latest.category || 'Support'),
      channel: COMPLAINT_CHANNEL_LABELS[String(latest.channel || '')] || String(latest.channel || ''),
      ticketNumber: String(latest.ticketNumber || '—'),
      orderNumber: String(latest.orderNumber || ''),
      topic: String(latest.subject || '—'),
      latestStatus: String(latest.status || ''),
      resolvedStatusLabel: `${list.filter(isResolved).length}/${list.length} resolved`,
      totalTickets: list.length,
      pendingTickets: pending.length,
      resolvedTickets: list.filter(isResolved).length,
      urgentTickets: list.filter((t: any) => String(t.priority || '').toUpperCase() === 'URGENT').length,
      latestAt: String(latest.updatedAt || latest.createdAt || ''),
      oldestPendingAt: oldestPending || null,
    };
  });
  rows.sort(
    (x, y) => y.pendingTickets - x.pendingTickets || y.urgentTickets - x.urgentTickets || String(y.latestAt).localeCompare(String(x.latestAt))
  );
  rows.forEach((r, i) => { r.rank = i + 1; });

  const byStatus: Record<string, number> = {};
  for (const t of tickets || []) byStatus[String(t.status || 'UNKNOWN')] = (byStatus[String(t.status || 'UNKNOWN')] || 0) + 1;

  return {
    generatedAt: new Date().toISOString(),
    stats: {
      stores: rows.length,
      totalTickets: (tickets || []).length,
      pendingTickets: rows.reduce((s, r) => s + r.pendingTickets, 0),
      resolvedTickets: rows.reduce((s, r) => s + r.resolvedTickets, 0),
      urgentTickets: rows.reduce((s, r) => s + r.urgentTickets, 0),
      storesWithPending: rows.filter((r) => r.pendingTickets > 0).length,
      byStatus,
    },
    rows,
  };
}

let complaintsCache: { at: number; data: ReturnType<typeof buildComplaintsRegistry> } | null = null;

export async function getComplaintsRegistry() {
  if (complaintsCache && Date.now() - complaintsCache.at < 35000) return complaintsCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [tickets, kycs, mergedStores] = await Promise.all([
    safe(() => loadMergedSupportTickets(), [] as any[]),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
  ]);
  const rankings: any[] = mergedStores.rankings;
  const data = buildComplaintsRegistry({ tickets, rankings, kycs });
  complaintsCache = { at: Date.now(), data };
  return data;
}

export interface PremiumMembershipRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  location: string;
  phone: string;
  email: string;
  user: string;
  membershipType: string;
  membershipLabel: string;
  membershipStart: string | null;
  membershipExpiry: string | null;
  daysRemaining: number | null;
  timesTaken: number;
  autoRenew: boolean;
  isPremium: boolean;
  payment: { status: 'OK' | 'PENDING' | 'FAIL' | 'NONE'; detail: string };
  accountStatus: string;
  kycStatus: string;
}

export function buildPremiumMembership(input: {
  registeredRows: any[];
  kycs: StoreKycRecord[];
}) {
  const { registeredRows, kycs } = input;
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);

  const rows: PremiumMembershipRow[] = registeredRows.map((r: any) => {
    const kyc = kycByAlias.get(String(r.slug || '').toLowerCase()) || kycByAlias.get(String(r.storeId || '').toLowerCase());
    const planType = String(r.membershipType || kyc?.membership?.planType || '');
    const isPremium = (MEMBERSHIP_PLAN_RULES[planType as keyof typeof MEMBERSHIP_PLAN_RULES]?.priceInr || 0) > 0;
    const daysRemaining: number | null = r.daysRemaining ?? null;
    // No membership-payment ledger exists in storage; payment status is
    // derived from the membership lifecycle (documented in the UI).
    let payment: PremiumMembershipRow['payment'];
    if (!r.membershipStart && daysRemaining === null) {
      payment = { status: 'NONE', detail: 'Not subscribed' };
    } else if (daysRemaining !== null && daysRemaining < 0) {
      payment = { status: 'FAIL', detail: isPremium ? 'Expired — renewal unpaid' : 'Expired — renew to continue' };
    } else if (daysRemaining !== null && daysRemaining <= 30) {
      payment = { status: 'PENDING', detail: isPremium ? `Renewal payment due (${daysRemaining}d)` : `Renewal due (${daysRemaining}d)` };
    } else {
      payment = { status: 'OK', detail: isPremium ? 'Active · paid plan' : 'Active · free plan' };
    }
    return {
      rank: 0,
      storeId: String(r.storeId || ''),
      slug: String(r.slug || ''),
      name: String(r.name || r.slug || r.storeId || 'Store'),
      url: String(r.url || ''),
      logoUrl: String(r.logoUrl || ''),
      location: (Array.isArray(r.locations) ? r.locations : []).join('; '),
      phone: String(r.phone || kyc?.owner?.phone || ''),
      email: String(r.email || kyc?.owner?.email || ''),
      user: String(r.ownerName || kyc?.owner?.fullName || ''),
      membershipType: planType,
      membershipLabel: String(r.membershipLabel || ''),
      membershipStart: r.membershipStart || null,
      membershipExpiry: r.membershipExpiry || null,
      daysRemaining,
      timesTaken: Number(r.membershipTimesTaken || 0),
      autoRenew: Boolean(kyc?.membership?.autoRenew),
      isPremium,
      payment,
      accountStatus: String(r.accountStatus || 'ACTIVE'),
      kycStatus: String(r.kycStatus || 'UNKNOWN'),
    };
  });

  const payRank = (s: string) => (s === 'FAIL' ? 0 : s === 'PENDING' ? 1 : s === 'NONE' ? 2 : 3);
  rows.sort(
    (x, y) =>
      payRank(x.payment.status) - payRank(y.payment.status) ||
      (x.daysRemaining ?? 999999) - (y.daysRemaining ?? 999999) ||
      x.name.localeCompare(y.name)
  );
  rows.forEach((r, i) => { r.rank = i + 1; });

  const byPlan: Record<string, number> = {};
  for (const r of rows) {
    const label = r.membershipLabel || r.membershipType || 'No Plan';
    byPlan[label] = (byPlan[label] || 0) + 1;
  }

  return {
    generatedAt: new Date().toISOString(),
    stats: {
      stores: rows.length,
      subscribed: rows.filter((r) => r.payment.status !== 'NONE').length,
      ok: rows.filter((r) => r.payment.status === 'OK').length,
      pending: rows.filter((r) => r.payment.status === 'PENDING').length,
      fail: rows.filter((r) => r.payment.status === 'FAIL').length,
      none: rows.filter((r) => r.payment.status === 'NONE').length,
      premiumActive: rows.filter((r) => r.isPremium && r.payment.status === 'OK').length,
      autoRenewOn: rows.filter((r) => r.autoRenew).length,
      byPlan,
    },
    rows,
  };
}

let premiumCache: { at: number; data: ReturnType<typeof buildPremiumMembership> } | null = null;

export async function getPremiumMembership(forceRefresh = false) {
  const mutatedAt = getKycLastMutatedAt();
  if (!forceRefresh && premiumCache && Date.now() - premiumCache.at < 35000 && premiumCache.at >= mutatedAt) return premiumCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [registered, kycs] = await Promise.all([
    safe(() => getRegisteredStores(new Date(0), new Date(), forceRefresh), { rows: [] } as any),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
  ]);
  const data = buildPremiumMembership({ registeredRows: registered.rows || [], kycs });
  premiumCache = { at: Date.now(), data };
  return data;
}

export interface LiveChatStoreRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  seller: { ownerName: string; phone: string; email: string; location: string };
  user: { name: string; email: string; phone: string };
  liveSessions: number;
  servedBySeller: number;
  deniedChats: number;
  aiSessions: number;
  aiMessages: number;
  sellerMessages: number;
  pendingLive: number;
  totalTickets: number;
  latestTicket: string;
  latestTopic: string;
  latestStatus: string;
  latestAt: string;
}

const LIVE_PENDING_STATUSES = ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER'];

export function buildLiveChatRegistry(input: {
  tickets: any[];
  rankings: any[];
  kycs: StoreKycRecord[];
}) {
  const { tickets, rankings, kycs } = input;
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);
  const rankByAlias = new Map<string, any>();
  for (const r of rankings) {
    for (const keyVal of [r.slug, r.id]) {
      if (!keyVal) continue;
      for (const a of getTenantStoreAliases(keyVal)) rankByAlias.set(a.toLowerCase(), r);
    }
  }

  const byKey = new Map<string, any[]>();
  const keyFor = (rawId: string) => {
    const canonical = normalizeTenantStoreId(rawId, rawId);
    const ranking = rankByAlias.get(canonical.toLowerCase()) || rankByAlias.get(String(rawId).toLowerCase());
    return String(ranking?.slug || ranking?.id || canonical).toLowerCase();
  };
  for (const t of tickets || []) {
    const key = keyFor(String(t.storeId || 'unknown'));
    const list = byKey.get(key) || [];
    list.push(t);
    byKey.set(key, list);
  }

  const rows: LiveChatStoreRow[] = [];
  for (const [key, list] of byKey.entries()) {
    const live = list.filter((t: any) => String(t.channel || '').toUpperCase() === 'LIVE_CHAT');
    const aiTickets = list.filter((t: any) => (Array.isArray(t.messages) ? t.messages : []).some((m: any) => m.sender === 'AI_BOT'));
    if (live.length === 0 && aiTickets.length === 0) continue;
    const ranking = rankByAlias.get(key);
    const kyc = kycByAlias.get(key);
    const sellerServed = (t: any) => (Array.isArray(t.messages) ? t.messages : []).some((m: any) => m.sender === 'SELLER');
    const servedBySeller = live.filter(sellerServed).length;
    const sortedLive = [...live].sort((a: any, b: any) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
    const latest: any = sortedLive[0] || aiTickets[0] || {};
    const addr: any = ranking?.address;
    const kycLoc = (kyc?.locations || []).find((l) => l.city || l.state);
    rows.push({
      rank: 0,
      storeId: String(ranking?.id || kyc?.storeId || latest.storeId || ''),
      slug: String(ranking?.slug || kyc?.storeId || latest.storeId || ''),
      name: String(ranking?.name || kyc?.storeName || latest.storeId || 'Store'),
      url: String(ranking?.storefrontUrl || (ranking?.slug ? `/store/${ranking.slug}` : latest.storeId ? `/store/${latest.storeId}` : '')),
      logoUrl: String(ranking?.logoUrl || ''),
      seller: {
        ownerName: String(ranking?.owner?.name || kyc?.owner?.fullName || ''),
        phone: String(ranking?.owner?.phone || kyc?.owner?.phone || ''),
        email: String(ranking?.owner?.email || kyc?.owner?.email || ''),
        location:
          typeof addr === 'string' && addr.trim()
            ? addr.trim()
            : addr && typeof addr === 'object'
              ? [addr.city, addr.state].filter(Boolean).join(', ')
              : kycLoc
                ? [kycLoc.city, kycLoc.state].filter(Boolean).join(', ')
                : '',
      },
      user: {
        name: String(latest.customerName || '—'),
        email: String(latest.customerEmail || ''),
        phone: String(latest.customerPhone || ''),
      },
      liveSessions: live.length,
      servedBySeller,
      deniedChats: live.length - servedBySeller,
      aiSessions: aiTickets.length,
      aiMessages: list.reduce(
        (s: number, t: any) => s + (Array.isArray(t.messages) ? t.messages : []).filter((m: any) => m.sender === 'AI_BOT').length,
        0
      ),
      sellerMessages: list.reduce(
        (s: number, t: any) => s + (Array.isArray(t.messages) ? t.messages : []).filter((m: any) => m.sender === 'SELLER').length,
        0
      ),
      pendingLive: live.filter((t: any) => LIVE_PENDING_STATUSES.includes(String(t.status || ''))).length,
      totalTickets: list.length,
      latestTicket: String(latest.ticketNumber || '—'),
      latestTopic: String(latest.subject || '—'),
      latestStatus: String(latest.status || ''),
      latestAt: String(latest.updatedAt || latest.createdAt || ''),
    });
  }
  rows.sort((x, y) => y.deniedChats - x.deniedChats || y.liveSessions - x.liveSessions || x.name.localeCompare(y.name));
  rows.forEach((r, i) => { r.rank = i + 1; });

  return {
    generatedAt: new Date().toISOString(),
    stats: {
      stores: rows.length,
      liveSessions: rows.reduce((s, r) => s + r.liveSessions, 0),
      servedBySeller: rows.reduce((s, r) => s + r.servedBySeller, 0),
      deniedChats: rows.reduce((s, r) => s + r.deniedChats, 0),
      aiSessions: rows.reduce((s, r) => s + r.aiSessions, 0),
      aiMessages: rows.reduce((s, r) => s + r.aiMessages, 0),
      pendingLive: rows.reduce((s, r) => s + r.pendingLive, 0),
      storesWithDenied: rows.filter((r) => r.deniedChats > 0).length,
    },
    rows,
  };
}

let liveChatCache: { at: number; data: ReturnType<typeof buildLiveChatRegistry> } | null = null;

export async function getLiveChatRegistry() {
  if (liveChatCache && Date.now() - liveChatCache.at < 35000) return liveChatCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [tickets, kycs, mergedStores] = await Promise.all([
    safe(() => loadMergedSupportTickets(), [] as any[]),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
  ]);
  const rankings: any[] = mergedStores.rankings;
  const data = buildLiveChatRegistry({ tickets, rankings, kycs });
  liveChatCache = { at: Date.now(), data };
  return data;
}

export interface WarrantyStoreRow {
  rank: number;
  storeId: string;
  slug: string;
  name: string;
  url: string;
  logoUrl: string;
  seller: { ownerName: string; phone: string; email: string; location: string };
  user: { name: string; email: string; phone: string; location: string };
  purchaseDate: string;
  productTitle: string;
  serialNumber: string;
  pricePaid: number;
  registrationDate: string;
  warrantyExpiry: string | null;
  expiryDaysRemaining: number | null;
  warrantyStatus: string;
  timesRegistered: number;
  latestUserRegistrations: number;
  serviceRequestsTotal: number;
  serviceResolved: number;
  servicePending: number;
  activeWarranties: number;
  expiringSoon: number;
}

export function buildWarrantyRegistry(input: {
  warranties: any[];
  orders: any[];
  rankings: any[];
  kycs: StoreKycRecord[];
  now?: Date;
}) {
  const now = input.now || new Date();
  const { warranties, orders, rankings, kycs } = input;
  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);
  const rankByAlias = new Map<string, any>();
  for (const r of rankings) {
    for (const keyVal of [r.slug, r.id]) {
      if (!keyVal) continue;
      for (const a of getTenantStoreAliases(keyVal)) rankByAlias.set(a.toLowerCase(), r);
    }
  }
  const orderById = new Map<string, any>();
  for (const o of orders || []) {
    if (o.id) orderById.set(String(o.id), o);
    if (o.orderNumber) orderById.set(String(o.orderNumber), o);
  }

  const byKey = new Map<string, any[]>();
  const keyFor = (rawId: string) => {
    const canonical = normalizeTenantStoreId(rawId, rawId);
    const ranking = rankByAlias.get(canonical.toLowerCase()) || rankByAlias.get(String(rawId).toLowerCase());
    return String(ranking?.slug || ranking?.id || canonical).toLowerCase();
  };
  for (const w of warranties || []) {
    const key = keyFor(String(w.storeId || 'unknown'));
    const list = byKey.get(key) || [];
    list.push(w);
    byKey.set(key, list);
  }

  const rows: WarrantyStoreRow[] = [...byKey.entries()].map(([key, list]) => {
    const ranking = rankByAlias.get(key);
    const kyc = kycByAlias.get(key);
    const withSt = list.map((w: any) => withStatus(w));
    const sorted = [...withSt].sort((a: any, b: any) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const latest: any = sorted[0] || {};
    const order = orderById.get(String(latest.orderId || '')) || orderById.get(String(latest.orderNumber || ''));
    const addr = order?.shippingAddress && typeof order.shippingAddress === 'object' ? order.shippingAddress : null;
    const claims = list.flatMap((w: any) => (Array.isArray(w.claims) ? w.claims : []));
    const expiryMs = latest.expiresAt ? new Date(latest.expiresAt).getTime() : NaN;
    const addr2: any = ranking?.address;
    const kycLoc = (kyc?.locations || []).find((l) => l.city || l.state);
    return {
      rank: 0,
      storeId: String(ranking?.id || kyc?.storeId || latest.storeId || ''),
      slug: String(ranking?.slug || kyc?.storeId || latest.storeId || ''),
      name: String(ranking?.name || kyc?.storeName || latest.storeId || 'Store'),
      url: String(ranking?.storefrontUrl || (ranking?.slug ? `/store/${ranking.slug}` : latest.storeId ? `/store/${latest.storeId}` : '')),
      logoUrl: String(ranking?.logoUrl || ''),
      seller: {
        ownerName: String(ranking?.owner?.name || kyc?.owner?.fullName || ''),
        phone: String(ranking?.owner?.phone || kyc?.owner?.phone || ''),
        email: String(ranking?.owner?.email || kyc?.owner?.email || ''),
        location:
          typeof addr2 === 'string' && addr2.trim()
            ? addr2.trim()
            : addr2 && typeof addr2 === 'object'
              ? [addr2.city, addr2.state].filter(Boolean).join(', ')
              : kycLoc
                ? [kycLoc.city, kycLoc.state].filter(Boolean).join(', ')
                : '',
      },
      user: {
        name: String(latest.customerName || '—'),
        email: String(latest.customerEmail || ''),
        phone: String(order?.phone || addr?.phone || ''),
        location: [addr?.city, addr?.state].filter(Boolean).join(', '),
      },
      purchaseDate: String(latest.purchasedAt || ''),
      productTitle: String(latest.productTitle || '—'),
      serialNumber: String(latest.serialNumber || ''),
      pricePaid: Number(latest.pricePaid || 0),
      registrationDate: String(latest.createdAt || ''),
      warrantyExpiry: latest.expiresAt || null,
      expiryDaysRemaining: latest.expiresAt && Number.isFinite(expiryMs) ? Math.ceil((expiryMs - now.getTime()) / 86400000) : null,
      warrantyStatus: String(latest.displayStatus || ''),
      timesRegistered: list.length,
      latestUserRegistrations: list.filter((w: any) => String(w.customerEmail || '').toLowerCase() === String(latest.customerEmail || '').toLowerCase()).length,
      serviceRequestsTotal: claims.length,
      serviceResolved: claims.filter((c: any) => c.status === 'RESOLVED' || c.status === 'CLOSED').length,
      servicePending: claims.filter((c: any) => c.status === 'REQUESTED').length,
      activeWarranties: withSt.filter((w: any) => w.displayStatus === 'ACTIVE' || w.displayStatus === 'LIFETIME').length,
      expiringSoon: withSt.filter((w: any) => w.displayStatus === 'EXPIRING_SOON').length,
    };
  });
  rows.sort((x, y) => y.servicePending - x.servicePending || y.timesRegistered - x.timesRegistered || x.name.localeCompare(y.name));
  rows.forEach((r, i) => { r.rank = i + 1; });

  const byStatus: Record<string, number> = {};
  for (const w of warranties || []) {
    const s = withStatus(w).displayStatus;
    byStatus[s] = (byStatus[s] || 0) + 1;
  }

  return {
    generatedAt: now.toISOString(),
    stats: {
      stores: rows.length,
      totalWarranties: (warranties || []).length,
      active: byStatus.ACTIVE || 0,
      expiringSoon: byStatus.EXPIRING_SOON || 0,
      expired: byStatus.EXPIRED || 0,
      lifetime: byStatus.LIFETIME || 0,
      claimPending: byStatus.CLAIM_PENDING || 0,
      serviceRequests: rows.reduce((s, r) => s + r.serviceRequestsTotal, 0),
      serviceResolved: rows.reduce((s, r) => s + r.serviceResolved, 0),
      servicePending: rows.reduce((s, r) => s + r.servicePending, 0),
      byStatus,
    },
    rows,
  };
}

let warrantyCache: { at: number; data: ReturnType<typeof buildWarrantyRegistry> } | null = null;

export async function getWarrantyRegistry() {
  if (warrantyCache && Date.now() - warrantyCache.at < 35000) return warrantyCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [warranties, orders, kycs, mergedStores] = await Promise.all([
    safe(() => loadMergedWarranties(), [] as any[]),
    safe(() => listFilteredAdminOrders(), [] as any[]),
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
  ]);
  const rankings: any[] = mergedStores.rankings;
  const data = buildWarrantyRegistry({ warranties, orders, rankings, kycs });
  warrantyCache = { at: Date.now(), data };
  return data;
}

export interface UsersRegistryRow {
  rank: number;
  userId: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  storeId: string;
  createdAt: string;
  retentionDays: number;
  itemsPurchased: number;
  cancelledItems: number;
  cancelledOrders: number;
  undeliveredItems: number;
  undeliveredOrders: number;
  totalOrders: number;
  deliveredOrders: number;
  totalSpentPaise: number;
  purchaseScore: number;
  abandonedCarts: number;
  abandonedValuePaise: number;
  wishlistCount: number;
  paymentModes: string;
  storesVisited: number;
  storesVisitedNames: string;
  recentOrder: { number: string; at: string; amountPaise: number; statusLabel: string } | null;
  recentProduct: { title: string; storeName: string } | null;
  blocked: boolean;
  blockedAt: string | null;
}

export function buildUsersRegistry(input: {
  buyers: any[];
  orders: any[];
  wishlistItems: any[];
  storeNames: Map<string, string>;
  blockedByKey: Map<string, { blocked: boolean; updatedAt: string }>;
  now?: Date;
}) {
  const now = input.now || new Date();
  const { buyers, orders, wishlistItems, storeNames, blockedByKey } = input;
  const nameOfStore = (rawId: string) => {
    if (!rawId) return '';
    for (const a of getTenantStoreAliases(rawId)) {
      const n = storeNames.get(a.toLowerCase());
      if (n) return n;
    }
    return String(rawId);
  };

  const ordersByEmail = new Map<string, any[]>();
  for (const o of orders || []) {
    const key = String(o.email || o.customerEmail || '').trim().toLowerCase();
    if (!key) continue;
    const list = ordersByEmail.get(key) || [];
    list.push(o);
    ordersByEmail.set(key, list);
  }
  const wishByEmail = new Map<string, number>();
  for (const w of wishlistItems || []) {
    const key = String(w.userEmail || w.email || '').trim().toLowerCase();
    if (key) wishByEmail.set(key, (wishByEmail.get(key) || 0) + 1);
  }

  const buyerKey = (email: string) => String(email || '').trim().toLowerCase();
  const seen = new Set<string>();
  const rows: UsersRegistryRow[] = [];
  const buyersList: any[] = [...(buyers || [])];
  // Include any buyer email that placed orders even if missing from buyer_accounts/buyers.json
  for (const [ordEmail, ordList] of ordersByEmail.entries()) {
    if (buyersList.some((x) => String(x?.email || '').trim().toLowerCase() === ordEmail)) continue;
    const latest = [...ordList].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0];
    if (!latest) continue;
    buyersList.push({
      id: `ord_buyer_${ordEmail.replace(/[^a-z0-9]/g, '_').slice(0, 24)}`,
      email: ordEmail,
      name: latest.customerName || ordEmail.split('@')[0] || 'Buyer',
      phone: latest.phone || latest.shippingAddress?.phone || '',
      storeId: latest.storeId || 'artisancrafts',
      createdAt: latest.createdAt || now.toISOString(),
    });
  }

  for (const b of buyersList) {
    const email = String(b.email || '').trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    const myOrders = ordersByEmail.get(email) || [];
    const isCancelled = (o: any) => String(o.status || '').toLowerCase() === 'cancelled' || String(o.fulfillmentStatus || '').toLowerCase() === 'cancelled';
    const isDelivered = (o: any) => String(o.fulfillmentStatus || '').toLowerCase() === 'delivered' || String(o.status || '').toLowerCase() === 'delivered';
    const itemsOf = (o: any) => (Array.isArray(o.items) ? o.items : []).reduce((s: number, it: any) => s + Math.max(1, Number(it.quantity || 1)), 0);
    const cancelledOrdersList = myOrders.filter(isCancelled);
    const deliveredList = myOrders.filter(isDelivered);
    const undeliveredList = myOrders.filter((o: any) => !isCancelled(o) && !isDelivered(o));
    const itemsPurchased = myOrders.filter((o: any) => !isCancelled(o)).reduce((s: number, o: any) => s + itemsOf(o), 0);
    const cancelledItems = cancelledOrdersList.reduce((s: number, o: any) => s + itemsOf(o), 0);
    const undeliveredItems = undeliveredList.reduce((s: number, o: any) => s + itemsOf(o), 0);
    const totalSpentPaise = myOrders.filter((o: any) => !isCancelled(o)).reduce((s: number, o: any) => s + normalizeOrderTotalPaise(o), 0);
    const abandonedList = myOrders.filter(
      (o: any) => String(o.status || '').toLowerCase() === 'pending' && String(o.paymentStatus || '').toLowerCase() === 'pending'
    );
    const paymentModes = [...new Set(myOrders.map((o: any) => String(o.paymentMethod || o.paymentMode || '').trim()).filter(Boolean))].join(', ');
    const visitedIds = [...new Set(myOrders.map((o: any) => String(o.storeId || '')).filter(Boolean))];
    const sortedOrders = [...myOrders].sort((a: any, b: any) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const recent: any = sortedOrders[0];
    const recentItem = recent && Array.isArray(recent.items) ? recent.items[recent.items.length - 1] : null;
    const createdMs = new Date(b.createdAt || '').getTime();
    const retentionDays = Number.isFinite(createdMs) ? Math.max(0, Math.floor((now.getTime() - createdMs) / 86400000)) : 0;
    const lastOrderMs = recent ? new Date(recent.createdAt || '').getTime() : NaN;
    const recencyPts = Number.isFinite(lastOrderMs)
      ? now.getTime() - lastOrderMs <= 7 * 86400000
        ? 10
        : now.getTime() - lastOrderMs <= 30 * 86400000
          ? 6
          : now.getTime() - lastOrderMs <= 90 * 86400000
            ? 3
            : 0
      : 0;
    const purchaseScore = Math.min(
      100,
      Math.round(
        Math.min(40, myOrders.length * 8) +
          (myOrders.length > 0 ? (deliveredList.length / myOrders.length) * 30 : 0) +
          Math.min(20, Math.log10(totalSpentPaise / 100 + 1) * 4) +
          recencyPts
      )
    );
    const blockHit =
      blockedByKey.get(String(b.id || '').toLowerCase()) || blockedByKey.get(email) || blockedByKey.get(slugifyUserKey(email));
    const addrOrder = myOrders
      .filter((o: any) => o.shippingAddress && typeof o.shippingAddress === 'object')
      .sort((a: any, b: any) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0];
    const addr = addrOrder?.shippingAddress && typeof addrOrder.shippingAddress === 'object' ? addrOrder.shippingAddress : null;
    rows.push({
      rank: 0,
      userId: String(b.id || ''),
      name: String(b.name || '—'),
      email,
      phone: String(b.phone || recent?.phone || addr?.phone || ''),
      location: [addr?.city, addr?.state].filter(Boolean).join(', '),
      storeId: String(b.storeId || ''),
      createdAt: String(b.createdAt || ''),
      retentionDays,
      itemsPurchased,
      cancelledItems,
      cancelledOrders: cancelledOrdersList.length,
      undeliveredItems,
      undeliveredOrders: undeliveredList.length,
      totalOrders: myOrders.length,
      deliveredOrders: deliveredList.length,
      totalSpentPaise,
      purchaseScore,
      abandonedCarts: abandonedList.length,
      abandonedValuePaise: abandonedList.reduce((s: number, o: any) => s + normalizeOrderTotalPaise(o), 0),
      wishlistCount: wishByEmail.get(email) || 0,
      paymentModes,
      storesVisited: visitedIds.length,
      storesVisitedNames: visitedIds.slice(0, 3).map(nameOfStore).join(', '),
      recentOrder: recent
        ? {
            number: String(recent.orderNumber || recent.id || 'Order'),
            at: String(recent.createdAt || ''),
            amountPaise: normalizeOrderTotalPaise(recent),
            statusLabel: isDelivered(recent) ? 'Delivered' : isCancelled(recent) ? 'Cancelled' : (() => { const s = String(recent.fulfillmentStatus || recent.status || 'Processing'); return s.charAt(0).toUpperCase() + s.slice(1); })(),
          }
        : null,
      recentProduct: recentItem
        ? { title: String(recentItem.product?.title || recentItem.title || recentItem.name || 'Product'), storeName: nameOfStore(String(recent.storeId || '')) }
        : null,
      blocked: Boolean(blockHit?.blocked),
      blockedAt: blockHit?.blocked ? blockHit.updatedAt || null : null,
    });
  }
  rows.sort((x, y) => y.purchaseScore - x.purchaseScore || y.totalSpentPaise - x.totalSpentPaise || x.name.localeCompare(y.name));
  rows.forEach((r, i) => { r.rank = i + 1; });

  const scoreBands = { b0_24: 0, b25_49: 0, b50_74: 0, b75_89: 0, b90_100: 0 };
  for (const r of rows) {
    if (r.purchaseScore >= 90) scoreBands.b90_100 += 1;
    else if (r.purchaseScore >= 75) scoreBands.b75_89 += 1;
    else if (r.purchaseScore >= 50) scoreBands.b50_74 += 1;
    else if (r.purchaseScore >= 25) scoreBands.b25_49 += 1;
    else scoreBands.b0_24 += 1;
  }

  return {
    generatedAt: now.toISOString(),
    stats: {
      users: rows.length,
      activeBuyers: rows.filter((r) => r.totalOrders > 0).length,
      blocked: rows.filter((r) => r.blocked).length,
      withAbandoned: rows.filter((r) => r.abandonedCarts > 0).length,
      new30d: rows.filter((r) => { const t = new Date(r.createdAt).getTime(); return Number.isFinite(t) && now.getTime() - t <= 30 * 86400000 && now.getTime() - t >= 0; }).length,
      totalOrders: rows.reduce((s, r) => s + r.totalOrders, 0),
      totalSpentPaise: rows.reduce((s, r) => s + r.totalSpentPaise, 0),
      avgScore: rows.length ? Math.round(rows.reduce((s, r) => s + r.purchaseScore, 0) / rows.length) : 0,
      scoreBands,
    },
    rows,
  };
}

function slugifyUserKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-');
}

let usersCache: { at: number; data: ReturnType<typeof buildUsersRegistry> } | null = null;

export function invalidateUsersRegistryCache() {
  usersCache = null;
}

export async function getUsersRegistry() {
  if (usersCache && Date.now() - usersCache.at < 35000) return usersCache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [orders, wishlistItems, buyers, mergedStores] = await Promise.all([
    safe(() => listFilteredAdminOrders(), [] as any[]),
    safe(async () => (await prisma.wishlistItem.findMany()) as any[], [] as any[]),
    safe(() => loadMergedBuyers(), [] as any[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
  ]);
  const storeNames = new Map<string, string>(mergedStores.storeNames);
  const blockedByKey = new Map<string, { blocked: boolean; updatedAt: string }>();
  try {
    const { getUserBlockOverridesBatch } = await import('./user-block-service');
    const batch = await getUserBlockOverridesBatch(buyers);
    buyers.forEach((b: any) => {
      const idKey = String(b.id || '').toLowerCase();
      const emKey = String(b.email || '').trim().toLowerCase();
      const o = (idKey && batch.get(idKey)) || (emKey && batch.get(emKey)) || null;
      if (o) {
        if (idKey) blockedByKey.set(idKey, o);
        if (emKey) {
          blockedByKey.set(emKey, o);
          blockedByKey.set(slugifyUserKey(emKey), o);
        }
      }
    });
  } catch {}
  const data = buildUsersRegistry({ buyers, orders, wishlistItems, storeNames, blockedByKey });
  usersCache = { at: Date.now(), data };
  return data;
}

export async function getAdminGmvDetails(from: Date, to: Date) {
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [kycs, orders] = await Promise.all([
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => listFilteredAdminOrders(), [] as any[]),
  ]);
  let rankings: any[] = [];
  try {
    const { getStoreRankings } = await import('./store-ranking-service');
    rankings = (await getStoreRankings()).rankings || [];
  } catch {}
  return buildGmvDetails({ rankings, kycs, orders, from, to });
}

export async function getAdminOverview() {
  if (!process.env.VITEST && overviewCache) {
    const age = Date.now() - overviewCache.at;
    if (age < 35000) return overviewCache.data;
    if (age < 180000) {
      if (!overviewInFlight) void refreshAdminOverview().catch(() => null);
      return overviewCache.data;
    }
  }
  if (!process.env.VITEST && overviewInFlight) return overviewInFlight;
  try {
    return await refreshAdminOverview();
  } catch (err) {
    if (overviewCache?.data) {
      return { ...overviewCache.data, stale: true };
    }
    throw err;
  }
}

async function refreshAdminOverview() {
  const task = (async () => {
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [kycs, tickets, warranties, orders, mergedStores, cloudLeads] = await Promise.all([
    safe(() => listFilteredAdminKycs(), [] as StoreKycRecord[]),
    safe(() => loadMergedSupportTickets(), [] as SupportConversation[]),
    safe(() => loadMergedWarranties(), [] as WarrantyRecord[]),
    safe(() => listFilteredAdminOrders(), [] as any[]),
    safe(() => loadMergedAdminStores(), { rankings: [], storeNames: new Map<string, string>(), registeredStoreIds: [] }),
    safe(() => fetchSupabaseDomainStates<any>('leads'), [] as any[]),
  ]);
  let registeredStoreIds: string[] = [...mergedStores.registeredStoreIds];
  try {
    const { getStoreRankings } = await import('./store-ranking-service');
    const r = await getStoreRankings();
    registeredStoreIds = Array.from(
      new Set([
        ...registeredStoreIds,
        ...(r.rankings || []).filter((s: any) => !isEphemeralAdminTestRecord(s?.id) && !isEphemeralAdminTestRecord(s?.slug)).flatMap((s: any) => [s.id, s.slug]).filter(Boolean),
      ])
    );
  } catch { /* union with KYC ids still yields a truthful total */ }
  let leads = { total: 0, hot: 0, converted: 0, newCount: 0, pipelineValueInr: 0, byChannel: {} as Record<string, number> };
  const countedLeadStoreAliases = new Set<string>();
  try {
    const { listAllLeadOverviews, getLeadGenerationHub } = await import('./lead-generation-service');
    const rawOverviews = listAllLeadOverviews();
    const overviews = (Array.isArray(rawOverviews) ? rawOverviews : []).filter((s: any) => s && !isEphemeralAdminTestRecord(s?.storeId));
    leads = overviews.reduce((acc: typeof leads, s: any) => ({
      total: acc.total + (s.totalLeads || 0), hot: acc.hot + (s.hotLeadsCount || 0),
      converted: acc.converted + (s.convertedCount || 0), newCount: acc.newCount + (s.newCount || 0),
      pipelineValueInr: acc.pipelineValueInr + (s.pipelineValueInr || 0), byChannel: acc.byChannel,
    }), leads);
    await Promise.all(overviews.map(async (s: any) => {
      for (const a of getTenantStoreAliases(String(s.storeId || ''))) countedLeadStoreAliases.add(a.toLowerCase());
      try {
        const hub: any = await getLeadGenerationHub(s.storeId);
        for (const l of hub?.state?.leads || hub?.leads || []) {
          const ch = String(l.source || l.channel || 'OTHER').toUpperCase();
          leads.byChannel[ch] = (leads.byChannel[ch] || 0) + 1;
        }
      } catch {}
    }));
  } catch {}
  for (const cs of cloudLeads) {
    if (isEphemeralAdminTestRecord(cs?.storeId)) continue;
    const aliases = getTenantStoreAliases(String(cs.storeId || '')).map((a) => a.toLowerCase());
    if (aliases.some((a) => countedLeadStoreAliases.has(a))) continue;
    for (const a of aliases) countedLeadStoreAliases.add(a);
    const leadsList = Array.isArray(cs.leads) ? cs.leads : [];
    const sum = cs.summary || {};
    leads.total += Number(sum.totalLeads ?? leadsList.length ?? 0);
    leads.hot += Number(sum.hotLeadsCount ?? 0);
    leads.converted += Number(sum.convertedCount ?? 0);
    leads.newCount += Number(sum.newCount ?? 0);
    leads.pipelineValueInr += Number(sum.pipelineValueInr ?? 0);
    for (const l of leadsList) {
      const ch = String(l.source || l.channel || 'OTHER').toUpperCase();
      leads.byChannel[ch] = (leads.byChannel[ch] || 0) + 1;
    }
  }
  const data = buildAdminOverview({ kycs, tickets, warranties, orders, registeredStoreIds, leads });
  if (!process.env.VITEST) overviewCache = { at: Date.now(), data };
  return data;
  })();

  if (!process.env.VITEST) overviewInFlight = task;
  try {
    return await task;
  } finally {
    if (overviewInFlight === task) overviewInFlight = null;
  }
}
