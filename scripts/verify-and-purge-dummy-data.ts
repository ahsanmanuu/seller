/**
 * Schema Verification & Safe Dummy-Data Purge Utility
 *
 * Strictly checks all 37 Supabase database tables and 6 Storage buckets BEFORE
 * allowing any purge operation. Defaults to dry-run preview unless `--confirm`
 * is explicitly passed.
 *
 * Usage:
 *   npx tsx scripts/verify-and-purge-dummy-data.ts --verify-only
 *   npx tsx scripts/verify-and-purge-dummy-data.ts --mode=test-and-showcase
 *   npx tsx scripts/verify-and-purge-dummy-data.ts --mode=test-and-showcase --confirm
 *   npx tsx scripts/verify-and-purge-dummy-data.ts --mode=full-clean --confirm
 */

import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

dns.setDefaultResultOrder('ipv4first');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const REQUIRED_TABLES = [
  'buyer_accounts',
  'customer_addresses',
  'customer_reviews',
  'customer_tickets',
  'customer_wallets',
  'customer_warranties',
  'customers',
  'order_invoices',
  'order_items',
  'order_tracking_events',
  'orders',
  'products',
  'sellers',
  'store_assets',
  'store_domains',
  'store_members',
  'store_settings',
  'store_themes',
  'stores',
  'wallet_transactions',
  'collections',
  'collection_products',
  'custom_html_components',
  'order_manifests',
  'platform_membership_plans',
  'platform_promo_codes',
  'premium_memberships',
  'published_artifacts',
  'published_deployments',
  'seller_kyc_profiles',
  'store_blueprints',
  'store_media_assets',
  'store_policies',
  'sync_app_state',
  'sync_buyer_address',
  'wishlist_items',
  'admin_audit_logs',
] as const;

const REQUIRED_BUCKETS = [
  'product-images',
  'store-assets',
  'order-documents',
  'user-avatars',
  'kyc-documents',
  'admin-assets',
] as const;

const SHOWCASE_STORE_SLUGS = new Set([
  'artisancrafts',
  'luxekashmir',
  'royalkanjeevaram',
  'jaipurblueloom',
  'tanjoregold',
  'keralaspice',
  'bidriatelier',
  'phulkaristudio',
  'cholabronze',
  'madhubaniart',
  'nizampearls',
  'satvaorganics',
  'botanicaorganics',
  'kashmir-pashmina-guild',
  'vedic-aura-organics-0xwa',
  'kaveri-silks-3yea',
  'bluetokai',
  'varanasi-silk-emporium-1go7',
  'kashisilks',
  'zaviarjewels',
  'himalayan',
  'vedicclay',
  'amritsarpickles',
  'apexkinetic',
  'luminaspatial',
  'demo-store',
  'default',
  'test-store',
  'test-iso-preview-99',
  'shop-bldr',
  'theme-verify-5',
  'antigravity-royal-crafts',
  'antigravity_e2e_store',
  'antigravity_e2e_verification_store',
  'store_jaipur_print',
  'store_test_publisher',
  'store_test_royal',
]);

const TEST_SLUG_RE =
  /^(brand-|starter-test|launch-verify|pw-repro|kyc-e2e|verify|verified-|test[-_]|debug-|vitest-|pg_map_|id_test-|int_test_|antigravity_|wallet_iso_|wallet_pay_|kyc_bank_|final-dash-check|kashmir-pashmina-guild|polstore[a-z]?-|polver-|unpublished-brand-|ord_test_|crm_test_|theme-verify-)/i;
const TEST_STORE_ID_RE =
  /^(store_(artisan|luxe|royal|jaipur|tanjore|kerala|bidri|phulkari|chola|madhubani|nizam|satva|botanica|coffee|kashi|zaviar|himalayan|vedic|dhaba|apex|lumina)_|seller_[a-z]+_\d+|verify_e2e_|test_|debug_|wallet_iso_|wallet_pay_|kyc_bank_|polstore[a-z]?-|polver-|ord_test_|crm_test_)/i;
const TEST_EMAIL_RE =
  /(@example\.com$|@.*\.test$|@bharatcraft\.in$|@teststore\.in$|@artisancrafts\.in$|@crafts\.in$|@craftindia\.in$|verify_e2e|pw-repro|starter-test|launch-verify|test\.seller|demo@|^patron_|^merchant_|^rohan\.sharma@|^ananya\.deshmukh@|^kashmir-pashmina-guild)/i;

type PurgeMode = 'test-and-showcase' | 'full-clean';

function parseArgs() {
  const args = process.argv.slice(2);
  const verifyOnly = args.includes('--verify-only');
  const confirm = args.includes('--confirm');
  const modeArg = args.find((a) => a.startsWith('--mode='));
  const mode: PurgeMode =
    modeArg === '--mode=full-clean' ? 'full-clean' : 'test-and-showcase';
  return { verifyOnly, confirm, mode };
}

function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env'
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function verifySchemas(sb: SupabaseClient) {
  const presentTables: string[] = [];
  const missingTables: Array<{ table: string; error: string }> = [];

  await Promise.all(
    REQUIRED_TABLES.map(async (table) => {
      const col =
        table === 'store_settings' ||
        table === 'store_blueprints' ||
        table === 'premium_memberships' ||
        table === 'seller_kyc_profiles'
          ? 'store_id'
          : table === 'sync_app_state'
            ? 'namespace'
            : 'id';

      const { error } = await sb.from(table).select(col).limit(1);
      if (error) {
        missingTables.push({ table, error: error.message });
      } else {
        presentTables.push(table);
      }
    })
  );

  const { data: buckets, error: bucketErr } = await sb.storage.listBuckets();
  const bucketNames = new Set((buckets || []).map((b) => b.name));
  const missingBuckets = REQUIRED_BUCKETS.filter((b) => !bucketNames.has(b));

  return {
    presentTables,
    missingTables,
    presentBuckets: REQUIRED_BUCKETS.filter((b) => bucketNames.has(b)),
    missingBuckets,
    bucketError: bucketErr?.message || null,
  };
}

function isDummyStoreRow(row: {
  id?: string;
  slug?: string;
  owner_email?: string | null;
}) {
  const id = String(row.id || '');
  const slug = String(row.slug || '').toLowerCase();
  const email = String(row.owner_email || '').toLowerCase();
  return (
    TEST_STORE_ID_RE.test(id) ||
    SHOWCASE_STORE_SLUGS.has(slug) ||
    TEST_SLUG_RE.test(slug) ||
    TEST_EMAIL_RE.test(email)
  );
}

async function listAllBucketFiles(
  sb: SupabaseClient,
  bucket: string,
  prefix = '',
  depth = 0
): Promise<string[]> {
  if (depth > 4) return [];
  const paths: string[] = [];
  const { data, error } = await sb.storage.from(bucket).list(prefix, {
    limit: 1000,
  });
  if (error || !data) return paths;

  const nestedDirs: string[] = [];
  for (const item of data) {
    const full = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.id === null) {
      nestedDirs.push(full);
    } else {
      paths.push(full);
    }
  }
  const nestedResults = await Promise.all(
    nestedDirs.map((dir) => listAllBucketFiles(sb, bucket, dir, depth + 1))
  );
  for (const arr of nestedResults) paths.push(...arr);
  return paths;
}

async function safeSelectAll(
  sb: SupabaseClient,
  table: string,
  cols = '*'
): Promise<Record<string, any>[]> {
  const { data, error } = await sb.from(table).select(cols);
  if (error) {
    console.warn(`[inspect] ${table} query warning: ${error.message}`);
    return [];
  }
  return (data as unknown as Record<string, any>[]) || [];
}

async function inspectDummyTargets(sb: SupabaseClient, mode: PurgeMode) {
  console.log('[inspect] Querying Supabase core tables...');
  const [
    allStores,
    allSellers,
    allBuyers,
    allOrders,
    allProducts,
    allCustomers,
    allTickets,
    allAssets,
  ] = await Promise.all([
    safeSelectAll(sb, 'stores', 'id, slug, name, owner_email'),
    safeSelectAll(sb, 'sellers', 'id, email, store_id'),
    safeSelectAll(sb, 'buyer_accounts', '*'),
    safeSelectAll(sb, 'orders', '*'),
    safeSelectAll(sb, 'products', 'id, store_id, title'),
    safeSelectAll(sb, 'customers', 'id, store_id, email'),
    safeSelectAll(sb, 'customer_tickets', 'id, store_id, customer_email'),
    safeSelectAll(sb, 'store_assets', 'id, store_id'),
  ]);
  console.log('[inspect] Core tables fetched. Listing storage buckets...');

  const targetStores =
    mode === 'full-clean'
      ? allStores
      : allStores.filter(isDummyStoreRow);
  const keptStores = allStores.filter(
    (s) => !targetStores.some((t) => String(t.id) === String(s.id))
  );
  const targetStoreIds = new Set(targetStores.map((s) => String(s.id)));
  const targetStoreSlugs = new Set(
    targetStores.map((s) => String(s.slug || '').toLowerCase()).filter(Boolean)
  );
  const isTargetStoreRef = (rawStoreRef: unknown) => {
    const val = String(rawStoreRef || '').trim();
    const lower = val.toLowerCase();
    return (
      targetStoreIds.has(val) ||
      targetStoreSlugs.has(lower) ||
      SHOWCASE_STORE_SLUGS.has(lower) ||
      TEST_SLUG_RE.test(lower) ||
      TEST_STORE_ID_RE.test(val)
    );
  };

  const targetSellers =
    mode === 'full-clean'
      ? allSellers
      : allSellers.filter(
          (s) =>
            TEST_EMAIL_RE.test(String(s.email || '')) ||
            isTargetStoreRef(s.store_id)
        );

  const targetBuyers =
    mode === 'full-clean'
      ? allBuyers
      : allBuyers.filter((b) => {
          const email = String(b.email || b.customer_email || '');
          const storeRef = b.store_id || b.store_slug || '';
          return TEST_EMAIL_RE.test(email) || (storeRef && isTargetStoreRef(storeRef));
        });

  const targetOrders =
    mode === 'full-clean'
      ? allOrders
      : allOrders.filter((o) => {
          const orderNum = String(o.order_number || '');
          const email = String(o.email || o.customer_email || '');
          return (
            /^ODR-2024-/i.test(orderNum) ||
            /^ord_test_/i.test(String(o.id || '')) ||
            TEST_EMAIL_RE.test(email) ||
            isTargetStoreRef(o.store_id)
          );
        });

  const targetProducts =
    mode === 'full-clean'
      ? allProducts
      : allProducts.filter((p) => isTargetStoreRef(p.store_id));
  const targetCustomers =
    mode === 'full-clean'
      ? allCustomers
      : allCustomers.filter(
          (c) =>
            TEST_EMAIL_RE.test(String(c.email || '')) ||
            isTargetStoreRef(c.store_id)
        );
  const targetTickets =
    mode === 'full-clean'
      ? allTickets
      : allTickets.filter(
          (t) =>
            TEST_EMAIL_RE.test(String(t.customer_email || t.email || '')) ||
            isTargetStoreRef(t.store_id)
        );
  const targetAssets =
    mode === 'full-clean'
      ? allAssets
      : allAssets.filter((a) => isTargetStoreRef(a.store_id));

  const bucketTargets: Record<string, string[]> = {};
  await Promise.all(
    REQUIRED_BUCKETS.map(async (bucket) => {
      const files = await listAllBucketFiles(sb, bucket);
      bucketTargets[bucket] =
        mode === 'full-clean'
          ? files
          : files.filter((p) => {
              const top = p.split('/')[0]?.toLowerCase() || '';
              return (
                top === 'test' ||
                top.startsWith('verify_e2e_') ||
                TEST_STORE_ID_RE.test(top) ||
                SHOWCASE_STORE_SLUGS.has(top) ||
                TEST_SLUG_RE.test(top) ||
                targetStoreIds.has(top) ||
                targetStoreSlugs.has(top) ||
                p.toLowerCase().includes('artisancrafts')
              );
            });
    })
  );

  return {
    allCounts: {
      stores: allStores.length,
      sellers: allSellers.length,
      buyers: allBuyers.length,
      orders: allOrders.length,
      products: allProducts.length,
      customers: allCustomers.length,
      tickets: allTickets.length,
      assets: allAssets.length,
    },
    assetStoreSample: Array.from(new Set(allAssets.map((a) => String(a.store_id || '')))).slice(0, 15),
    keptStores,
    keptBuyers: allBuyers.filter(
      (b) => !targetBuyers.some((t) => String(t.id) === String(b.id))
    ),
    targetStores,
    targetSellers,
    targetBuyers,
    targetOrders,
    targetProducts,
    targetCustomers,
    targetTickets,
    targetAssets,
    bucketTargets,
  };
}

async function deleteInChunks(
  sb: SupabaseClient,
  table: string,
  col: string,
  values: string[]
) {
  let deleted = 0;
  for (let i = 0; i < values.length; i += 100) {
    const chunk = values.slice(i, i + 100);
    if (!chunk.length) continue;
    const { error } = await sb.from(table).delete().in(col, chunk);
    if (error) {
      console.warn(`[purge] ${table}.${col} delete warning: ${error.message}`);
    } else {
      deleted += chunk.length;
    }
  }
  return deleted;
}

function sanitizeJsonValue(
  val: any,
  isDummyRef: (ref: unknown) => boolean,
  depth = 0
): any {
  if (depth > 8) return val;
  if (Array.isArray(val)) {
    return val.filter((item) => {
      if (!item || typeof item !== 'object') return true;
      const storeRef = item.storeId || item.store_id || item.slug;
      const email = item.email || item.customerEmail || item.customer_email || item.ownerEmail || item.userEmail;
      const orderNum = item.orderNumber || item.order_number;
      const orderId = item.orderId || item.order_id;
      const id = item.id;
      if (storeRef && isDummyRef(storeRef)) return false;
      if (email && TEST_EMAIL_RE.test(String(email))) return false;
      if (orderNum && /^ODR-2024-/i.test(String(orderNum))) return false;
      if (orderId && /^ord_test_/i.test(String(orderId))) return false;
      if (id && (/^ord_test_|^crm_test_/i.test(String(id)) || isDummyRef(id))) return false;
      return true;
    }).map((item) => (item && typeof item === 'object' ? sanitizeJsonValue(item, isDummyRef, depth + 1) : item));
  }
  if (val && typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (isDummyRef(k) || TEST_EMAIL_RE.test(k) || /^crm_test_|^ord_test_/i.test(k)) {
        continue;
      }
      if (v && typeof v === 'object') {
        out[k] = sanitizeJsonValue(v, isDummyRef, depth + 1);
      } else {
        out[k] = v;
      }
    }
    return out;
  }
  return val;
}

function purgeLocalDummyFiles(
  mode: PurgeMode,
  targetStoreIds: Set<string>,
  targetStoreSlugs: Set<string>
) {
  const root = process.cwd();
  const dataDir = path.join(root, 'data');
  const uploadsDir = path.join(root, 'public', 'uploads');
  const removedPaths: string[] = [];

  const isDummyRef = (ref: unknown) => {
    const val = String(ref || '').trim();
    const lower = val.toLowerCase();
    return (
      targetStoreIds.has(val) ||
      targetStoreSlugs.has(lower) ||
      SHOWCASE_STORE_SLUGS.has(lower) ||
      TEST_SLUG_RE.test(lower) ||
      TEST_STORE_ID_RE.test(val)
    );
  };

  if (fs.existsSync(dataDir)) {
    const preserveConfigs = new Set([
      'platform-plans-promos.json',
      'admin-escrow-config.json',
      'admin-auth-audit.json',
      'free-resources.json',
      'runtime-kv.json',
      'superadmin-auth.json',
    ]);
    for (const entry of fs.readdirSync(dataDir)) {
      const full = path.join(dataDir, entry);
      if (mode === 'full-clean') {
        if (preserveConfigs.has(entry)) continue;
        fs.rmSync(full, { recursive: true, force: true });
        removedPaths.push(`data/${entry}`);
        continue;
      }

      if (entry === 'blueprints' && fs.statSync(full).isDirectory()) {
        for (const bpFile of fs.readdirSync(full)) {
          const base = bpFile.replace(/\.json$/i, '');
          if (isDummyRef(base)) {
            fs.rmSync(path.join(full, bpFile), { force: true });
            removedPaths.push(`data/blueprints/${bpFile}`);
          }
        }
        continue;
      }

      const lower = entry.toLowerCase();
      const shouldRemove =
        lower === 'db.json' ||
        lower === 'saved-blueprint.json' ||
        lower.startsWith('crm-state-') ||
        lower.startsWith('orders-meta-') ||
        lower.startsWith('verify_') ||
        lower.startsWith('test-') ||
        lower.includes('artisancrafts') ||
        isDummyRef(lower.replace(/\.json$/, ''));

      if (shouldRemove) {
        fs.rmSync(full, { recursive: true, force: true });
        removedPaths.push(`data/${entry}`);
        continue;
      }

      if (entry.endsWith('.json') && !preserveConfigs.has(entry) && fs.statSync(full).isFile()) {
        try {
          const raw = JSON.parse(fs.readFileSync(full, 'utf8'));
          const cleaned = sanitizeJsonValue(raw, isDummyRef);
          const beforeStr = JSON.stringify(raw);
          const afterStr = JSON.stringify(cleaned);
          if (beforeStr !== afterStr) {
            fs.writeFileSync(full, JSON.stringify(cleaned, null, 2), 'utf8');
            removedPaths.push(`data/${entry} (sanitized)`);
          }
        } catch { }
      }
    }
  }

  const extraPaths = [
    uploadsDir,
    path.join(root, 'public', 'published'),
    path.join(root, 'published'),
  ];
  for (const dir of extraPaths) {
    if (!fs.existsSync(dir)) continue;
    const prefix = dir.endsWith(`${path.sep}uploads`)
      ? 'public/uploads'
      : dir.includes(`public${path.sep}published`)
        ? 'public/published'
        : 'published';
    for (const entry of fs.readdirSync(dir)) {
      if (entry === 'README.md') continue;
      const full = path.join(dir, entry);
      if (mode === 'full-clean') {
        fs.rmSync(full, { recursive: true, force: true });
        removedPaths.push(`${prefix}/${entry}`);
        continue;
      }
      const lower = entry.toLowerCase();
      if (
        SHOWCASE_STORE_SLUGS.has(lower) ||
        TEST_SLUG_RE.test(lower) ||
        TEST_STORE_ID_RE.test(lower) ||
        targetStoreIds.has(entry) ||
        targetStoreSlugs.has(lower) ||
        lower === 'products' ||
        lower === 'slips'
      ) {
        fs.rmSync(full, { recursive: true, force: true });
        removedPaths.push(`${prefix}/${entry}`);
      }
    }
  }

  return removedPaths;
}

async function purgePrismaSqlite(
  mode: PurgeMode,
  storeKeys: string[],
  orderIds: string[],
  buyerEmails: string[]
) {
  try {
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    if (mode === 'full-clean') {
      await prisma.orderItem.deleteMany({});
      await prisma.order.deleteMany({});
      await prisma.inventoryItem.deleteMany({});
      await prisma.product.deleteMany({});
      await prisma.buyerAddress.deleteMany({});
      await prisma.buyerAccount.deleteMany({});
      await prisma.blueprintRecord.deleteMany({});
      await prisma.publishedDeployment.deleteMany({});
      await prisma.storeMediaAsset.deleteMany({});
      await prisma.wishlistItem.deleteMany({});
      await prisma.customHtmlComponent.deleteMany({});
      await prisma.logisticsMethod.deleteMany({});
      await prisma.storeSettings.deleteMany({});
      await prisma.store.deleteMany({});
      console.log('[prisma-purge] full-clean completed');
    } else {
      const keys = Array.from(new Set([...storeKeys, ...Array.from(SHOWCASE_STORE_SLUGS)]));
      const allSqliteStores = await prisma.store.findMany({
        select: { id: true, slug: true, ownerEmail: true },
      });
      const matchedSqliteStoreKeys = allSqliteStores
        .filter((s) => isDummyStoreRow({ id: s.id, slug: s.slug, owner_email: s.ownerEmail }))
        .flatMap((s) => [s.id, s.slug]);

      const allSqliteSettings = await prisma.storeSettings.findMany({
        select: { storeId: true },
      });
      const allSqliteDeployments = await prisma.publishedDeployment.findMany({
        select: { storeId: true },
      });
      const allSqliteArtifacts = await (prisma as any).publishedArtifact?.findMany?.({
        select: { storeId: true },
      }).catch(() => [] as any[]);
      const allSqliteBlueprints = await prisma.blueprintRecord.findMany({
        select: { storeId: true },
      });
      const allSqliteProducts = await prisma.product.findMany({
        select: { id: true, storeId: true },
      });
      const allSqliteOrders = await prisma.order.findMany({
        select: { id: true, storeId: true, orderNumber: true, email: true },
      });

      const isDummyStoreStr = (v: string | null | undefined) => {
        const s = String(v || '').trim();
        const l = s.toLowerCase();
        return (
          keys.includes(s) ||
          SHOWCASE_STORE_SLUGS.has(l) ||
          TEST_SLUG_RE.test(l) ||
          TEST_STORE_ID_RE.test(s)
        );
      };

      const dummyKeys = Array.from(
        new Set([
          ...keys,
          ...matchedSqliteStoreKeys,
          ...allSqliteSettings.map((x) => x.storeId).filter(isDummyStoreStr),
          ...allSqliteDeployments.map((x) => x.storeId).filter(isDummyStoreStr),
          ...(allSqliteArtifacts || []).map((x: any) => x.storeId).filter(isDummyStoreStr),
          ...allSqliteBlueprints.map((x) => x.storeId).filter(isDummyStoreStr),
          ...allSqliteProducts.map((x) => x.storeId).filter(isDummyStoreStr),
          ...allSqliteOrders.map((x) => x.storeId).filter(isDummyStoreStr),
        ])
      );
      const dummyOrderIds = Array.from(
        new Set([
          ...orderIds,
          ...allSqliteOrders
            .filter(
              (o) =>
                isDummyStoreStr(o.storeId) ||
                /^ODR-2024-/i.test(String(o.orderNumber || '')) ||
                /^ord_test_|^ord_10\d+$/i.test(String(o.id || '')) ||
                TEST_EMAIL_RE.test(String(o.email || ''))
            )
            .map((o) => o.id),
        ])
      );

      if (dummyOrderIds.length) {
        await prisma.orderItem.deleteMany({ where: { orderId: { in: dummyOrderIds } } });
        await prisma.order.deleteMany({ where: { id: { in: dummyOrderIds } } });
      }
      if (dummyKeys.length) {
        await prisma.order.deleteMany({ where: { storeId: { in: dummyKeys } } });
        await prisma.product.deleteMany({ where: { storeId: { in: dummyKeys } } });
        await prisma.blueprintRecord.deleteMany({ where: { storeId: { in: dummyKeys } } });
        await prisma.publishedDeployment.deleteMany({ where: { storeId: { in: dummyKeys } } });
        await (prisma as any).publishedArtifact?.deleteMany?.({ where: { storeId: { in: dummyKeys } } }).catch(() => undefined);
        await prisma.storeMediaAsset.deleteMany({ where: { storeId: { in: dummyKeys } } });
        await prisma.storeSettings.deleteMany({ where: { storeId: { in: dummyKeys } } });
        await prisma.logisticsMethod.deleteMany({ where: { storeId: { in: dummyKeys } } });
        await prisma.customHtmlComponent.deleteMany({ where: { storeId: { in: dummyKeys } } });
        await prisma.store.deleteMany({
          where: { OR: [{ id: { in: dummyKeys } }, { slug: { in: dummyKeys } }] },
        });
      }
      if (buyerEmails.length) {
        await prisma.buyerAddress.deleteMany({ where: { customerEmail: { in: buyerEmails } } });
        await prisma.buyerAccount.deleteMany({ where: { email: { in: buyerEmails } } });
        await prisma.wishlistItem.deleteMany({ where: { userEmail: { in: buyerEmails } } });
      }
      console.log(`[prisma-purge] selective test/showcase purge completed (stores removed: ${matchedSqliteStoreKeys.length / 2}, orders removed: ${dummyOrderIds.length})`);
    }
    await prisma.$disconnect();
  } catch (err: any) {
    console.warn('[prisma-purge] skipped/warning:', err?.message || err);
  }
}

async function executePurge(sb: SupabaseClient, mode: PurgeMode) {
  const plan = await inspectDummyTargets(sb, mode);
  const storeIds = Array.from(
    new Set(plan.targetStores.map((s) => String(s.id)))
  );
  const storeSlugs = Array.from(
    new Set(plan.targetStores.map((s) => String(s.slug || '')))
  ).filter(Boolean);
  const storeKeys = Array.from(
    new Set([
      ...storeIds,
      ...storeSlugs,
      ...Array.from(SHOWCASE_STORE_SLUGS),
    ])
  );
  const orderIds = plan.targetOrders.map((o) => String(o.id));
  const productIds = plan.targetProducts.map((p) => String(p.id));
  const customerIds = plan.targetCustomers.map((c) => String(c.id));
  const ticketIds = plan.targetTickets.map((t) => String(t.id));
  const assetIds = plan.targetAssets.map((a) => String(a.id));
  const sellerIds = plan.targetSellers.map((s) => String(s.id));
  const buyerIds = plan.targetBuyers.map((b) => String(b.id));
  const buyerEmails = Array.from(
    new Set(plan.targetBuyers.map((b) => String(b.email || b.customer_email || '')))
  ).filter(Boolean);

  if (mode === 'full-clean') {
    const wipeOrder = [
      'collection_products',
      'collections',
      'order_items',
      'order_invoices',
      'order_tracking_events',
      'order_manifests',
      'orders',
      'products',
      'customer_reviews',
      'customer_tickets',
      'customer_warranties',
      'wallet_transactions',
      'customer_wallets',
      'customer_addresses',
      'sync_buyer_address',
      'wishlist_items',
      'customers',
      'buyer_accounts',
      'custom_html_components',
      'store_policies',
      'store_blueprints',
      'store_media_assets',
      'store_assets',
      'store_domains',
      'store_members',
      'store_settings',
      'store_themes',
      'published_artifacts',
      'published_deployments',
      'premium_memberships',
      'seller_kyc_profiles',
      'sellers',
      'stores',
      'admin_audit_logs',
    ];
    for (const table of wipeOrder) {
      const col =
        table === 'store_settings' ||
        table === 'store_blueprints' ||
        table === 'premium_memberships' ||
        table === 'seller_kyc_profiles'
          ? 'store_id'
          : 'id';
      const { error } = await sb.from(table).delete().neq(col, '__never__');
      if (error) {
        console.warn(`[full-clean] ${table} warning: ${error.message}`);
      } else {
        console.log(`[full-clean] cleared ${table}`);
      }
    }
  } else {
    const storeScopedTables = [
      'collections',
      'products',
      'customers',
      'customer_tickets',
      'store_assets',
      'store_media_assets',
      'store_domains',
      'store_members',
      'store_settings',
      'store_themes',
      'store_blueprints',
      'store_policies',
      'custom_html_components',
      'published_artifacts',
      'published_deployments',
      'premium_memberships',
      'seller_kyc_profiles',
      'order_manifests',
      'order_invoices',
      'order_tracking_events',
    ];

    if (orderIds.length) {
      await deleteInChunks(sb, 'order_items', 'order_id', orderIds);
      await deleteInChunks(sb, 'order_invoices', 'order_id', orderIds);
      await deleteInChunks(sb, 'order_tracking_events', 'order_id', orderIds);
      await deleteInChunks(sb, 'order_manifests', 'order_id', orderIds);
      await deleteInChunks(sb, 'orders', 'id', orderIds);
    }
    if (productIds.length) {
      await deleteInChunks(sb, 'collection_products', 'product_id', productIds);
      await deleteInChunks(sb, 'products', 'id', productIds);
    }
    if (customerIds.length) {
      await deleteInChunks(sb, 'customers', 'id', customerIds);
    }
    if (ticketIds.length) {
      await deleteInChunks(sb, 'customer_tickets', 'id', ticketIds);
    }
    if (assetIds.length) {
      await deleteInChunks(sb, 'store_assets', 'id', assetIds);
    }

    if (storeKeys.length) {
      for (const tbl of storeScopedTables) {
        await deleteInChunks(sb, tbl, 'store_id', storeKeys);
      }
      await deleteInChunks(sb, 'orders', 'store_id', storeKeys);
    }

    if (buyerEmails.length) {
      await deleteInChunks(sb, 'customer_addresses', 'customer_email', buyerEmails);
      await deleteInChunks(sb, 'sync_buyer_address', 'customer_email', buyerEmails);
      await deleteInChunks(sb, 'wishlist_items', 'user_email', buyerEmails);
    }

    if (sellerIds.length) {
      await deleteInChunks(sb, 'sellers', 'id', sellerIds);
    }
    if (buyerIds.length) {
      await deleteInChunks(sb, 'buyer_accounts', 'id', buyerIds);
    }
    if (storeIds.length) {
      await deleteInChunks(sb, 'stores', 'id', storeIds);
    }
  }

  for (const [bucket, files] of Object.entries(plan.bucketTargets)) {
    for (let i = 0; i < files.length; i += 100) {
      const chunk = files.slice(i, i + 100);
      if (!chunk.length) continue;
      const { error } = await sb.storage.from(bucket).remove(chunk);
      if (error) {
        console.warn(`[storage-purge] ${bucket}: ${error.message}`);
      } else {
        console.log(`[storage-purge] ${bucket}: removed ${chunk.length} files`);
      }
    }
  }

  const localRemoved = purgeLocalDummyFiles(
    mode,
    new Set(storeIds),
    new Set(storeSlugs.map((s) => s.toLowerCase()))
  );
  console.log(`[local-purge] removed ${localRemoved.length} entries:`, localRemoved);
  await purgePrismaSqlite(mode, storeKeys, orderIds, buyerEmails);
}

async function main() {
  const { verifyOnly, confirm, mode } = parseArgs();
  const sb = getSupabaseAdmin();
  const schema = await verifySchemas(sb);

  console.log('=== SUPABASE SCHEMA VERIFICATION ===');
  console.log(
    `Tables: ${schema.presentTables.length}/${REQUIRED_TABLES.length} present, ${schema.missingTables.length} missing`
  );
  if (schema.missingTables.length) {
    console.log('Missing tables:');
    for (const m of schema.missingTables) {
      console.log(`  - ${m.table}: ${m.error}`);
    }
  }
  console.log(
    `Buckets: ${schema.presentBuckets.length}/${REQUIRED_BUCKETS.length} present, ${schema.missingBuckets.length} missing`
  );
  if (schema.missingBuckets.length) {
    console.log('Missing buckets:', schema.missingBuckets.join(', '));
  }

  if (verifyOnly) {
    process.exit(
      schema.missingTables.length || schema.missingBuckets.length ? 2 : 0
    );
  }

  if (schema.missingTables.length || schema.missingBuckets.length) {
    console.error(
      '\nREFUSING PURGE: Create all missing schemas/buckets first using migrations/999_complete_supabase_schema_and_storage.sql!'
    );
    process.exit(2);
  }

  if (!confirm) {
    const plan = await inspectDummyTargets(sb, mode);
    console.log(`\n=== DRY-RUN PURGE PREVIEW (mode=${mode}) ===`);
    console.log('Current live counts:', plan.allCounts);
    console.log(
      `Would delete: stores=${plan.targetStores.length}, sellers=${plan.targetSellers.length}, buyers=${plan.targetBuyers.length}, orders=${plan.targetOrders.length}, products=${plan.targetProducts.length}, customers=${plan.targetCustomers.length}, tickets=${plan.targetTickets.length}, assets=${plan.targetAssets.length}`
    );
    console.log(
      'Kept stores:',
      plan.keptStores.map((s) => `${s.slug} (${s.owner_email || s.id})`)
    );
    console.log(
      'Kept buyers:',
      plan.keptBuyers.map((b) => `${b.email || b.customer_email || b.id}`)
    );
    console.log('Asset storeIds sample:', plan.assetStoreSample);
    for (const [bucket, files] of Object.entries(plan.bucketTargets)) {
      console.log(`Would delete from storage/${bucket}: ${files.length} objects`);
    }
    console.log('\nRe-run with --confirm to execute deletion.');
    process.exit(0);
  }

  await executePurge(sb, mode);
  console.log('\nPurge complete.');
}

main().catch((err) => {
  console.error('[verify-and-purge] Fatal:', err);
  process.exit(1);
});
