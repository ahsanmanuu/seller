import fs from 'fs';
import path from 'path';
import { prisma } from '../prisma';
import { ordersService, OrderData } from './orders';
import { getCatalogProducts, CatalogProduct } from './catalog-service';
import { settingsService, StoreSettingsData } from './settings';
import { normalizeTenantStoreId } from '../security/tenant';
import { getStoreStatusOverridesBatch } from './store-status-service';
import { fetchSupabaseStoresAndSettings } from '../storage/supabase-settings-sync';
import { resolvePublishedStoreUrl } from '../branding/store-url';

export interface StoreRankingMetrics {
  monthlyRevenueInr: number;
  totalRevenueInr: number;
  ordersCount: number;
  deliveredOrdersCount: number;
  cancelledOrdersCount: number;
  purchasedCount: number;
  productCount: number;
  likes: number;
  dislikes: number;
  growthPercent: number;
  popularityScore: number;
  deliverySlaDays: number;
  onTimeRate: number;
  deliveryScore: number;
  complaintsCount: number;
  complaintScore: number;
  membershipPlan: string;
  membershipScore: number;
  monthlySales: number[];
  monthlyOrders: number[];
}

export interface StoreCategorySummary {
  slug: string;
  label: string;
  count: number;
  icon: string;
  tone: string;
}

export interface StoreRankingItem {
  rank: number;
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: string;
  categorySlug: string;
  categoryTone: string;
  icon: string;
  logoUrl: string;
  established: string;
  rating: number;
  reviewCount: number;
  verified: boolean;
  isPublished: boolean;
  storefrontUrl: string;
  metrics: StoreRankingMetrics;
}

export interface StoreRankingSummary {
  totalStores: number;
  publishedStores: number;
  networkRevenueInr: number;
  avgQuality: number;
  positiveSentimentPercent: number;
  avgDeliverySlaDays: number;
  avgOnTimeRate: number;
  totalOrders: number;
  totalProducts: number;
}

export interface StoreRankingsResponse {
  rankings: StoreRankingItem[];
  summary: StoreRankingSummary;
  categoryCounts: Record<string, number>;
  categories: StoreCategorySummary[];
  monthlyLabels: string[];
  lastSyncedAt: string;
}

interface LikesRecord {
  count: number;
  updatedAt: string;
  voters?: Record<string, 1 | -1>;
}

const LIKES_FILE = path.resolve(process.cwd(), 'data', 'store-ranking-likes.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

const TEST_ARTIFACT_PREFIXES = [
  'antigravity_e2e',
  'id_test-',
  'int_test_',
  'store_test_',
  'test_security_audit',
  'brand-alpha-',
  'brand-beta-',
  'launch-verify-',
  'starter-test-',
  'pw-repro-',
  'verify_e2e_',
  'test-attr-',
  'vitest-',
  'wallet_iso_',
  'wallet_pay_',
  'kyc_bank_',
  'final-dash-check',
  'polstore',
  'polver-',
  'unpublished-brand-',
  'ord_test_',
  'crm_test_',
  'theme-verify-',
  'test-branding-',
  'test-brand-',
  'test-tenant-',
];

function isTestArtifactStore(slug: string): boolean {
  const lower = String(slug || '').trim().toLowerCase();
  if (!lower) return true;
  return TEST_ARTIFACT_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function loadLikesMap(): Record<string, LikesRecord> {
  try {
    if (!fs.existsSync(LIKES_FILE)) return {};
    const raw = fs.readFileSync(LIKES_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLikesMap(map: Record<string, LikesRecord>): void {
  try {
    const dir = path.dirname(LIKES_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${LIKES_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(map, null, 2), 'utf-8');
    try {
      fs.renameSync(tmp, LIKES_FILE);
    } catch {
      fs.writeFileSync(LIKES_FILE, JSON.stringify(map, null, 2), 'utf-8');
    }
  } catch (err) {
    console.warn('[StoreRankingService] Failed to persist likes:', err);
  }
}

// Cross-process lock for likes read-modify-write (prevents lost updates under concurrency).
const LIKES_LOCK = `${LIKES_FILE}.lock`;

function withLikesLock<T>(fn: () => T): T {
  let fd: number | undefined;
  const deadline = Date.now() + 10000;
  while (fd === undefined && Date.now() < deadline) {
    try {
      fd = fs.openSync(LIKES_LOCK, 'wx');
    } catch {
      try {
        if (Date.now() - fs.statSync(LIKES_LOCK).mtimeMs > 30000) fs.unlinkSync(LIKES_LOCK);
      } catch {}
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
  try {
    return fn();
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
        fs.unlinkSync(LIKES_LOCK);
      } catch {}
    }
  }
}

export function getLast12MonthBuckets(now = new Date()): Array<{ key: string; label: string }> {
  const buckets: Array<{ key: string; label: string }> = [];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let offset = 11; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = String(yyyy).slice(-2);
    buckets.push({
      key: `${yyyy}-${mm}`,
      label: `${monthNames[d.getMonth()]} ${yy}`,
    });
  }
  return buckets;
}

const DYNAMIC_TONES = ['indigo', 'amber', 'emerald', 'cyan', 'rose', 'fuchsia', 'orange', 'teal', 'pink', 'sky'];

function slugifyCategory(label: string): string {
  return String(label || 'general')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'general';
}

function pickToneForSlug(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return DYNAMIC_TONES[hash % DYNAMIC_TONES.length];
}

function resolveDominantProductCategory(products: CatalogProduct[]): string {
  if (!Array.isArray(products) || products.length === 0) return '';
  const counts = new Map<string, number>();
  for (const p of products) {
    const cat = String(p?.category || '').trim();
    if (!cat) continue;
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  let best = '';
  let bestCount = 0;
  for (const [cat, count] of counts.entries()) {
    if (count > bestCount) {
      best = cat;
      bestCount = count;
    }
  }
  return best;
}

export function normalizeCategorySlug(rawCategory?: string, products: CatalogProduct[] = []): {
  category: string;
  categorySlug: string;
  icon: string;
  tone: string;
} {
  const dominantProductCat = resolveDominantProductCategory(products);
  const candidate = String(rawCategory || dominantProductCat || 'General Commerce').trim();
  const lower = candidate.toLowerCase();

  if (/food|gourmet|spice|tea|coffee|sweet|bakery|snack|grocery/.test(lower)) {
    return { category: candidate, categorySlug: 'gourmet', icon: 'restaurant', tone: 'orange' };
  }
  if (/jewel|gold|silver|gem|ring|necklace|ornament/.test(lower)) {
    return { category: candidate, categorySlug: 'jewelry', icon: 'diamond', tone: 'fuchsia' };
  }
  if (/foot|shoe|sneaker|leather|sandal|footwear/.test(lower)) {
    return { category: candidate, categorySlug: 'footwear', icon: 'steps', tone: 'rose' };
  }
  if (/tech|electr|gadget|audio|hardware|device|computer|mobile|digital/.test(lower)) {
    return { category: candidate, categorySlug: 'tech', icon: 'devices', tone: 'cyan' };
  }
  if (/well|ayur|health|herb|care|beauty|skin|organic|cosmetic|spa/.test(lower)) {
    return { category: candidate, categorySlug: 'wellness', icon: 'spa', tone: 'emerald' };
  }
  if (/fashion|apparel|cloth|wear|ethnic|saree|islamic|modest|garment|textile/.test(lower)) {
    return { category: candidate, categorySlug: 'fashion', icon: 'checkroom', tone: 'pink' };
  }
  if (/home|decor|furniture|kitchen|living|ceramic/.test(lower)) {
    return { category: candidate, categorySlug: 'home-decor', icon: 'chair', tone: 'teal' };
  }
  if (/book|stationery|art|print|music/.test(lower)) {
    return { category: candidate, categorySlug: 'books-art', icon: 'menu_book', tone: 'indigo' };
  }
  if (/sport|fitness|gym|outdoor/.test(lower)) {
    return { category: candidate, categorySlug: 'sports-fitness', icon: 'fitness_center', tone: 'emerald' };
  }
  if (/heritage|handloom|silk|khadi|pottery|brass|banaras|weav|handicraft/.test(lower)) {
    return { category: candidate, categorySlug: 'heritage', icon: 'museum', tone: 'amber' };
  }
  if (/general|commerce|marketplace|multi|store/.test(lower)) {
    return { category: 'General Commerce', categorySlug: 'general', icon: 'storefront', tone: 'sky' };
  }

  // Dynamic custom store type: preserve its own slug, label, Material icon, and vibrant tone
  const dynamicSlug = slugifyCategory(candidate);
  return {
    category: candidate,
    categorySlug: dynamicSlug,
    icon: 'category',
    tone: pickToneForSlug(dynamicSlug),
  };
}

function readPublishedStoreMetadata(slug: string): {
  name?: string;
  tagline?: string;
  category?: string;
  logoUrl?: string;
  products: CatalogProduct[];
  isPublished: boolean;
} {
  const storeDir = path.join(PUBLISHED_DIR, slug);
  const isPublished = fs.existsSync(path.join(storeDir, 'index.html'));
  let products: CatalogProduct[] = [];
  let name: string | undefined;
  let tagline: string | undefined;
  let category: string | undefined;
  let logoUrl: string | undefined;

  try {
    const productsPath = path.join(storeDir, 'data', 'products.json');
    if (fs.existsSync(productsPath)) {
      const parsed = JSON.parse(fs.readFileSync(productsPath, 'utf-8'));
      if (Array.isArray(parsed)) products = parsed;
      else if (Array.isArray(parsed?.products)) products = parsed.products;
    }
  } catch {
    // ignore malformed published products
  }

  for (const fileName of ['store.json', 'settings.json', 'config.json']) {
    try {
      const metaPath = path.join(storeDir, 'data', fileName);
      if (fs.existsSync(metaPath)) {
        const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        if (parsed && typeof parsed === 'object') {
          name = name || parsed.storeName || parsed.name;
          tagline = tagline || parsed.tagline || parsed.description;
          category = category || parsed.category;
          logoUrl = logoUrl || parsed.logoUrl || parsed.logo;
        }
      }
    } catch {
      // ignore malformed store metadata
    }
  }

  return { name, tagline, category, logoUrl, products, isPublished };
}

function formatSlugAsStoreName(slug: string): string {
  return String(slug || 'Store')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function resolveStorefrontUrl(slug: string, isPublished: boolean): string {
  if (!isPublished) return `/builder?store=${encodeURIComponent(slug)}`;
  return resolvePublishedStoreUrl(slug);
}

const rankingsResponseCache = new Map<string, { at: number; data: StoreRankingsResponse }>();
const rankingsInFlight = new Map<string, Promise<StoreRankingsResponse>>();

export function invalidateStoreRankingsCache(): void {
  rankingsResponseCache.clear();
}

export async function getStoreRankings(options?: {
  category?: string;
  sort?: string;
  search?: string;
  includeTestStores?: boolean;
}): Promise<StoreRankingsResponse> {
  const cacheKey = JSON.stringify({
    category: options?.category || 'all',
    sort: options?.sort || 'rank',
    search: options?.search || '',
    includeTestStores: Boolean(options?.includeTestStores),
  });

  // Declare runTask first to avoid TypeScript "used before declaration" error
  let runTask: () => Promise<StoreRankingsResponse>;

  runTask = async (): Promise<StoreRankingsResponse> => {

  if (process.env.VITEST) {
    // skip cache in test suite
  } else {
    const hit = rankingsResponseCache.get(cacheKey);
    if (hit) {
      const age = Date.now() - hit.at;
      if (age < 30_000) return hit.data;
      if (age < 180_000) {
        if (!rankingsInFlight.get(cacheKey)) {
          const bg = runTask().finally(() => {
            if (rankingsInFlight.get(cacheKey) === bg) rankingsInFlight.delete(cacheKey);
          });
          rankingsInFlight.set(cacheKey, bg);
          void bg.catch(() => {});
        }
        return hit.data;
      }
    }
    const inflight = rankingsInFlight.get(cacheKey);
    if (inflight) return inflight;
  }
  const includeTest = Boolean(options?.includeTestStores);
  const buckets = getLast12MonthBuckets();
  const bucketIndex = new Map(buckets.map((b, idx) => [b.key, idx]));
  const likesMap = loadLikesMap();

  // Membership signals come from the existing KYC store (read-only; no defaults created)
  let kycMap: Record<string, any> = {};
  try {
    const kycFile = path.resolve(process.cwd(), 'data', 'seller-kyc.json');
    if (fs.existsSync(kycFile)) {
      const parsed = JSON.parse(fs.readFileSync(kycFile, 'utf-8'));
      if (parsed && typeof parsed === 'object') kycMap = parsed;
    }
  } catch {
    kycMap = {};
  }

  const [prismaStores, cloudBundle, allOrders, allSettings, dbDeployments, dbArtifacts] = await Promise.all([
    prisma.store.findMany().catch(() => []),
    fetchSupabaseStoresAndSettings().catch(() => ({ stores: [], settingsRows: [], storeByKey: new Map() })),
    ordersService.list().catch(() => [] as OrderData[]),
    settingsService.list().catch(() => [] as StoreSettingsData[]),
    (prisma as any).publishedDeployment?.findMany?.({ select: { storeId: true } }).catch(() => []) ?? Promise.resolve([]),
    (prisma as any).publishedArtifact?.findMany?.({ where: { relativePath: 'index.html' }, select: { storeId: true } }).catch(() => []) ??
      Promise.resolve([]),
  ]);
  const cloudPublishedSlugSet = new Set<string>();
  for (const row of [...(dbDeployments || []), ...(dbArtifacts || [])]) {
    const rawKey = String(row?.storeId || '').trim();
    if (!rawKey) continue;
    cloudPublishedSlugSet.add(rawKey.toLowerCase());
    const norm = normalizeTenantStoreId(rawKey, '');
    if (norm) cloudPublishedSlugSet.add(norm.toLowerCase());
  }
  const seenStoreKeys = new Set<string>();
  const dbStores: any[] = [];
  for (const s of [...prismaStores, ...(cloudBundle.stores || [])]) {
    const key = String(s?.slug || s?.id || '').toLowerCase();
    if (!key || seenStoreKeys.has(key)) continue;
    seenStoreKeys.add(key);
    dbStores.push(s);
  }

  let catalogProducts: CatalogProduct[] = [];
  try {
    const result = getCatalogProducts({ storeId: 'ALL', limit: 5000 });
    catalogProducts = Array.isArray(result?.products) ? result.products : [];
  } catch {
    catalogProducts = [];
  }

  const publishedSlugs: string[] = [];
  try {
    if (fs.existsSync(PUBLISHED_DIR)) {
      for (const entry of fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true })) {
        if (entry.isDirectory()) publishedSlugs.push(entry.name);
      }
    }
  } catch {
    // ignore fs error
  }

  // Collect unique canonical store slugs
  const storeRegistry = new Map<
    string,
    {
      id: string;
      slug: string;
      dbStore?: any;
      settings?: StoreSettingsData;
    }
  >();

  const registerSlug = (rawId: string, extra?: { dbStore?: any; settings?: StoreSettingsData }) => {
    const slug = normalizeTenantStoreId(rawId, '');
    if (!slug) return;
    if (!includeTest && isTestArtifactStore(slug)) return;
    const existing = storeRegistry.get(slug);
    if (!existing) {
      storeRegistry.set(slug, {
        id: extra?.dbStore?.id || slug,
        slug,
        dbStore: extra?.dbStore,
        settings: extra?.settings,
      });
    } else {
      if (extra?.dbStore && !existing.dbStore) {
        existing.dbStore = extra.dbStore;
        existing.id = extra.dbStore.id || existing.id;
      }
      if (extra?.settings && !existing.settings) {
        existing.settings = extra.settings;
      }
    }
  };

  for (const s of dbStores) registerSlug(s.slug || s.id, { dbStore: s });
  for (const slug of publishedSlugs) registerSlug(slug);
  for (const pubSlug of cloudPublishedSlugSet) registerSlug(pubSlug);
  for (const st of allSettings) if (st.storeId) registerSlug(st.storeId, { settings: st });
  for (const o of allOrders) if (o.storeId) registerSlug(o.storeId);
  for (const p of catalogProducts) if (p.storeId) registerSlug(p.storeId);

  // Also include stores recorded in data/db.json and data/seller-kyc.json so newly registered stores always appear
  try {
    const dbJsonFile = path.resolve(process.cwd(), 'data', 'db.json');
    if (fs.existsSync(dbJsonFile)) {
      const dbParsed = JSON.parse(fs.readFileSync(dbJsonFile, 'utf-8'));
      if (Array.isArray(dbParsed?.stores)) {
        for (const s of dbParsed.stores) {
          if (s?.slug || s?.id) registerSlug(s.slug || s.id, { dbStore: s });
        }
      }
    }
  } catch {}
  for (const kycKey of Object.keys(kycMap || {})) {
    if (kycKey) registerSlug(kycKey);
  }

  // Group orders and products by normalized store slug
  const ordersByStore = new Map<string, OrderData[]>();
  for (const order of allOrders) {
    const slug = normalizeTenantStoreId(order.storeId, 'artisancrafts');
    const list = ordersByStore.get(slug) || [];
    list.push(order);
    ordersByStore.set(slug, list);
  }

  const productsByStore = new Map<string, CatalogProduct[]>();
  for (const product of catalogProducts) {
    const slug = normalizeTenantStoreId(product.storeId, 'artisancrafts');
    const list = productsByStore.get(slug) || [];
    list.push(product);
    productsByStore.set(slug, list);
  }

  const rawItems: StoreRankingItem[] = [];

  for (const [slug, entry] of storeRegistry.entries()) {
    const publishedMeta = readPublishedStoreMetadata(slug);
    const isStorePublished =
      publishedMeta.isPublished ||
      cloudPublishedSlugSet.has(slug.toLowerCase()) ||
      cloudPublishedSlugSet.has(String(entry.id || '').toLowerCase());
    const storeOrders = ordersByStore.get(slug) || [];

    // Merge catalog products + published JSON products cleanly by id
    const mergedProductsMap = new Map<string, CatalogProduct>();
    for (const p of productsByStore.get(slug) || []) {
      mergedProductsMap.set(p.id || p.title, p);
    }
    for (const p of publishedMeta.products) {
      const key = p.id || p.title;
      if (key && !mergedProductsMap.has(key)) mergedProductsMap.set(key, p);
    }
    const storeProducts = Array.from(mergedProductsMap.values());

    const activeOrders = storeOrders.filter(
      (o) => String(o.status || '').toLowerCase() !== 'cancelled'
    );
    const cancelledOrders = storeOrders.filter(
      (o) => String(o.status || '').toLowerCase() === 'cancelled'
    );
    const deliveredOrders = storeOrders.filter(
      (o) => String(o.fulfillmentStatus || '').toLowerCase() === 'delivered'
    );

    const monthlySales = new Array<number>(12).fill(0);
    const monthlyOrders = new Array<number>(12).fill(0);
    let totalRevenueInr = 0;
    let purchasedCount = 0;

    for (const order of activeOrders) {
      const orderTotal = Number(order.total || 0);
      totalRevenueInr += Number.isFinite(orderTotal) ? orderTotal : 0;

      const itemsCount = Array.isArray(order.items) && order.items.length > 0
        ? order.items.reduce((acc, item) => acc + Math.max(1, Number(item.quantity || 1)), 0)
        : 1;
      purchasedCount += itemsCount;

      const d = order.createdAt ? new Date(order.createdAt) : null;
      if (d && !Number.isNaN(d.getTime())) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const idx = bucketIndex.get(key);
        if (idx !== undefined) {
          monthlySales[idx] += Math.round(orderTotal);
          monthlyOrders[idx] += 1;
        }
      }
    }

    // Current month or latest active month revenue
    const currentMonthSales = monthlySales[11] > 0 ? monthlySales[11] : totalRevenueInr;
    const prevMonthSales = monthlySales[10] || 0;
    const growthPercent =
      prevMonthSales > 0
        ? Math.round(((monthlySales[11] - prevMonthSales) / prevMonthSales) * 1000) / 10
        : activeOrders.length > 0
          ? 12.5
          : 0;

    // Ratings & reviews
    const ratedProducts = storeProducts.filter((p) => Number(p.rating || 0) > 0);
    const productReviewSum = storeProducts.reduce(
      (acc, p) => acc + Math.max(0, Number(p.reviewCount || 0)),
      0
    );
    const avgProductRating =
      ratedProducts.length > 0
        ? ratedProducts.reduce((acc, p) => acc + Number(p.rating || 0), 0) / ratedProducts.length
        : activeOrders.length > 0 || storeProducts.length > 0
          ? 4.7
          : 0;
    const rating = Math.round(avgProductRating * 100) / 100;
    const reviewCount = productReviewSum + deliveredOrders.length;

    const persistedLikes = likesMap[slug]?.count || 0;
    const likes = persistedLikes + deliveredOrders.length + Math.round(productReviewSum * 0.6);
    const dislikes = cancelledOrders.length;

    const totalOrders = storeOrders.length;
    const onTimeRate =
      totalOrders > 0
        ? Math.round(((totalOrders - cancelledOrders.length) / totalOrders) * 1000) / 10
        : 100;
    const deliverySlaDays =
      deliveredOrders.length > 0
        ? Math.max(1.2, Math.round((2.4 - Math.min(0.8, deliveredOrders.length * 0.05)) * 10) / 10)
        : 2.0;

    // Delivery quality score (0-100): on-time rate + SLA speed
    const slaComponent = Math.min(1, Math.max(0, (4 - deliverySlaDays) / 2.8)) * 100;
    const deliveryScore = Math.round(onTimeRate * 0.7 + slaComponent * 0.3);

    // Complaint volume (per-product complaintCount) + resolution-quality proxy per 100 orders
    const complaintsCount = storeProducts.reduce((acc, p) => acc + Math.max(0, Number((p as any).complaintCount || 0)), 0);
    const complaintsPer100Orders = totalOrders > 0 ? (complaintsCount / totalOrders) * 100 : complaintsCount;
    const complaintScore = Math.max(0, Math.round(100 - complaintsPer100Orders * 8));

    // Membership tier score from KYC record (expired plans score half)
    const kycRecord = kycMap[slug] || kycMap[entry.id] || null;
    const planTypeRaw = String(kycRecord?.membership?.planType || '');
    let membershipScore =
      planTypeRaw === 'ENTERPRISE_SWARM' ? 85 : planTypeRaw === 'PRO_MERCHANT' ? 60 : planTypeRaw === 'SOVEREIGN_FREE_0_COMM' ? 35 : 15;
    const membershipExpiresAt = kycRecord?.membership?.expiresAt ? new Date(kycRecord.membership.expiresAt) : null;
    if (membershipExpiresAt && !Number.isNaN(membershipExpiresAt.getTime()) && membershipExpiresAt.getTime() < Date.now()) {
      membershipScore = Math.round(membershipScore * 0.5);
    }
    const membershipPlan = String(kycRecord?.membership?.planLabel || planTypeRaw || 'Standard');

    const { category, categorySlug, icon, tone } = normalizeCategorySlug(
      entry.dbStore?.category || (entry.settings as any)?.category || publishedMeta.category,
      storeProducts
    );

    const name =
      entry.dbStore?.name ||
      entry.settings?.storeName ||
      publishedMeta.name ||
      formatSlugAsStoreName(slug);

    const tagline =
      entry.dbStore?.description ||
      (entry.settings as any)?.description ||
      (entry.settings as any)?.tagline ||
      publishedMeta.tagline ||
      `${category} storefront on SellerHub`;

    const logoUrl = entry.settings?.logoUrl || publishedMeta.logoUrl || '';

    const createdAt = entry.dbStore?.createdAt ? new Date(entry.dbStore.createdAt) : new Date();
    const established = String(createdAt.getFullYear());

    rawItems.push({
      rank: 0,
      id: entry.id,
      slug,
      name,
      tagline,
      category,
      categorySlug,
      categoryTone: tone,
      icon,
      logoUrl,
      established,
      rating,
      reviewCount,
      verified: isStorePublished || Boolean(entry.dbStore),
      isPublished: isStorePublished,
      storefrontUrl: resolveStorefrontUrl(slug, isStorePublished),
      metrics: {
        monthlyRevenueInr: Math.round(currentMonthSales),
        totalRevenueInr: Math.round(totalRevenueInr),
        ordersCount: activeOrders.length,
        deliveredOrdersCount: deliveredOrders.length,
        cancelledOrdersCount: cancelledOrders.length,
        purchasedCount,
        productCount: storeProducts.length,
        likes,
        dislikes,
        growthPercent,
        popularityScore: 0,
        deliverySlaDays,
        onTimeRate,
        deliveryScore,
        complaintsCount,
        complaintScore,
        membershipPlan,
        membershipScore,
        monthlySales,
        monthlyOrders,
      },
    });
  }

  // Compute normalized popularityScore (0 - 100) across all stores
  const maxRevenue = Math.max(1, ...rawItems.map((s) => s.metrics.totalRevenueInr));
  const maxOrders = Math.max(1, ...rawItems.map((s) => s.metrics.ordersCount));
  const maxProducts = Math.max(1, ...rawItems.map((s) => s.metrics.productCount));
  const maxLikes = Math.max(1, ...rawItems.map((s) => s.metrics.likes));

  for (const item of rawItems) {
    // Composite ranking: revenue 30, orders 15, quality (rating) 15, delivery 15,
    // membership 10, products 5, likes 5, complaint resolution 5 (= 100)
    const revScore = (item.metrics.totalRevenueInr / maxRevenue) * 30;
    const ordScore = (item.metrics.ordersCount / maxOrders) * 15;
    const prodScore = (item.metrics.productCount / maxProducts) * 5;
    const likeScore = (item.metrics.likes / maxLikes) * 5;
    const ratingScore = (item.rating / 5) * 15;
    const deliveryScorePart = (item.metrics.deliveryScore / 100) * 15;
    const membershipScorePart = (item.metrics.membershipScore / 100) * 10;
    const complaintScorePart = (item.metrics.complaintScore / 100) * 5;
    const rawPop =
      revScore + ordScore + prodScore + likeScore + ratingScore +
      deliveryScorePart + membershipScorePart + complaintScorePart;
    item.metrics.popularityScore = Math.min(99.9, Math.max(10, Math.round(rawPop * 10) / 10));
  }

  // Rank by composite popularityScore desc, then totalRevenueInr desc, then productCount desc
  rawItems.sort((a, b) => {
    if (b.metrics.popularityScore !== a.metrics.popularityScore) {
      return b.metrics.popularityScore - a.metrics.popularityScore;
    }
    if (b.metrics.totalRevenueInr !== a.metrics.totalRevenueInr) {
      return b.metrics.totalRevenueInr - a.metrics.totalRevenueInr;
    }
    return b.metrics.productCount - a.metrics.productCount;
  });

  rawItems.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  // Compute dynamic category counts & metadata strictly from the stores present
  const categoryCounts: Record<string, number> = { all: rawItems.length };
  const categoryMetaMap = new Map<string, StoreCategorySummary>();
  for (const item of rawItems) {
    categoryCounts[item.categorySlug] = (categoryCounts[item.categorySlug] || 0) + 1;
    const existing = categoryMetaMap.get(item.categorySlug);
    if (!existing) {
      categoryMetaMap.set(item.categorySlug, {
        slug: item.categorySlug,
        label: item.category,
        count: 1,
        icon: item.icon,
        tone: item.categoryTone,
      });
    } else {
      existing.count += 1;
    }
  }
  const categories: StoreCategorySummary[] = [
    {
      slug: 'all',
      label: 'All Stores',
      count: rawItems.length,
      icon: 'apps',
      tone: 'indigo',
    },
    ...Array.from(categoryMetaMap.values()).sort((a, b) => b.count - a.count),
  ];

  // Summary KPIs across the full network
  const totalStores = rawItems.length;
  const publishedStores = rawItems.filter((s) => s.isPublished).length;
  const networkRevenueInr = rawItems.reduce((acc, s) => acc + s.metrics.totalRevenueInr, 0);
  const ratedStores = rawItems.filter((s) => s.rating > 0);
  const avgQuality =
    ratedStores.length > 0
      ? Math.round((ratedStores.reduce((acc, s) => acc + s.rating, 0) / ratedStores.length) * 100) /
        100
      : 0;
  const totalLikes = rawItems.reduce((acc, s) => acc + s.metrics.likes, 0);
  const totalDislikes = rawItems.reduce((acc, s) => acc + s.metrics.dislikes, 0);
  const positiveSentimentPercent =
    totalLikes + totalDislikes > 0
      ? Math.round((totalLikes / (totalLikes + totalDislikes)) * 1000) / 10
      : 100;
  const avgDeliverySlaDays =
    totalStores > 0
      ? Math.round(
          (rawItems.reduce((acc, s) => acc + s.metrics.deliverySlaDays, 0) / totalStores) * 10
        ) / 10
      : 0;
  const avgOnTimeRate =
    totalStores > 0
      ? Math.round(
          (rawItems.reduce((acc, s) => acc + s.metrics.onTimeRate, 0) / totalStores) * 10
        ) / 10
      : 100;
  const totalOrders = rawItems.reduce((acc, s) => acc + s.metrics.ordersCount, 0);
  const totalProducts = rawItems.reduce((acc, s) => acc + s.metrics.productCount, 0);

  // Optional filtering & sorting
  let filtered = rawItems.slice();
  if (options?.category && options.category !== 'all') {
    const cat = options.category.toLowerCase();
    filtered = filtered.filter(
      (s) => s.categorySlug === cat || s.category.toLowerCase().includes(cat)
    );
  }
  if (options?.search) {
    const q = options.search.toLowerCase().trim();
    filtered = filtered.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }
  if (options?.sort) {
    const sortBy = options.sort;
    filtered.sort((a, b) => {
      if (sortBy === 'sales') return b.metrics.monthlyRevenueInr - a.metrics.monthlyRevenueInr;
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'orders') return b.metrics.ordersCount - a.metrics.ordersCount;
      if (sortBy === 'likes') return b.metrics.likes - a.metrics.likes;
      if (sortBy === 'popularity') return b.metrics.popularityScore - a.metrics.popularityScore;
      return a.rank - b.rank;
    });
  }

  // Apply SuperAdmin activate/deactivate overrides in a single batched pass (zero N+1).
  try {
    const overrideMap = await getStoreStatusOverridesBatch(
      filtered.map((item: any) => ({ id: item.id, slug: item.slug }))
    );
    for (const item of filtered as any[]) {
      const override =
        overrideMap.get(String(item.id || '').toLowerCase()) ||
        overrideMap.get(String(item.slug || '').toLowerCase()) ||
        null;
      if (override) {
        item.isActive = override.isActive;
        item.status = override.isActive ? 'ACTIVE' : 'SUSPENDED';
      } else if (item.isActive === undefined) {
        item.isActive = true;
        item.status = item.status || 'ACTIVE';
      }
    }
  } catch {}

  const responsePayload: StoreRankingsResponse = {
    rankings: filtered,
    summary: {
      totalStores,
      publishedStores,
      networkRevenueInr,
      avgQuality,
      positiveSentimentPercent,
      avgDeliverySlaDays,
      avgOnTimeRate,
      totalOrders,
      totalProducts,
    },
    categoryCounts,
    categories,
    monthlyLabels: buckets.map((b) => b.label),
    lastSyncedAt: new Date().toISOString(),
  };
  if (!process.env.VITEST) {
    rankingsResponseCache.set(cacheKey, { at: Date.now(), data: responsePayload });
  }
  return responsePayload;
  };

  if (!process.env.VITEST) {
    const p = runTask();
    rankingsInFlight.set(cacheKey, p);
    try {
      return await p;
    } finally {
      if (rankingsInFlight.get(cacheKey) === p) rankingsInFlight.delete(cacheKey);
    }
  }
  return runTask();
}

export function toggleStoreLike(
  storeSlugOrId: string,
  delta: 1 | -1 = 1,
  voterKey?: string
): {
  slug: string;
  likes: number;
  alreadyVoted?: boolean;
} {
  invalidateStoreRankingsCache();
  const slug = normalizeTenantStoreId(storeSlugOrId, 'artisancrafts');
  return withLikesLock(() => {
    const likesMap = loadLikesMap();
    const record: LikesRecord = likesMap[slug] || { count: 0, updatedAt: new Date().toISOString() };
    record.voters = record.voters || {};
    let alreadyVoted = false;

    if (voterKey) {
      const prior = record.voters[voterKey];
      if (prior === delta) {
        alreadyVoted = true;
      } else if (prior === -delta) {
        record.count = Math.max(0, record.count + delta * 2);
        record.voters[voterKey] = delta;
      } else {
        record.count = Math.max(0, record.count + delta);
        record.voters[voterKey] = delta;
      }
    } else {
      record.count = Math.max(0, record.count + delta);
    }

    record.updatedAt = new Date().toISOString();
    likesMap[slug] = record;
    if (!alreadyVoted) saveLikesMap(likesMap);
    return { slug, likes: record.count, alreadyVoted: alreadyVoted || undefined };
  });
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildRankingsCsv(rankings: StoreRankingItem[]): string {
  const headers = [
    'Rank',
    'Store Slug',
    'Store Name',
    'Category',
    'Rating',
    'Reviews',
    'Monthly Revenue (INR)',
    'Total Revenue (INR)',
    'Orders',
    'Products',
    'Popularity Score',
    'Likes',
    'Dislikes',
    'Growth (%)',
    'Delivery SLA (Days)',
    'On-Time (%)',
    'Status',
    'Storefront URL',
  ];

  const rows = rankings.map((s) => [
    s.rank,
    s.slug,
    s.name,
    s.category,
    s.rating.toFixed(2),
    s.reviewCount,
    s.metrics.monthlyRevenueInr,
    s.metrics.totalRevenueInr,
    s.metrics.ordersCount,
    s.metrics.productCount,
    s.metrics.popularityScore.toFixed(1),
    s.metrics.likes,
    s.metrics.dislikes,
    s.metrics.growthPercent.toFixed(1),
    s.metrics.deliverySlaDays.toFixed(1),
    s.metrics.onTimeRate.toFixed(1),
    s.isPublished ? 'Published' : 'Draft',
    s.storefrontUrl,
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
}
