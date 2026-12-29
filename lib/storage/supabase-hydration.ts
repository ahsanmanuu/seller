import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { DATA_DIR, atomicWriteJsonFile } from '@/lib/data/runtime-paths';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

const HYDRATION_TTL_MS = 120_000;
const FORCE_COOLDOWN_MS = 15_000;
const CHUNK_SIZE = 1000;
let lastHydratedAt = 0;
let inFlightHydration: Promise<boolean> | null = null;
// Cursors are only persisted to runtime-kv.json AFTER rows are applied locally.
// Tables whose fetch failed keep their old cursor so the next attempt retries them.
const hydrationFailedTables = new Set<string>();
const pendingHydrationCursors = new Map<string, string>();

export function markSupabaseHydratedNow(): void {
  lastHydratedAt = Date.now();
}

export function invalidateSupabaseHydration(): void {
  lastHydratedAt = 0;
}

interface HydrationCursor {
  table: string;
  lastSyncedAt: string; // ISO string
  lastId?: string;
  version: number;
}

async function runChunked<T>(items: T[], chunkSize: number, fn: (item: T) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < items.length; i += chunkSize) {
    await Promise.allSettled(items.slice(i, i + chunkSize).map(fn));
  }
}

function withTimeout<T>(promise: PromiseLike<T>, ms = 4000): Promise<T | null> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

function readJsonSafe<T = any>(fileName: string, fallback: T): T {
  try {
    const filePath = path.join(DATA_DIR, fileName);
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(fileName: string, value: unknown): void {
  try {
    atomicWriteJsonFile(path.join(DATA_DIR, fileName), value);
  } catch {}
}

function readHydrationCursors(): HydrationCursor[] {
  const runtimeKv = readJsonSafe<Record<string, string>>('runtime-kv.json', {});
  const cursorsRaw = runtimeKv['hydration-cursors'];
  if (!cursorsRaw) return [];
  try {
    return JSON.parse(cursorsRaw) as HydrationCursor[];
  } catch {
    return [];
  }
}

function writeHydrationCursors(cursors: HydrationCursor[]): void {
  const runtimeKv = readJsonSafe<Record<string, string>>('runtime-kv.json', {});
  runtimeKv['hydration-cursors'] = JSON.stringify(cursors);
  writeJsonSafe('runtime-kv.json', runtimeKv);
}

function getCursor(table: string): HydrationCursor | undefined {
  const cursors = readHydrationCursors();
  return cursors.find((c) => c.table === table);
}

function updateCursor(table: string, lastSyncedAt: string, lastId?: string): void {
  const cursors = readHydrationCursors();
  const existingIdx = cursors.findIndex((c) => c.table === table);
  const nextVersion = (existingIdx >= 0 ? cursors[existingIdx].version : 0) + 1;
  const cursor: HydrationCursor = {
    table,
    lastSyncedAt,
    lastId,
    version: nextVersion,
  };
  if (existingIdx >= 0) {
    cursors[existingIdx] = cursor;
  } else {
    cursors.push(cursor);
  }
  writeHydrationCursors(cursors);
}

const TABLE_CURSOR_COLUMN: Record<string, string | null> = {
  stores: 'updated_at',
  store_settings: 'updated_at',
  seller_credentials_vault: 'updated_at',
  sellers: 'updated_at',
  buyer_accounts: 'updated_at',
  orders: 'created_at',
  order_items: null,
  customer_wallets: 'updated_at',
  wallet_transactions: 'created_at',
  customer_reviews: 'created_at',
  customer_addresses: 'updated_at',
  customer_tickets: 'updated_at',
  customer_warranties: 'created_at',
  products: 'updated_at',
};

async function fetchIncremental(table: string, select: string = '*', afterTs?: string): Promise<any[]> {
  const cursorCol = TABLE_CURSOR_COLUMN[table] !== undefined ? TABLE_CURSOR_COLUMN[table] : 'updated_at';
  const cursor = cursorCol ? getCursor(table) : null;
  let query = supabaseAdmin!.from(table).select(select).limit(CHUNK_SIZE);
  if (cursorCol) {
    query = query.order(cursorCol, { ascending: true });
    const sinceTs = afterTs || cursor?.lastSyncedAt;
    if (sinceTs) {
      query = query.gt(cursorCol, sinceTs);
    }
  } else {
    query = query.order('id', { ascending: true });
  }
  const { data, error } = await query;
  if (error) {
    // Fallback to id ordering if cursor column does not exist in target Supabase project
    if (/column .* does not exist/i.test(String(error.message || ''))) {
      const fallback = await supabaseAdmin!.from(table).select(select).order('id', { ascending: true }).limit(CHUNK_SIZE);
      if (fallback.error) throw fallback.error;
      return fallback.data || [];
    }
    throw error;
  }
  return data || [];
}

async function fetchAllIncremental(table: string, select: string = '*'): Promise<any[]> {
  const cursorCol = TABLE_CURSOR_COLUMN[table] !== undefined ? TABLE_CURSOR_COLUMN[table] : 'updated_at';
  const allRows: any[] = [];
  let hasMore = Boolean(cursorCol);
  let iterations = 0;
  let afterTs: string | undefined;

  try {
    do {
      iterations++;
      const rows = await fetchIncremental(table, select, afterTs);
      if (rows.length === 0) break;
      allRows.push(...rows);
      if (!cursorCol || rows.length < CHUNK_SIZE || iterations >= 20) {
        hasMore = false;
      } else {
        const lastRow = rows[rows.length - 1];
        const tsVal = lastRow?.[cursorCol];
        if (!tsVal) {
          hasMore = false;
        } else {
          // Page locally only; the durable cursor is advanced after rows are applied.
          afterTs = String(tsVal);
        }
      }
    } while (hasMore);

    if (cursorCol && allRows.length > 0) {
      const lastRow = allRows[allRows.length - 1];
      const tsVal = lastRow?.[cursorCol];
      if (tsVal) pendingHydrationCursors.set(table, String(tsVal));
    }
  } catch (err: any) {
    hydrationFailedTables.add(table);
    console.warn(`[SupabaseHydration] Incremental fetch warning for ${table}:`, err?.message || err);
  }
  return allRows;
}

/**
 * Hydrates ephemeral local runtime storage (Prisma SQLite + data/*.json) from
 * live Supabase PostgreSQL after Render sleep/restart.
 * Uses incremental cursor-based pagination with stale-while-revalidate.
 */
export async function ensureHydratedFromSupabase(force = false): Promise<boolean> {
  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return false;
  if (!isSupabaseConfigured() || !supabaseAdmin) return false;
  if (inFlightHydration) return inFlightHydration;

  const age = lastHydratedAt > 0 ? Date.now() - lastHydratedAt : Number.POSITIVE_INFINITY;
  if (lastHydratedAt > 0) {
    if (age < (force ? FORCE_COOLDOWN_MS : HYDRATION_TTL_MS)) {
      return true;
    }
    if (!force) {
      // Stale-while-revalidate: serve locally at 0ms while refreshing silently in background
      void ensureHydratedFromSupabaseInternal().catch(() => false);
      return true;
    }
  }

  return ensureHydratedFromSupabaseInternal();
}

async function ensureHydratedFromSupabaseInternal(): Promise<boolean> {
  if (inFlightHydration) return inFlightHydration;

  inFlightHydration = (async () => {
    hydrationFailedTables.clear();
    pendingHydrationCursors.clear();
    try {
      // Load existing IDs for tenant isolation & upsert logic
      const [
        existingStoreRows,
        existingSettingsRows,
        existingBuyerRows,
        existingProductRows,
      ] = await Promise.all([
        prisma.store.findMany({ select: { id: true } }).catch(() => [] as Array<{ id: string }>),
        prisma.storeSettings.findMany({ select: { storeId: true } }).catch(() => [] as Array<{ storeId: string }>),
        prisma.buyerAccount.findMany({ select: { email: true } }).catch(() => [] as Array<{ email: string }>),
        prisma.product.findMany({ select: { id: true } }).catch(() => [] as Array<{ id: string }>),
      ]);

      const existingStoreIds = new Set(existingStoreRows.map((r) => String(r.id)));
      const existingSettingsStoreIds = new Set(existingSettingsRows.map((r) => String(r.storeId)));
      const existingBuyerEmails = new Set(existingBuyerRows.map((r) => String(r.email).toLowerCase()));
      const existingProductIds = new Set(existingProductRows.map((r) => String(r.id)));

      // Fetch incrementally from all tables (incl. seller_credentials_vault & sellers for zero-lockout redeploy survival)
      const [
        cloudStores,
        cloudSettings,
        cloudSellerVault,
        cloudSellers,
        cloudBuyers,
        cloudOrders,
        cloudOrderItems,
        cloudWallets,
        cloudWalletTxs,
        cloudReviews,
        cloudAddresses,
        cloudTickets,
        cloudWarranties,
        cloudProducts,
        cloudWalletStates,
      ] = await Promise.all([
        fetchAllIncremental('stores'),
        fetchAllIncremental('store_settings'),
        fetchAllIncremental('seller_credentials_vault').catch(() => []),
        fetchAllIncremental('sellers').catch(() => []),
        fetchAllIncremental('buyer_accounts'),
        fetchAllIncremental('orders', '*').then(rows => rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 500)),
        fetchAllIncremental('order_items').then(rows => rows.slice(0, 1500)),
        fetchAllIncremental('customer_wallets'),
        fetchAllIncremental('wallet_transactions').then(rows => rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 1000)),
        fetchAllIncremental('customer_reviews').then(rows => rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 500)),
        fetchAllIncremental('customer_addresses').then(rows => rows.slice(0, 1000)),
        fetchAllIncremental('customer_tickets').then(rows => rows.slice(0, 500)),
        fetchAllIncremental('customer_warranties').then(rows => rows.slice(0, 500)),
        fetchAllIncremental('products').then(rows => rows.slice(0, 1000)),
        fetchAllIncremental('seller_wallet_states'),
      ]);

      // Build authoritative per-store seller credential map (vault wins over sellers)
      const authoritativeSellerAuthByStore = new Map<string, { email: string; passwordHash: string; salt: string }>();
      for (const sRow of cloudSellers) {
        const sid = String(sRow?.store_id || '').trim();
        const em = String(sRow?.email || '').trim().toLowerCase();
        if (sid && em && sRow?.password_hash && sRow?.password_salt) {
          authoritativeSellerAuthByStore.set(sid.toLowerCase(), {
            email: em,
            passwordHash: String(sRow.password_hash),
            salt: String(sRow.password_salt),
          });
        }
      }
      for (const vRow of cloudSellerVault) {
        const sid = String(vRow?.store_slug || vRow?.store_id || '').trim();
        const idKey = String(vRow?.store_id || '').trim();
        const em = String(vRow?.email || '').trim().toLowerCase();
        if (em && vRow?.password_hash && vRow?.password_salt) {
          const authObj = { email: em, passwordHash: String(vRow.password_hash), salt: String(vRow.password_salt) };
          if (sid) authoritativeSellerAuthByStore.set(sid.toLowerCase(), authObj);
          if (idKey) authoritativeSellerAuthByStore.set(idKey.toLowerCase(), authObj);
        }
      }

      // 1. Hydrate Stores -> Prisma Store
      const missingStores = cloudStores.filter((s: any) => s?.id && s?.slug); // upsert all: refreshes stale local rows too
      await runChunked(missingStores, 12, (s: any) =>
        prisma.store.upsert({
          where: { id: String(s.id) },
          create: {
            id: String(s.id),
            name: String(s.name || s.slug),
            slug: String(s.slug),
            ownerId: s.owner_id ? String(s.owner_id) : null,
            ownerEmail: s.owner_email ? String(s.owner_email) : null,
            category: s.category ? String(s.category) : null,
          },
          update: {
            name: String(s.name || s.slug),
            ...(s.owner_email ? { ownerEmail: String(s.owner_email) } : {}),
            ...(s.category ? { category: String(s.category) } : {}),
          },
        }).catch(() => {})
      );

      // 2. Hydrate Store Settings + Seller Domain JSONs + Order Deliveries + Platform Admin KV
      const domainFileMap: Array<[string, string]> = [
        ['aiAgents', 'seller-ai-agents.json'],
        ['finance', 'seller-finance-settings.json'],
        ['inventory', 'seller-inventory-settings.json'],
        ['invoice', 'seller-invoice-settings.json'],
        ['leads', 'seller-leads.json'],
        ['logistics', 'seller-logistics-aggregators.json'],
        ['notifications', 'seller-notifications.json'],
        ['offers', 'seller-offer-settings.json'],
        ['security', 'seller-security-settings.json'],
        ['socialMedia', 'seller-social-media.json'],
        ['support', 'seller-support-settings.json'],
        ['paymentGateways', 'seller-payment-gateways.json'],
        ['domains', 'seller-domains.json'],
        ['promotions', 'promotions.json'],
      ];
      const domainCache = new Map<string, Record<string, any>>();
      for (const [domainKey, fileName] of domainFileMap) {
        domainCache.set(domainKey, readJsonSafe<Record<string, any>>(fileName, {}));
      }
      const deliveryAll = readJsonSafe<Record<string, any>>('order-delivery.json', {});
      let deliveryChanged = false;
      const runtimeKv = readJsonSafe<Record<string, string>>('runtime-kv.json', {});
      let kvChanged = false;

      const pendingSettingsCreates: Array<() => Promise<unknown>> = [];
      for (const row of cloudSettings) {
        const sid = String(row?.store_id || '').trim();
        const sObj = row?.settings && typeof row.settings === 'object' ? row.settings : {};
        if (!sid) continue;

        const adminBlock = sid === 'store_artisan_01' && sObj._platformAdmin ? sObj._platformAdmin : (sid === '__platform_admin__' ? sObj : null);
        if (adminBlock) {
          if (adminBlock.userBlocks && typeof adminBlock.userBlocks === 'object') {
            for (const [k, v] of Object.entries(adminBlock.userBlocks)) {
              const kvKey = `admin:user-block:${k}`;
              if (!runtimeKv[kvKey]) {
                runtimeKv[kvKey] = JSON.stringify(v);
                kvChanged = true;
              }
            }
          }
          if (adminBlock.storeStatusOverrides && typeof adminBlock.storeStatusOverrides === 'object') {
            for (const [k, v] of Object.entries(adminBlock.storeStatusOverrides)) {
              const kvKey = `admin:store-status:${k}`;
              if (!runtimeKv[kvKey]) {
                runtimeKv[kvKey] = JSON.stringify(v);
                kvChanged = true;
              }
            }
          }
          if (adminBlock.adminEscrow && !fs.existsSync(path.join(DATA_DIR, 'admin-escrow-config.json'))) {
            writeJsonSafe('admin-escrow-config.json', adminBlock.adminEscrow);
          }
          if (adminBlock.adminPrivacy && !fs.existsSync(path.join(DATA_DIR, 'privacy-settings.json'))) {
            writeJsonSafe('privacy-settings.json', adminBlock.adminPrivacy);
          }
          if (sid === '__platform_admin__') continue;
        }

        // Queue Prisma StoreSettings upserts for batched execution (always refresh
        // cloud values incl. _sellerAuth so stale local hashes get repaired on wake)
        existingSettingsStoreIds.add(sid);
        {
          const matchedStore = cloudStores.find((st: any) => st.id === sid || st.slug === sid);
          const parsedSocial = (() => {
            const raw = sObj.socialLinks;
            if (!raw) return {};
            if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
            if (typeof raw === 'string') {
              try {
                const p = JSON.parse(raw);
                return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
              } catch {
                return {};
              }
            }
            return {};
          })();
          const vaultAuth =
            authoritativeSellerAuthByStore.get(sid.toLowerCase()) ||
            (matchedStore?.slug ? authoritativeSellerAuthByStore.get(String(matchedStore.slug).toLowerCase()) : undefined);
          const resolvedAuth =
            vaultAuth ||
            (sObj._sellerAuth?.passwordHash && sObj._sellerAuth?.salt ? sObj._sellerAuth : undefined) ||
            (parsedSocial._sellerAuth?.passwordHash && parsedSocial._sellerAuth?.salt ? parsedSocial._sellerAuth : undefined);
          const mergedSocial = {
            ...parsedSocial,
            ...(resolvedAuth ? { _sellerAuth: { ...(parsedSocial._sellerAuth || {}), ...resolvedAuth } } : {}),
          };
          const rawCloudName = String(sObj.storeName || '').trim();
          const isPlaceholderBrand =
            sid.toLowerCase() !== 'artisancrafts' &&
            /artisancrafts|by\s+priya/i.test(rawCloudName);
          const matchedCloudName = String(matchedStore?.name || '').trim();
          const safeMatchedName =
            sid.toLowerCase() !== 'artisancrafts' && /artisancrafts|by\s+priya/i.test(matchedCloudName)
              ? ''
              : matchedCloudName;
          const settingsFields = {
            storeName: (!isPlaceholderBrand && rawCloudName) ? rawCloudName : (safeMatchedName || sid),
            logoUrl: sObj.logoUrl || sObj.theme?.logoUrl || '',
            faviconUrl: sObj.faviconUrl || '',
            email: String(sObj.email || matchedStore?.owner_email || ''),
            phone: String(sObj.phone || matchedStore?.phone || ''),
            address: String(sObj.address || ''),
            currency: String(sObj.currency || 'INR'),
            locale: String(sObj.locale || 'en-IN'),
            socialLinks: JSON.stringify(mergedSocial),
            paymentMethods: JSON.stringify(sObj.paymentMethods || []),
            policies: JSON.stringify(sObj.policies || {}),
          };
          pendingSettingsCreates.push(() =>
            prisma.storeSettings.upsert({
              where: { id: `settings_${sid}` },
              update: settingsFields,
              create: { id: `settings_${sid}`, storeId: sid, ...settingsFields },
            }).catch(() => {})
          );
        }

        // Hydrate blueprint if present in settings
        if (sObj.blueprint && typeof sObj.blueprint === 'object') {
          try {
            const bpFile = path.join(DATA_DIR, 'blueprints', `${sid}.json`);
            if (!fs.existsSync(bpFile)) {
              const bpDir = path.dirname(bpFile);
              if (!fs.existsSync(bpDir)) fs.mkdirSync(bpDir, { recursive: true });
              fs.writeFileSync(bpFile, JSON.stringify(sObj.blueprint, null, 2), 'utf-8');
            }
          } catch {}
        }

        // Hydrate seller domain configs
        for (const [domainKey] of domainFileMap) {
          if (sObj[domainKey] && typeof sObj[domainKey] === 'object') {
            const map = domainCache.get(domainKey)!;
            if (!map[sid]) {
              map[sid] = sObj[domainKey];
            }
          }
        }

        // Hydrate order deliveries
        if (sObj.orderDeliveries && typeof sObj.orderDeliveries === 'object') {
          for (const [oid, meta] of Object.entries<any>(sObj.orderDeliveries)) {
            if (oid && meta && !deliveryAll[oid]) {
              deliveryAll[oid] = meta;
              deliveryChanged = true;
            }
          }
        }
      }
      if (pendingSettingsCreates.length > 0) {
        await runChunked(pendingSettingsCreates, 12, (fn) => fn());
      }

      for (const [domainKey, fileName] of domainFileMap) {
        const map = domainCache.get(domainKey)!;
        if (Object.keys(map).length > 0) {
          writeJsonSafe(fileName, map);
        }
      }
      if (deliveryChanged) writeJsonSafe('order-delivery.json', deliveryAll);
      if (kvChanged) writeJsonSafe('runtime-kv.json', runtimeKv);

      // 3. Hydrate Buyers -> data/buyers.json & Prisma BuyerAccount
      if (cloudBuyers.length > 0) {
        // Older buyer_accounts rows were upserted without store_id; recover the
        // tenant from the public.customers mirror (which always wrote store_id)
        // instead of defaulting every such buyer to artisancrafts.
        const mirrorStoreByEmail = new Map<string, string>();
        try {
          const missingStoreEmails = Array.from(new Set(
            cloudBuyers
              .filter((b: any) => b?.email && !(b.store_id || b.storeId))
              .flatMap((b: any) => {
                const original = String(b.email).trim();
                const lowered = original.toLowerCase();
                return lowered === original ? [original] : [original, lowered];
              })
          ));
          if (missingStoreEmails.length > 0 && supabaseAdmin) {
            const { data: mirrorRows } = await supabaseAdmin
              .from('customers')
              .select('email,store_id')
              .in('email', missingStoreEmails);
            for (const r of mirrorRows || []) {
              if (r?.email && r?.store_id) {
                mirrorStoreByEmail.set(String(r.email).toLowerCase(), String(r.store_id));
              }
            }
          }
        } catch {}
        const diskBuyers = readJsonSafe<any[]>('buyers.json', []);
        const byEmail = new Map<string, any>();
        for (const b of diskBuyers) if (b?.email) byEmail.set(String(b.email).toLowerCase(), b);
        let buyersChanged = false;
        const pendingBuyerCreates: Array<() => Promise<unknown>> = [];
        for (const b of cloudBuyers) {
          const email = String(b?.email || '').trim().toLowerCase();
          if (!email) continue;
          const rawHash = String(b.password_hash || '');
          const parts = rawHash.startsWith('pbkdf2$') ? rawHash.split('$') : [];
          const salt = parts.length === 3 ? parts[1] : '';
          const hash = parts.length === 3 ? parts[2] : rawHash;
          // Always refresh from cloud (merge over any local copy) so stale
          // password hashes from before a restart get repaired.
          const explicitStore = b.store_id || b.storeId || mirrorStoreByEmail.get(email);
          const diskStoreId = byEmail.get(email)?.storeId;
          const resolvedStoreId = normalizeTenantStoreId(explicitStore || diskStoreId);
          byEmail.set(email, {
            ...(byEmail.get(email) || {}),
            id: b.id,
            email,
            name: b.full_name || 'Buyer',
            phone: b.phone || '',
            avatar: b.avatar_url || '',
            storeId: resolvedStoreId,
            passwordHash: hash,
            salt,
            createdAt: b.created_at || byEmail.get(email)?.createdAt || new Date().toISOString(),
          });
          buyersChanged = true;
          {
            existingBuyerEmails.add(email);
            pendingBuyerCreates.push(() =>
              prisma.buyerAccount.upsert({
                where: { email },
                create: {
                  id: String(b.id),
                  email,
                  name: String(b.full_name || 'Buyer'),
                  phone: b.phone || null,
                  avatar: b.avatar_url || null,
                  storeId: resolvedStoreId,
                  passwordHash: hash,
                  salt,
                  isVerified: Boolean(b.is_verified ?? true),
                },
                update: {
                  ...(explicitStore || diskStoreId ? { storeId: resolvedStoreId } : {}),
                  name: String(b.full_name || 'Buyer'),
                  ...(b.avatar_url ? { avatar: b.avatar_url } : {}),
                  ...(b.phone ? { phone: b.phone } : {}),
                  passwordHash: hash,
                  salt,
                },
              }).catch(() => {})
            );
          }
        }
        if (pendingBuyerCreates.length > 0) await runChunked(pendingBuyerCreates, 12, (fn) => fn());
        if (buyersChanged) writeJsonSafe('buyers.json', Array.from(byEmail.values()));
      }

      // 4. Hydrate Orders -> data/orders.json & Prisma Order
      if (cloudOrders.length > 0) {
        const itemsByOrder = new Map<string, any[]>();
        for (const it of cloudOrderItems) {
          const oid = String(it.order_id || '');
          if (!oid) continue;
          if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
          itemsByOrder.get(oid)!.push({
            id: String(it.id),
            orderId: oid,
            productId: String(it.product_id || it.sku || 'item'),
            quantity: Number(it.quantity || 1),
            price: Number(it.unit_price || 0),
            product: {
              id: String(it.product_id || it.sku || 'item'),
              name: String(it.title || 'Product'),
              price: Number(it.unit_price || 0),
              category: 'General',
            },
          });
        }
        const diskOrders = readJsonSafe<any[]>('orders.json', []);
        const byOrderId = new Map<string, any>();
        for (const o of diskOrders) if (o?.id) byOrderId.set(String(o.id), o);
        let ordersChanged = false;
        for (const o of cloudOrders) {
          if (!o?.id) continue;
          const prev = byOrderId.get(String(o.id)) || {};
          const cloudName = String(o.customer_name || '').trim();
          const cloudAddr = o.shipping_address && typeof o.shipping_address === 'object' ? o.shipping_address : {};
          const cloudEmail = String(o.customer_email || cloudAddr.email || '').trim();
          const cloudPhone = String(o.customer_phone || cloudAddr.phone || '').trim();
          const cloudItems = itemsByOrder.get(String(o.id)) || [];
          const prevAddr = prev.shippingAddress && typeof prev.shippingAddress === 'object' ? prev.shippingAddress : {};
          const mergedName =
            cloudName && cloudName.toLowerCase() !== 'customer'
              ? cloudName
              : (String(prev.customerName || '').trim() || cloudAddr.recipientName || cloudName || 'Customer');
          const mergedEmail = cloudEmail || String(prev.email || '').trim();
          const mergedPhone = cloudPhone || String(prev.phone || prevAddr.phone || '').trim();
          if (o.delivery_meta && typeof o.delivery_meta === 'object' && Object.keys(o.delivery_meta).length > 0 && !deliveryAll[String(o.id)]) {
            deliveryAll[String(o.id)] = o.delivery_meta;
            deliveryChanged = true;
          }
          {
            byOrderId.set(String(o.id), {
              ...prev,
              id: String(o.id),
              storeId: normalizeTenantStoreId(o.store_id || prev.storeId),
              orderNumber: String(o.order_number || prev.orderNumber || o.id),
              awb: o.awb_number || o.awb || prev.awb || undefined,
              customerName: mergedName,
              email: mergedEmail,
              phone: mergedPhone,
              status: String(o.status || prev.status || 'CONFIRMED').toLowerCase(),
              paymentStatus: String(o.payment_status || prev.paymentStatus || 'PAID').toLowerCase(),
              fulfillmentStatus: String(o.fulfillment_status || o.sla_adherence || prev.fulfillmentStatus || 'processing').toLowerCase(),
              total: Number(o.total_amount ?? o.total ?? prev.total ?? 0),
              currency: String(o.currency || prev.currency || 'INR'),
              shippingAddress: {
                ...prevAddr,
                ...cloudAddr,
                recipientName: (cloudName && cloudName.toLowerCase() !== 'customer' ? cloudName : '') || cloudAddr.recipientName || prevAddr.recipientName || mergedName || '',
                phone: cloudPhone || cloudAddr.phone || prevAddr.phone || mergedPhone || '',
                addressLine1: cloudAddr.addressLine1 || cloudAddr.street || prevAddr.addressLine1 || prevAddr.street || o.customer_address || '',
                street: cloudAddr.street || cloudAddr.addressLine1 || prevAddr.street || prevAddr.addressLine1 || o.customer_address || '',
                city: o.customer_city || cloudAddr.city || prevAddr.city || '',
                state: o.customer_state || cloudAddr.state || prevAddr.state || '',
                postalCode: o.customer_pincode || cloudAddr.postalCode || cloudAddr.pincode || prevAddr.postalCode || '',
                country: cloudAddr.country || prevAddr.country || 'India',
              },
              items: cloudItems.length > 0 ? cloudItems : (Array.isArray(prev.items) ? prev.items : []),
              createdAt: o.created_at || prev.createdAt || new Date().toISOString(),
              updatedAt: o.updated_at || o.created_at || prev.updatedAt || new Date().toISOString(),
            });
            ordersChanged = true;
          }
        }
        if (ordersChanged) {
          writeJsonSafe('orders.json', Array.from(byOrderId.values()));
        }
      }

      // 5. Hydrate Customer Wallets & Wallet Transactions -> data/wallets.json
      if (cloudWallets.length > 0 || cloudWalletTxs.length > 0) {
        const walletStore = readJsonSafe<{ customerWallets: any[]; walletTransactions: any[] }>('wallets.json', {
          customerWallets: [],
          walletTransactions: [],
        });
        const wMap = new Map<string, any>(walletStore.customerWallets.map((w) => [String(w.id), w]));
        const tMap = new Map<string, any>(walletStore.walletTransactions.map((t) => [String(t.id), t]));
        let wChanged = false;
        for (const w of cloudWallets) {
          if (w?.id) {
            const prevW = wMap.get(String(w.id)) || {};
            const cloudEmailW = String(w.customer_email || '').trim().toLowerCase();
            wMap.set(String(w.id), {
              ...prevW,
              id: String(w.id),
              customerEmail: cloudEmailW || String(prevW.customerEmail || '').trim().toLowerCase(),
              storeId: normalizeTenantStoreId(w.store_id || prevW.storeId),
              balance: Number(w.balance ?? prevW.balance ?? 0),
              cashbackEarned: Number(w.cashback_earned ?? prevW.cashbackEarned ?? 0),
              loyaltyTier: String(w.loyalty_tier || prevW.loyaltyTier || 'BRONZE_USER'),
              spendingHistory: Array.isArray(w.spending_history) ? w.spending_history : (Array.isArray(prevW.spendingHistory) ? prevW.spendingHistory : []),
              createdAt: w.created_at || prevW.createdAt || new Date().toISOString(),
              updatedAt: w.updated_at || prevW.updatedAt || new Date().toISOString(),
            });
            wChanged = true;
          }
        }
        for (const t of cloudWalletTxs) {
          if (t?.id && !tMap.has(String(t.id))) {
            tMap.set(String(t.id), {
              id: String(t.id),
              walletId: String(t.wallet_id || ''),
              customerEmail: String(t.customer_email || '').toLowerCase(),
              storeId: normalizeTenantStoreId(t.store_id),
              type: String(t.type || 'CREDIT'),
              amount: Number(t.amount || 0),
              description: String(t.description || ''),
              orderId: t.order_id || undefined,
              utrRef: t.utr_ref || undefined,
              status: 'Completed',
              createdAt: t.created_at || new Date().toISOString(),
            });
            wChanged = true;
          }
        }
        if (wChanged) {
          writeJsonSafe('wallets.json', {
            customerWallets: Array.from(wMap.values()),
            walletTransactions: Array.from(tMap.values()),
          });
        }
      }

      // 6. Hydrate Addresses -> data/addresses.json & Prisma BuyerAddress
      if (cloudAddresses.length > 0) {
        const diskAddrs = readJsonSafe<any[]>('addresses.json', []);
        const addrMap = new Map<string, any>(diskAddrs.map((a) => [String(a.id), a]));
        let addrChanged = false;
        for (const a of cloudAddresses) {
          if (!a?.id) continue;
          if (!addrMap.has(String(a.id))) {
            addrMap.set(String(a.id), {
              id: String(a.id),
              customerEmail: String(a.customer_email || '').toLowerCase(),
              storeId: normalizeTenantStoreId(a.store_id),
              label: String(a.label || 'Home'),
              recipientName: String(a.recipient_name || ''),
              phone: String(a.phone || ''),
              addressLine1: String(a.address_line1 || ''),
              addressLine2: String(a.address_line2 || ''),
              landmark: String(a.landmark || ''),
              city: String(a.city || ''),
              state: String(a.state || ''),
              postalCode: String(a.pincode || ''),
              country: 'India',
              isDefault: Boolean(a.is_default),
              createdAt: a.created_at || new Date().toISOString(),
              updatedAt: a.updated_at || new Date().toISOString(),
            });
            addrChanged = true;
          }
        }
        if (addrChanged) writeJsonSafe('addresses.json', Array.from(addrMap.values()));
      }

      // 7. Hydrate Customer Reviews -> data/seller-feedback.json
      if (cloudReviews.length > 0) {
        const fbAll = readJsonSafe<Record<string, any>>('seller-feedback.json', {});
        let fbChanged = false;
        for (const r of cloudReviews) {
          const sid = normalizeTenantStoreId(r.store_id);
          if (!fbAll[sid]) {
            fbAll[sid] = {
              storeId: sid,
              reviews: [],
              reminders: [],
              customerPoints: {},
              settings: {
                autoRemindOnDelivery: true,
                reminderDelayHours: 24,
                channelsEnabled: { notification: true, email: true, mobile: true },
                bonusPointsPerReview: 50,
                verifiedBonusPoints: 25,
                autoApproveMinRating: 4,
              },
              updatedAt: new Date().toISOString(),
            };
          }
          if (!fbAll[sid].reviews.some((existing: any) => existing.id === r.id)) {
            fbAll[sid].reviews.push({
              id: String(r.id),
              storeId: sid,
              productId: r.product_id || undefined,
              productTitle: String(r.title || 'Verified Product'),
              orderNumber: r.order_id || undefined,
              customerName: String(r.customer_name || 'Customer'),
              customerEmail: String(r.customer_email || '').toLowerCase(),
              rating: Number(r.overall_rating || 5),
              title: String(r.title || ''),
              comment: String(r.comment || ''),
              verifiedPurchase: Boolean(r.verified_purchase),
              status: String(r.status || 'APPROVED') === 'APPROVED' ? 'PUBLISHED' : 'PENDING',
              bonusPointsAwarded: 50,
              createdAt: r.created_at || new Date().toISOString(),
              updatedAt: r.created_at || new Date().toISOString(),
            });
            fbChanged = true;
          }
        }
        if (fbChanged) writeJsonSafe('seller-feedback.json', fbAll);
      }

      // 8. Hydrate Support Tickets & Warranties
      if (cloudTickets.length > 0) {
        const supAll = readJsonSafe<Record<string, any>>('seller-support.json', {});
        let supChanged = false;
        for (const t of cloudTickets) {
          const sid = normalizeTenantStoreId(t.store_id);
          if (!supAll[sid]) supAll[sid] = { storeId: sid, conversations: [], updatedAt: new Date().toISOString() };
          if (!supAll[sid].conversations.some((c: any) => c.id === t.id)) {
            supAll[sid].conversations.push({
              id: String(t.id),
              ticketNumber: String(t.ticket_number || t.id),
              storeId: sid,
              customerEmail: String(t.customer_email || '').toLowerCase(),
              customerName: String(t.customer_name || ''),
              customerPhone: t.customer_phone || '',
              category: t.category || 'GENERAL',
              orderId: t.order_id || undefined,
              orderNumber: t.order_number || undefined,
              subject: String(t.subject || ''),
              description: String(t.description || ''),
              status: t.status || 'OPEN',
              priority: t.priority || 'NORMAL',
              slaHours: Number(t.sla_hours || 24),
              aiHandled: Boolean(t.ai_handled),
              messages: Array.isArray(t.messages) ? t.messages : [],
              createdAt: t.created_at || new Date().toISOString(),
              updatedAt: t.updated_at || new Date().toISOString(),
            });
            supChanged = true;
          }
        }
        if (supChanged) writeJsonSafe('seller-support.json', supAll);
      }

      if (cloudWarranties.length > 0) {
        const warList = readJsonSafe<any[]>('warranties.json', []);
        const wMap = new Map<string, any>(warList.map((w) => [String(w.id), w]));
        let wChanged = false;
        for (const w of cloudWarranties) {
          if (w?.id && !wMap.has(String(w.id))) {
            wMap.set(String(w.id), {
              id: String(w.id),
              warrantyCode: String(w.warranty_code || w.id),
              storeId: normalizeTenantStoreId(w.store_id),
              orderId: w.order_id || '',
              orderNumber: String(w.order_number || ''),
              productId: w.product_id || '',
              productTitle: String(w.product_title || ''),
              customerEmail: String(w.customer_email || '').toLowerCase(),
              customerName: String(w.customer_name || ''),
              giCertified: Boolean(w.gi_certified),
              giCertificateNumber: w.gi_certificate_number || '',
              coverageMonths: Number(w.coverage_months || 24),
              validUntil: w.valid_until || new Date(Date.now() + 365 * 86400000).toISOString(),
              status: w.status || 'ACTIVE',
              claimsCount: Number(w.claims_count || 0),
              claimsHistory: Array.isArray(w.claims_history) ? w.claims_history : [],
              createdAt: w.created_at || new Date().toISOString(),
              updatedAt: w.created_at || new Date().toISOString(),
            });
            wChanged = true;
          }
        }
        if (wChanged) writeJsonSafe('warranties.json', Array.from(wMap.values()));
      }

      // 9. Hydrate Products -> Prisma Product & data/db.json
      if (cloudProducts.length > 0) {
        const dbJson = readJsonSafe<any>('db.json', {});
        const diskProds = Array.isArray(dbJson.products) ? dbJson.products : [];
        const byProdId = new Map<string, any>(diskProds.map((p: any) => [String(p.id), p]));
        let prodChanged = false;
        const pendingProdCreates: Array<() => Promise<unknown>> = [];
        for (const p of cloudProducts) {
          if (!p?.id) continue;
          const pid = String(p.id);
          const sid = normalizeTenantStoreId(p.store_id);
          {
            byProdId.set(pid, {
              ...(byProdId.get(pid) || {}),
              id: pid,
              storeId: sid,
              title: String(p.title || 'Product'),
              sku: String(p.sku || `SKU-${pid}`),
              basePrice: Number(p.base_price || 0),
              baseMrp: p.base_mrp ? Number(p.base_mrp) : undefined,
              stockQuantity: Number(p.stock_quantity ?? 0),
              lowStockThreshold: Number(p.low_stock_threshold ?? 5),
              category: String(p.category || 'General'),
              tags: Array.isArray(p.tags) ? p.tags : [],
              images: Array.isArray(p.images) ? p.images : [],
              videoUrl: p.video_url || undefined,
              status: p.status || 'ACTIVE',
              createdAt: p.created_at || new Date().toISOString(),
            });
            prodChanged = true;
          }
          {
            existingProductIds.add(pid);
            const slugVal = `${String(p.title || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${pid.slice(-6)}`;
            pendingProdCreates.push(() =>
              prisma.product.upsert({
                where: { id: pid },
                update: {
                  name: String(p.title || 'Product'),
                  price: Math.round(Number(p.base_price || 0) * 100),
                  comparePrice: p.base_mrp ? Math.round(Number(p.base_mrp) * 100) : null,
                  images: JSON.stringify(Array.isArray(p.images) ? p.images : []),
                  category: String(p.category || 'General'),
                  tags: JSON.stringify(Array.isArray(p.tags) ? p.tags : []),
                  active: p.status !== 'BLOCKED',
                },
                create: {
                  id: pid,
                  storeId: sid,
                  name: String(p.title || 'Product'),
                  slug: slugVal,
                  description: '',
                  price: Math.round(Number(p.base_price || 0) * 100),
                  comparePrice: p.base_mrp ? Math.round(Number(p.base_mrp) * 100) : null,
                  images: JSON.stringify(Array.isArray(p.images) ? p.images : []),
                  category: String(p.category || 'General'),
                  tags: JSON.stringify(Array.isArray(p.tags) ? p.tags : []),
                  active: p.status !== 'BLOCKED',
                },
              }).catch(() => {})
            );
          }
        }
        if (pendingProdCreates.length > 0) await runChunked(pendingProdCreates, 12, (fn) => fn());
        if (prodChanged) {
          dbJson.products = Array.from(byProdId.values());
          writeJsonSafe('db.json', dbJson);
        }
      }

      // 9b. Hydrate seller wallet states -> data/seller-wallets.json
      if (cloudWalletStates.length > 0) {
        const walletMap = readJsonSafe<Record<string, any>>('seller-wallets.json', {});
        let walletChanged = false;
        for (const row of cloudWalletStates) {
          const sid = String(row?.store_id || '').trim();
          if (sid && row?.state && typeof row.state === 'object') { walletMap[sid] = row.state; walletChanged = true; }
        }
        if (walletChanged) writeJsonSafe('seller-wallets.json', walletMap);
      }

      // Persist cursors only for tables fetched successfully, and only report
      // success when every table fetched cleanly. On any failure we do NOT set
      // lastHydratedAt, so the next login/register forces a fresh hydration
      // instead of trusting partially-empty local data for 120s.
      for (const [table, ts] of pendingHydrationCursors) {
        if (!hydrationFailedTables.has(table)) updateCursor(table, ts, '');
      }
      if (hydrationFailedTables.size > 0) {
        console.error(`[SupabaseHydration] Incomplete hydration; failed tables: ${[...hydrationFailedTables].join(', ')}. Will retry on next auth/data call.`);
        return false;
      }
      lastHydratedAt = Date.now();
      return true;
    } catch (err) {
      console.warn('[SupabaseHydration] Hydration warning:', err);
      return false;
    } finally {
      inFlightHydration = null;
    }
  })();

  return inFlightHydration;
}

/**
 * Persists SuperAdmin KV overrides (user blocks, store status, escrow, privacy)
 * into Supabase `store_settings` under `store_id = '__platform_admin__'`.
 */
export async function syncPlatformAdminStateToSupabase(
  sectionKey: string,
  entryKey: string,
  entryValue: unknown
): Promise<void> {
  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return;
  if (!isSupabaseConfigured() || !supabaseAdmin) return;
  try {
    const { data: existing } = await supabaseAdmin
      .from('store_settings')
      .select('settings')
      .eq('store_id', 'store_artisan_01')
      .maybeSingle();
    const prev = (existing?.settings && typeof existing.settings === 'object' ? existing.settings : {}) as Record<string, any>;
    const prevAdmin = (prev._platformAdmin && typeof prev._platformAdmin === 'object' ? prev._platformAdmin : {}) as Record<string, any>;
    const nextSection =
      entryKey === '__replace__'
        ? entryValue
        : {
            ...(prevAdmin[sectionKey] && typeof prevAdmin[sectionKey] === 'object' ? prevAdmin[sectionKey] : {}),
            [entryKey]: entryValue,
          };
    const { error } = await supabaseAdmin.from('store_settings').upsert(
      {
        store_id: 'store_artisan_01',
        settings: {
          ...prev,
          _platformAdmin: {
            ...prevAdmin,
            [sectionKey]: nextSection,
            updatedAt: new Date().toISOString(),
          },
          updatedAt: new Date().toISOString(),
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'store_id' }
    );
    if (error) console.warn('[PlatformAdminSync] store_settings upsert notice:', error.message);
  } catch (err) {
    console.warn('[PlatformAdminSync] warning:', err);
  }
}