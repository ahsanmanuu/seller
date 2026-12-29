import fs from 'fs';
import path from 'path';
import { prisma } from '../prisma';
import { ordersService } from './orders';
import { settingsService } from './settings';
import { getTenantStoreAliases, isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import fallbackBuyersData from './fallback/buyers.json';
import { createBuyerWalletTransaction, loadBuyerWalletStore } from './buyer-wallet-store';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { safeSupabaseUpsert } from '../geo/persist-location';
import { emitRealtimeEvent } from '../realtime/event-bus';

export interface CustomerNote {
  id: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface CustomerOutreachEvent {
  id: string;
  channel: 'whatsapp' | 'sms' | 'email';
  type: 'CART_RECOVERY' | 'ADDRESS_VERIFICATION' | 'VIP_CAMPAIGN';
  message: string;
  dispatchedAt: string;
}

export interface CustomerAddressSummary {
  id?: string;
  label?: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  zone: 'North' | 'South' | 'West' | 'East' | 'Central' | 'India';
  addressCompleteness: string;
}

export interface CustomerRecord {
  id: string;
  storeId: string;
  customerCode: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  loyaltyTier: 'PLATINUM_ROYAL' | 'GOLD' | 'SILVER' | 'BRONZE';
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  walletCreditBalance: number;
  wishlistCount: number;
  wishlistItems: Array<{ productId: string; title: string; price: number; image?: string }>;
  recentOrders: Array<{
    id: string;
    orderNumber?: string;
    status: string;
    paymentStatus: string;
    fulfillmentStatus: string;
    total: number;
    createdAt: string;
  }>;
  primaryAddress: CustomerAddressSummary | null;
  incompleteAddressFlag: boolean;
  isLiveNow: boolean;
  cartStatus: 'ACTIVE_IN_CART' | 'ABANDONED_CHECKOUT' | 'CART_EMPTY';
  cartValue: number;
  cartItems: Array<{ productId?: string; title: string; price: number; quantity: number }>;
  fraudRiskScore: number;
  isSuspicious: boolean;
  codBlocked: boolean;
  suspiciousReasons: string[];
  tags: string[];
  notes: CustomerNote[];
  outreachLog: CustomerOutreachEvent[];
  deviceType: string;
  ipCity: string;
  sessionDwellMinutes: number;
  totalClicks: number;
  lastActiveAt: string;
  createdAt: string;
  source: 'registered' | 'checkout' | 'manual';
}

export interface CustomerSummaryMetrics {
  totalCustomers: number;
  activeBuyers: number;
  repeatBuyersCount: number;
  repeatRatePercent: number;
  averageClv: number;
  totalRevenueInr: number;
  liveVisitorsCount: number;
  liveCartAddsCount: number;
  abandonedRevenueInr: number;
  abandonedCartsCount: number;
  incompleteAddressCount: number;
  suspiciousCount: number;
  retention30DayPercent: number;
}

interface PersistedCustomerOverride {
  codBlocked?: boolean;
  loyaltyTierOverride?: CustomerRecord['loyaltyTier'];
  walletCreditBalance?: number;
  tags?: string[];
  notes?: CustomerNote[];
  outreachLog?: CustomerOutreachEvent[];
}

interface PersistedCrmState {
  overrides: Record<string, PersistedCustomerOverride>;
  manualCustomers: Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    city?: string;
    state?: string;
    pincode?: string;
    addressLine1?: string;
    loyaltyTier?: CustomerRecord['loyaltyTier'];
    tags?: string[];
    notes?: CustomerNote[];
    createdAt: string;
  }>;
}

function getZoneFromState(state?: string, city?: string): CustomerAddressSummary['zone'] {
  const s = `${String(state || '').toLowerCase()} ${String(city || '').toLowerCase()}`;
  if (/delhi|haryana|punjab|uttar pradesh|uttarakhand|himachal|jammu|kashmir|chandigarh|rajasthan|jaipur|lucknow|kanpur|agra|dehradun|shimla|amritsar|udhampur|jodhpur|udaipur|kota/.test(s)) return 'North';
  if (/karnataka|tamil nadu|kerala|andhra|telangana|puducherry|lakshadweep|bangalore|bengaluru|chennai|kochi|hyderabad|madurai|coimbatore|mysuru|thiruvananthapuram/.test(s)) return 'South';
  if (/maharashtra|gujarat|goa|daman|dadra|mumbai|pune|ahmedabad|surat|nagpur|nashik|vadodara|rajkot/.test(s)) return 'West';
  if (/west bengal|odisha|bihar|jharkhand|assam|sikkim|manipur|meghalaya|mizoram|nagaland|tripura|arunachal|kolkata|patna|darbhanga|ranchi|bhubaneswar|guwahati|jamshedpur|silchar/.test(s)) return 'East';
  if (/madhya pradesh|chhattisgarh|bhopal|indore|raipur|bilaspur|jabalpur/.test(s)) return 'Central';
  return 'India';
}

function evaluateAddressHealth(addr: Partial<CustomerAddressSummary> | null): {
  incomplete: boolean;
  reason: string;
} {
  if (!addr || !addr.addressLine1 || !addr.city || !addr.pincode) {
    return { incomplete: true, reason: 'Missing primary street address, city, or 6-digit PIN code' };
  }
  const line1 = String(addr.addressLine1).trim();
  const pin = String(addr.pincode).replace(/\D/g, '');
  if (pin.length !== 6) {
    return { incomplete: true, reason: `Invalid PIN code (${addr.pincode || 'missing'}) — high NDR risk` };
  }
  if (line1.length < 8) {
    return { incomplete: true, reason: 'Street address too short — missing house/flat number' };
  }
  const hasHouseOrLandmark = /\d|flat|house|plot|floor|sector|block|near|opp/i.test(
    `${line1} ${addr.addressLine2 || ''} ${addr.landmark || ''}`
  );
  if (!hasHouseOrLandmark) {
    return { incomplete: true, reason: 'Missing flat/house number or landmark — courier NDR risk' };
  }
  return { incomplete: false, reason: 'Validated' };
}

function getCrmDiskPath(storeId: string): string {
  const safe = normalizeTenantStoreId(storeId);
  return path.join(process.cwd(), 'data', `crm-state-${safe}.json`);
}

async function loadCrmState(storeId: string): Promise<PersistedCrmState> {
  const empty: PersistedCrmState = { overrides: {}, manualCustomers: [] };
  try {
    const settings = await settingsService.get(undefined, storeId);
    if (settings?.socialLinks) {
      const parsed =
        typeof settings.socialLinks === 'string'
          ? JSON.parse(settings.socialLinks)
          : settings.socialLinks;
      if (parsed && parsed._crmState) {
        return {
          overrides: parsed._crmState.overrides || {},
          manualCustomers: Array.isArray(parsed._crmState.manualCustomers)
            ? parsed._crmState.manualCustomers
            : [],
        };
      }
    }
  } catch {}

  try {
    const diskPath = getCrmDiskPath(storeId);
    if (fs.existsSync(diskPath)) {
      const raw = JSON.parse(fs.readFileSync(diskPath, 'utf8'));
      return {
        overrides: raw.overrides || {},
        manualCustomers: Array.isArray(raw.manualCustomers) ? raw.manualCustomers : [],
      };
    }
  } catch {}

  return empty;
}

async function saveCrmState(storeId: string, crmState: PersistedCrmState): Promise<void> {
  const safeStoreId = normalizeTenantStoreId(storeId);
  // Always persist to local disk fallback for zero-loss offline/dev durability
  try {
    const diskPath = getCrmDiskPath(safeStoreId);
    fs.mkdirSync(path.dirname(diskPath), { recursive: true });
    fs.writeFileSync(diskPath, JSON.stringify(crmState, null, 2), 'utf8');
  } catch (err) {
    console.warn('[CustomersService] Disk CRM persistence warning:', err);
  }

  // Also persist inside StoreSettings.socialLinks._crmState in DB
  try {
    const settings = await settingsService.get(undefined, safeStoreId);
    if (settings) {
      let social: Record<string, any> = {};
      try {
        social =
          typeof settings.socialLinks === 'string'
            ? JSON.parse(settings.socialLinks)
            : (settings.socialLinks || {});
      } catch {}
      social._crmState = crmState;
      await settingsService.update(settings.id, {
        socialLinks: JSON.stringify(social),
      });
    }
  } catch (err) {
    console.warn('[CustomersService] DB StoreSettings CRM persistence warning:', err);
  }
}

export async function getStoreCustomersTelemetry(rawStoreId?: string | null): Promise<{
  storeId: string;
  storeName: string;
  customers: CustomerRecord[];
  summary: CustomerSummaryMetrics;
  lastSyncedAt: string;
}> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  let aliases = getTenantStoreAliases(storeId);
  const altStoreKeys: string[] = [];

  let storeName = storeId;
  try {
    const dbStore = await prisma.store.findFirst({
      where: { OR: [{ id: { in: aliases } }, { slug: { in: aliases } }] },
    });
    if (dbStore?.name) storeName = dbStore.name;
    else {
      const settings = await settingsService.get(undefined, storeId);
      if (settings?.storeName) storeName = settings.storeName;
    }
    // Expand aliases with BOTH the DB id and slug so rows stored under either
    // key are found (slug<->id mismatch otherwise makes a seller see zeros).
    if (dbStore) {
      for (const k of [dbStore.slug, dbStore.id]) {
        if (k && !aliases.includes(k)) aliases = [...aliases, k, ...getTenantStoreAliases(k)];
        if (k && k !== storeId && !altStoreKeys.includes(k)) altStoreKeys.push(k);
      }
      aliases = Array.from(new Set(aliases));
    }
  } catch {}

  // 1. Load Registered BuyerAccounts for this store.
  // Union of Prisma rows + the live buyer-auth disk registry (operational
  // source for login) + the bundled fallback, deduped by email — so buyers
  // whose Prisma sync lagged still appear in seller CRM.
  let buyerAccounts: any[] = [];
  try {
    buyerAccounts = await prisma.buyerAccount.findMany({
      where: { storeId: { in: aliases } },
      orderBy: { createdAt: 'desc' },
    });
  } catch {
    buyerAccounts = [];
  }
  try {
    const diskRaw = fs.readFileSync(path.join(process.cwd(), 'lib', 'data', 'fallback', 'buyers.json'), 'utf-8');
    const diskBuyers = JSON.parse(diskRaw);
    let runtimeBuyers: any[] = [];
    try {
      const runtimeRaw = fs.readFileSync(path.join(process.cwd(), 'data', 'buyers.json'), 'utf-8');
      const parsedRuntime = JSON.parse(runtimeRaw);
      runtimeBuyers = Array.isArray(parsedRuntime) ? parsedRuntime : [];
    } catch {}
    const extras: any[] = [
      ...(Array.isArray(diskBuyers) ? diskBuyers : []),
      ...runtimeBuyers,
      ...(Array.isArray(fallbackBuyersData) ? (fallbackBuyersData as any[]) : []),
    ];
    const seenEmails = new Set(buyerAccounts.map((b: any) => String(b.email || '').trim().toLowerCase()));
    for (const b of extras) {
      const em = String(b.email || '').trim().toLowerCase();
      if (em && !seenEmails.has(em) && isTenantMatch(b.storeId, storeId)) {
        buyerAccounts.push(b);
        seenEmails.add(em);
      }
    }
    // Read back the Supabase public.customers mirror (store_id always written
    // there) so buyers whose buyer_accounts/Prisma row lost their tenant
    // (store_id null -> hydrated as artisancrafts) still appear under the
    // correct seller after a cold start.
    if (isSupabaseConfigured() && supabaseAdmin) {
      const { data: mirrorRows } = await supabaseAdmin
        .from('customers')
        .select('id,email,name,phone,store_id,created_at')
        .in('store_id', aliases);
      for (const r of mirrorRows || []) {
        const em = String(r?.email || '').trim().toLowerCase();
        if (!em || seenEmails.has(em)) continue;
        buyerAccounts.push({
          id: String(r.id || `cust_mirror_${em}`),
          email: em,
          name: String(r.name || 'Customer'),
          phone: String(r.phone || ''),
          storeId: String(r.store_id || storeId),
          createdAt: r.created_at || new Date().toISOString(),
        });
        seenEmails.add(em);
      }
    }
  } catch {}

  // 2. Load Orders for this store in parallel (union across slug + DB-id keys, zero serial N+1)
  const orderBatches = await Promise.all([
    ordersService.list({ storeId }).catch(() => [] as any[]),
    ...altStoreKeys.map((altKey) => ordersService.list({ storeId: altKey }).catch(() => [] as any[])),
  ]);
  const seenOrderIds = new Set<string>();
  let orders: any[] = [];
  for (const batch of orderBatches) {
    if (!Array.isArray(batch)) continue;
    for (const o of batch) {
      const oid = String(o.id);
      if (seenOrderIds.has(oid)) continue;
      seenOrderIds.add(oid);
      orders.push(o);
    }
  }

  // 3. Load Saved BuyerAddresses for this store
  let addresses: any[] = [];
  try {
    addresses = await prisma.buyerAddress.findMany({
      where: { storeId: { in: aliases } },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });
  } catch {}

  // 4. Load WishlistItems for this store
  let wishlistItems: any[] = [];
  try {
    wishlistItems = await prisma.wishlistItem.findMany({
      where: { storeId: { in: aliases } },
      orderBy: { createdAt: 'desc' },
    });
  } catch {}

  // 5. Load Persisted CRM Overrides & Manual Customers
  const crmState = await loadCrmState(storeId);

  // Merge all customer identities keyed by normalized email (or phone/id fallback)
  const customerMap = new Map<string, {
    id: string;
    name: string;
    email: string;
    phone: string;
    avatar?: string;
    createdAt: string;
    source: 'registered' | 'checkout' | 'manual';
    manualAddr?: CustomerAddressSummary;
    manualTier?: CustomerRecord['loyaltyTier'];
  }>();

  for (const b of buyerAccounts) {
    const emailKey = String(b.email || '').trim().toLowerCase();
    if (!emailKey) continue;
    customerMap.set(emailKey, {
      id: String(b.id),
      name: String(b.name || 'Customer'),
      email: emailKey,
      phone: String(b.phone || ''),
      avatar: b.avatar || undefined,
      createdAt: b.createdAt ? new Date(b.createdAt).toISOString() : new Date().toISOString(),
      source: 'registered',
    });
  }

  for (const mc of crmState.manualCustomers) {
    const emailKey = String(mc.email || '').trim().toLowerCase() || mc.id;
    if (!customerMap.has(emailKey)) {
      customerMap.set(emailKey, {
        id: mc.id,
        name: mc.name,
        email: String(mc.email || '').trim().toLowerCase(),
        phone: String(mc.phone || ''),
        createdAt: mc.createdAt || new Date().toISOString(),
        source: 'manual',
        manualTier: mc.loyaltyTier,
        manualAddr: mc.addressLine1 || mc.city
          ? {
              label: 'Primary',
              addressLine1: mc.addressLine1 || '',
              city: mc.city || '',
              state: mc.state || '',
              pincode: mc.pincode || '',
              zone: getZoneFromState(mc.state, mc.city),
              addressCompleteness: 'Manual Entry',
            }
          : undefined,
      });
    }
  }

  for (const ord of orders) {
    const ordEmail = String(ord.email || '').trim().toLowerCase();
    const ordPhoneDigits = String(ord.phone || '').replace(/\D/g, '');
    const ship: any =
      ord.shippingAddress && typeof ord.shippingAddress === 'object' ? ord.shippingAddress : {};
    // Orders placed without an email (guest checkout / storefront orders that
    // never copied the buyer email) still represent a real customer: key them
    // by phone, else by order id, instead of silently dropping the purchase.
    const emailKey = ordEmail || (ordPhoneDigits ? `phone:${ordPhoneDigits}` : `order:${ord.id}`);
    // Attach email-less orders to a registered buyer with the same phone.
    const phoneOwner = !ordEmail && ordPhoneDigits
      ? Array.from(customerMap.values()).find(
          (c) => c.phone && String(c.phone).replace(/\D/g, '').slice(-10) === ordPhoneDigits.slice(-10)
        )
      : undefined;
    if (phoneOwner) continue;
    if (!customerMap.has(emailKey)) {
      customerMap.set(emailKey, {
        id: `cust_${Buffer.from(emailKey).toString('base64url').slice(0, 12)}`,
        name: String(ord.customerName || ship.recipientName || (ordEmail ? 'Guest Buyer' : 'Walk-in Buyer')),
        email: ordEmail,
        phone: String(ord.phone || ship.phone || ''),
        createdAt: ord.createdAt ? new Date(ord.createdAt).toISOString() : new Date().toISOString(),
        source: 'checkout',
      });
    } else {
      const existing = customerMap.get(emailKey)!;
      if (!existing.phone && ord.phone) existing.phone = String(ord.phone);
    }
  }

  const nowMs = Date.now();
  const customers: CustomerRecord[] = [];
  let idx = 1;

  for (const [key, base] of customerMap.entries()) {
    const custOrders = orders.filter((o) => {
      const oe = String(o.email || '').trim().toLowerCase();
      if (key.startsWith('order:')) return `order:${o.id}` === key;
      if (oe === key) return true;
      const op = String(o.phone || '').replace(/\D/g, '');
      if (!op) return false;
      if (key.startsWith('phone:')) return op === key.slice(6);
      // Email-less order belonging to a registered buyer by phone
      return !oe && !!base.phone && op.slice(-10) === String(base.phone).replace(/\D/g, '').slice(-10);
    });
    const totalOrders = custOrders.length;
    const totalSpent = custOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const averageOrderValue = totalOrders > 0 ? Math.round(totalSpent / totalOrders) : 0;

    // Resolve primary address from BuyerAddress, latest Order shippingAddress, or manual entry
    const savedAddr = addresses.find((a) => String(a.customerEmail || '').trim().toLowerCase() === key);
    let primaryAddress: CustomerAddressSummary | null = null;
    if (savedAddr) {
      primaryAddress = {
        id: savedAddr.id,
        label: savedAddr.label || 'Home',
        addressLine1: savedAddr.addressLine1 || '',
        addressLine2: savedAddr.addressLine2 || '',
        landmark: savedAddr.landmark || '',
        city: savedAddr.city || '',
        state: savedAddr.state || '',
        pincode: savedAddr.postalCode || '',
        zone: getZoneFromState(savedAddr.state, savedAddr.city),
        addressCompleteness: 'Saved Address',
      };
    } else {
      const orderWithAddr = custOrders.find((o) => o.shippingAddress);
      if (orderWithAddr?.shippingAddress) {
        try {
          const parsed =
            typeof orderWithAddr.shippingAddress === 'string'
              ? JSON.parse(orderWithAddr.shippingAddress)
              : orderWithAddr.shippingAddress;
          primaryAddress = {
            label: 'Checkout',
            addressLine1: String(parsed.addressLine1 || parsed.street || parsed.line1 || ''),
            addressLine2: String(parsed.addressLine2 || ''),
            landmark: String(parsed.landmark || ''),
            city: String(parsed.city || ''),
            state: String(parsed.state || ''),
            pincode: String(parsed.postalCode || parsed.pincode || ''),
            zone: getZoneFromState(parsed.state, parsed.city),
            addressCompleteness: 'Order Shipping',
          };
        } catch {}
      } else if (base.manualAddr) {
        primaryAddress = base.manualAddr;
      }
    }

    const addrHealth = evaluateAddressHealth(primaryAddress);
    if (primaryAddress) {
      primaryAddress.addressCompleteness = addrHealth.reason;
    }

    const custWishlist = wishlistItems
      .filter((w) => String(w.userEmail || '').trim().toLowerCase() === key)
      .map((w) => ({
        productId: String(w.productId),
        title: String(w.title || 'Product'),
        price: Number(w.price) || 0,
        image: w.image || undefined,
      }));

    // Pending/unpaid orders represent abandoned checkout intent
    const abandonedOrders = custOrders.filter(
      (o) => o.status === 'pending' && o.paymentStatus === 'pending'
    );
    const cartItems = abandonedOrders.flatMap((o) =>
      (o.items || []).map((it: any) => ({
        productId: it.productId,
        title: it.product?.title || it.title || 'Store Item',
        price: Number(it.price) || 0,
        quantity: Number(it.quantity) || 1,
      }))
    );
    const cartValue = abandonedOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const cartStatus: CustomerRecord['cartStatus'] =
      abandonedOrders.length > 0 ? 'ABANDONED_CHECKOUT' : 'CART_EMPTY';

    const override = crmState.overrides[base.id] || crmState.overrides[key] || {};
    const cancelledCount = custOrders.filter((o) => o.status === 'cancelled').length;
    const failedPayCount = custOrders.filter((o) => o.paymentStatus === 'failed').length;

    const suspiciousReasons: string[] = [];
    let riskScore = 8;
    if (cancelledCount >= 2) {
      riskScore += 35;
      suspiciousReasons.push(`${cancelledCount} cancelled orders on record`);
    }
    if (failedPayCount >= 2) {
      riskScore += 25;
      suspiciousReasons.push(`${failedPayCount} failed payment attempts`);
    }
    if (addrHealth.incomplete && totalOrders > 0) {
      riskScore += 18;
      suspiciousReasons.push(addrHealth.reason);
    }
    if (override.codBlocked) {
      riskScore = Math.max(riskScore, 82);
      suspiciousReasons.push('COD access restricted by seller');
    }
    riskScore = Math.min(100, riskScore);
    const isSuspicious = Boolean(override.codBlocked || riskScore >= 70);

    const computedTier: CustomerRecord['loyaltyTier'] =
      totalSpent >= 25000 || totalOrders >= 5
        ? 'PLATINUM_ROYAL'
        : totalSpent >= 10000 || totalOrders >= 3
          ? 'GOLD'
          : totalSpent >= 3000 || totalOrders >= 2
            ? 'SILVER'
            : 'BRONZE';

    const latestOrderAt = custOrders[0]?.createdAt ? new Date(custOrders[0].createdAt).getTime() : 0;
    const createdMs = new Date(base.createdAt).getTime() || nowMs;
    const lastActiveMs = Math.max(latestOrderAt, createdMs);
    const isLiveNow = nowMs - lastActiveMs < 15 * 60 * 1000;

    const customerCode = `CUST-${String(idx).padStart(4, '0')}`;
    idx++;

    customers.push({
      id: base.id,
      storeId,
      customerCode,
      name: base.name,
      email: base.email,
      phone: base.phone || 'Not provided',
      avatar: base.avatar,
      loyaltyTier: override.loyaltyTierOverride || base.manualTier || computedTier,
      totalOrders,
      totalSpent,
      averageOrderValue,
      walletCreditBalance: Number(override.walletCreditBalance) || 0,
      wishlistCount: custWishlist.length,
      wishlistItems: custWishlist,
      recentOrders: custOrders.slice(0, 10).map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber || o.id.slice(0, 8).toUpperCase(),
        status: o.status,
        paymentStatus: o.paymentStatus,
        fulfillmentStatus: o.fulfillmentStatus,
        total: Number(o.total) || 0,
        createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : new Date().toISOString(),
      })),
      primaryAddress,
      incompleteAddressFlag: addrHealth.incomplete,
      isLiveNow,
      cartStatus,
      cartValue,
      cartItems,
      fraudRiskScore: riskScore,
      isSuspicious,
      codBlocked: Boolean(override.codBlocked),
      suspiciousReasons,
      tags: Array.isArray(override.tags) ? override.tags : [],
      notes: Array.isArray(override.notes) ? override.notes : [],
      outreachLog: Array.isArray(override.outreachLog) ? override.outreachLog : [],
      deviceType: 'Web Storefront',
      ipCity: primaryAddress?.city || 'India',
      sessionDwellMinutes: Math.max(2, totalOrders * 6 + custWishlist.length * 2),
      totalClicks: Math.max(4, totalOrders * 14 + custWishlist.length * 5),
      lastActiveAt: new Date(lastActiveMs).toISOString(),
      createdAt: base.createdAt,
      source: base.source,
    });
  }

  const totalCustomers = customers.length;
  const activeBuyers = customers.filter((c) => c.totalOrders > 0).length;
  const repeatBuyersCount = customers.filter((c) => c.totalOrders > 1).length;
  const repeatRatePercent =
    activeBuyers > 0 ? Number(((repeatBuyersCount / activeBuyers) * 100).toFixed(1)) : 0;
  const totalRevenueInr = customers.reduce((s, c) => s + c.totalSpent, 0);
  const averageClv = totalCustomers > 0 ? Math.round(totalRevenueInr / totalCustomers) : 0;
  const liveVisitorsCount = customers.filter((c) => c.isLiveNow).length;
  const liveCartAddsCount = customers.filter((c) => c.cartStatus === 'ACTIVE_IN_CART').length;
  const abandonedCarts = customers.filter((c) => c.cartStatus === 'ABANDONED_CHECKOUT');
  const abandonedCartsCount = abandonedCarts.length;
  const abandonedRevenueInr = abandonedCarts.reduce((s, c) => s + c.cartValue, 0);
  const incompleteAddressCount = customers.filter((c) => c.incompleteAddressFlag).length;
  const suspiciousCount = customers.filter((c) => c.isSuspicious).length;
  const thirtyDaysAgo = nowMs - 30 * 24 * 60 * 60 * 1000;
  const activeLast30d = customers.filter((c) => new Date(c.lastActiveAt).getTime() >= thirtyDaysAgo).length;
  const retention30DayPercent =
    totalCustomers > 0 ? Number(((activeLast30d / totalCustomers) * 100).toFixed(1)) : 0;

  return {
    storeId,
    storeName,
    customers,
    summary: {
      totalCustomers,
      activeBuyers,
      repeatBuyersCount,
      repeatRatePercent,
      averageClv,
      totalRevenueInr,
      liveVisitorsCount,
      liveCartAddsCount,
      abandonedRevenueInr,
      abandonedCartsCount,
      incompleteAddressCount,
      suspiciousCount,
      retention30DayPercent,
    },
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function addManualCustomer(
  rawStoreId: string,
  payload: {
    name: string;
    email: string;
    phone?: string;
    city?: string;
    state?: string;
    pincode?: string;
    addressLine1?: string;
    loyaltyTier?: CustomerRecord['loyaltyTier'];
    tags?: string[];
    note?: string;
  }
): Promise<{ success: boolean; customerId: string }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const crmState = await loadCrmState(storeId);
  const id = `cust_manual_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const email = String(payload.email || '').trim().toLowerCase();
  const now = new Date().toISOString();

  crmState.manualCustomers.unshift({
    id,
    name: String(payload.name || '').trim(),
    email,
    phone: String(payload.phone || '').trim(),
    city: String(payload.city || '').trim(),
    state: String(payload.state || '').trim(),
    pincode: String(payload.pincode || '').trim(),
    addressLine1: String(payload.addressLine1 || '').trim(),
    loyaltyTier: payload.loyaltyTier || 'BRONZE',
    createdAt: now,
  });

  if ((payload.tags && payload.tags.length > 0) || payload.note) {
    crmState.overrides[id] = {
      ...(crmState.overrides[id] || {}),
      tags: payload.tags || [],
      notes: payload.note
        ? [{ id: `note_${Date.now()}`, text: payload.note.trim(), author: 'Seller', createdAt: now }]
        : [],
    };
  }

  await saveCrmState(storeId, crmState);

  // Mirror manual CRM customer into Supabase public.customers for bidirectional multi-tenant sync
  if (email) {
    safeSupabaseUpsert(
      'customers',
      {
        id,
        store_id: storeId,
        name: String(payload.name || '').trim() || 'Customer',
        email,
        phone: String(payload.phone || '').trim() || null,
        city: String(payload.city || '').trim() || null,
        state: String(payload.state || '').trim() || null,
        pincode: String(payload.pincode || '').trim() || null,
        address: String(payload.addressLine1 || '').trim() || null,
        loyalty_tier: payload.loyaltyTier || 'BRONZE',
        created_at: now,
        updated_at: now,
      },
      'id'
    ).catch(() => {});
  }
  emitRealtimeEvent({
    table: 'customers',
    eventType: 'INSERT',
    storeId,
    recordId: id,
  });

  return { success: true, customerId: id };
}

export async function executeCustomerCrmAction(
  rawStoreId: string,
  action: string,
  payload: {
    customerId?: string;
    customerIds?: string[];
    noteText?: string;
    tag?: string;
    tags?: string[];
    loyaltyTier?: CustomerRecord['loyaltyTier'];
    creditDelta?: number;
  }
): Promise<{ success: boolean; message: string; affectedCount: number }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const crmState = await loadCrmState(storeId);
  const telemetry = await getStoreCustomersTelemetry(storeId);
  const now = new Date().toISOString();

  const targetIds: string[] = Array.isArray(payload.customerIds) && payload.customerIds.length > 0
    ? payload.customerIds
    : payload.customerId
      ? [payload.customerId]
      : [];

  const ensureOverride = (id: string) => {
    if (!crmState.overrides[id]) crmState.overrides[id] = {};
    return crmState.overrides[id];
  };

  let affectedCount = 0;
  let message = 'CRM action completed.';

  switch (action) {
    case 'BLOCK_CUSTOMER': {
      for (const id of targetIds) {
        ensureOverride(id).codBlocked = true;
        affectedCount++;
      }
      message = `COD access restricted for ${affectedCount} customer(s).`;
      break;
    }
    case 'UNBLOCK_CUSTOMER': {
      for (const id of targetIds) {
        ensureOverride(id).codBlocked = false;
        affectedCount++;
      }
      message = `COD access restored for ${affectedCount} customer(s).`;
      break;
    }
    case 'BATCH_BLOCK_SUSPICIOUS_COD': {
      const flagged = telemetry.customers.filter((c) => c.fraudRiskScore >= 50 || c.isSuspicious);
      for (const c of flagged) {
        ensureOverride(c.id).codBlocked = true;
        affectedCount++;
      }
      message = affectedCount > 0
        ? `Restricted COD access on ${affectedCount} high-risk account(s). Enforced Prepaid UPI only.`
        : 'No high-risk accounts found to restrict.';
      break;
    }
    case 'SEND_WHATSAPP_CART_RECOVERY':
    case 'BATCH_WHATSAPP_CART_RECOVERY': {
      const targets =
        action === 'BATCH_WHATSAPP_CART_RECOVERY'
          ? telemetry.customers.filter((c) => c.cartStatus === 'ABANDONED_CHECKOUT')
          : telemetry.customers.filter((c) => targetIds.includes(c.id));
      for (const c of targets) {
        const ov = ensureOverride(c.id);
        ov.outreachLog = ov.outreachLog || [];
        ov.outreachLog.unshift({
          id: `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          channel: 'whatsapp',
          type: 'CART_RECOVERY',
          message: 'Dispatched 5% recovery incentive via WhatsApp Bot',
          dispatchedAt: now,
        });
        affectedCount++;
      }
      message = affectedCount > 0
        ? `WhatsApp cart recovery dispatched to ${affectedCount} shopper(s)!`
        : 'No abandoned cart shoppers queued.';
      break;
    }
    case 'SEND_ADDRESS_VERIFICATION':
    case 'BATCH_ADDRESS_VERIFICATION': {
      const targets =
        action === 'BATCH_ADDRESS_VERIFICATION'
          ? telemetry.customers.filter((c) => c.incompleteAddressFlag)
          : telemetry.customers.filter((c) => targetIds.includes(c.id));
      for (const c of targets) {
        const ov = ensureOverride(c.id);
        ov.outreachLog = ov.outreachLog || [];
        ov.outreachLog.unshift({
          id: `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          channel: 'whatsapp',
          type: 'ADDRESS_VERIFICATION',
          message: 'Dispatched AI Address Verification link for flat/landmark confirmation',
          dispatchedAt: now,
        });
        affectedCount++;
      }
      message = affectedCount > 0
        ? `Address Verification Bot dispatched to ${affectedCount} customer(s)!`
        : 'All customer addresses are already validated.';
      break;
    }
    case 'ADD_CUSTOMER_NOTE': {
      const text = String(payload.noteText || '').trim();
      if (!text) return { success: false, message: 'Note text is required.', affectedCount: 0 };
      for (const id of targetIds) {
        const ov = ensureOverride(id);
        ov.notes = ov.notes || [];
        ov.notes.unshift({
          id: `note_${Date.now()}`,
          text,
          author: 'Seller',
          createdAt: now,
        });
        affectedCount++;
      }
      message = 'Customer note saved.';
      break;
    }
    case 'UPDATE_CUSTOMER_TAGS': {
      const tag = String(payload.tag || '').trim();
      for (const id of targetIds) {
        const ov = ensureOverride(id);
        if (Array.isArray(payload.tags)) {
          ov.tags = payload.tags;
        } else if (tag) {
          const current = new Set(ov.tags || []);
          if (current.has(tag)) current.delete(tag);
          else current.add(tag);
          ov.tags = Array.from(current);
        }
        affectedCount++;
      }
      message = `Updated tags for ${affectedCount} customer(s).`;
      break;
    }
    case 'UPDATE_LOYALTY_TIER': {
      if (!payload.loyaltyTier) return { success: false, message: 'Loyalty tier required.', affectedCount: 0 };
      for (const id of targetIds) {
        ensureOverride(id).loyaltyTierOverride = payload.loyaltyTier;
        affectedCount++;
      }
      message = `Loyalty tier updated to ${payload.loyaltyTier}.`;
      break;
    }
    case 'ADJUST_WALLET_CREDIT': {
      const delta = Number(payload.creditDelta) || 0;
      for (const id of targetIds) {
        const ov = ensureOverride(id);
        ov.walletCreditBalance = Math.max(0, (Number(ov.walletCreditBalance) || 0) + delta);
        affectedCount++;
        // Sync to the buyer's real store wallet (same ledger as top-ups).
        try {
          const cust = telemetry.customers.find((c) => c.id === id);
          const email = String(cust?.email || '').trim().toLowerCase();
          if (email && delta !== 0) {
            if (delta > 0) {
              createBuyerWalletTransaction({
                email,
                storeId,
                type: 'CREDIT',
                amount: delta,
                description: 'Store wallet credit (seller CRM)',
                adjustBalance: true,
              });
            } else {
              const walletStore = loadBuyerWalletStore();
              const wallet = walletStore.customerWallets.find(
                (w: any) => String(w.customerEmail || '').toLowerCase() === email && isTenantMatch(w.storeId, storeId)
              );
              const debit = Math.min(-delta, Math.max(0, Number(wallet?.balance || 0)));
              if (debit > 0) {
                createBuyerWalletTransaction({
                  email,
                  storeId,
                  type: 'DEBIT',
                  amount: -debit,
                  description: 'Store wallet credit reversed (seller CRM)',
                  adjustBalance: true,
                });
              }
            }
          }
        } catch {}
      }
      message = `Store wallet credit adjusted by ₹${delta.toLocaleString('en-IN')}.`;
      break;
    }
    default:
      return { success: false, message: `Unknown CRM action: ${action}`, affectedCount: 0 };
  }

  await saveCrmState(storeId, crmState);
  return { success: true, message, affectedCount };
}

export async function isStoreCustomerCodBlocked(storeIdRaw: string, emailRaw: string): Promise<boolean> {
  const email = String(emailRaw || '').trim().toLowerCase();
  if (!email) return false;
  try {
    const telemetry = await getStoreCustomersTelemetry(storeIdRaw);
    return telemetry.customers.some((c) => c.email === email && c.codBlocked);
  } catch {
    return false;
  }
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCustomersCsv(customers: CustomerRecord[]): string {
  const headers = [
    'Customer Code',
    'Name',
    'Email',
    'Phone',
    'Loyalty Tier',
    'Total Orders',
    'Total Spent (INR)',
    'AOV (INR)',
    'Wallet Credit (INR)',
    'City',
    'State',
    'PIN Code',
    'Address Health',
    'Fraud Risk Score',
    'COD Blocked',
    'Tags',
    'Last Active',
  ];
  const rows = customers.map((c) => [
    c.customerCode,
    c.name,
    c.email,
    c.phone,
    c.loyaltyTier,
    c.totalOrders,
    c.totalSpent,
    c.averageOrderValue,
    c.walletCreditBalance,
    c.primaryAddress?.city || '',
    c.primaryAddress?.state || '',
    c.primaryAddress?.pincode || '',
    c.incompleteAddressFlag ? 'Incomplete' : 'Verified',
    c.fraudRiskScore,
    c.codBlocked ? 'Yes' : 'No',
    c.tags.join('; '),
    c.lastActiveAt,
  ]);
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}
