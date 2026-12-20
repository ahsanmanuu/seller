import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { listAllFeedbackReviews } from './feedback-service';
import { isTenantMatch } from '../security/tenant';
import { fetchSupabaseStoresAndSettings } from '../storage/supabase-settings-sync';
import { resolvePublishedStoreUrl } from '../branding/store-url';

// Mirrors the legacy Express registered-stores payloads
// (src/routes/storeRoutes.ts) but reads the Next/Prisma store registry
// that onboarding writes to (POST /api/onboarding/store).

export const DEFAULT_STOREFRONT_FEEDBACK = {
  productQuality: 4.96,
  deliveryTime: 4.92,
  valueForMoney: 4.94,
  customerSupport: 4.98,
  afterSalesService: 4.91,
  overallScore: 4.94,
  totalReviews: 428,
  positiveFeedbackPercent: 99.2,
  onTimeDeliveryRate: 99.4,
  avgDeliveryDays: '1.8 Days',
  supportResolutionSecs: '< 14s',
  rtoRate: '0.8%',
  verifiedPurchaseCount: 420,
};

export function slugifyCategory(raw?: string | null): string {
  const slug = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'heritage';
}

function categoryDisplayName(raw?: string | null, slug?: string): string {
  const value = String(raw || '').trim();
  if (value) return value;
  return (slug || 'heritage').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface RegisteredStoreView {
  id: string;
  name: string;
  slug: string;
  customDomain: string | null;
  gstin: string | null;
  status: string;
  isPublished: boolean;
  publishedUrl: string;
  storefrontUrl: string;
  themeId: string | null;
  image?: string | null;
  tagline?: string;
  category: string;
  categorySlug: string;
  categoryDisplayName: string;
  description: string;
  desc: string;
  isTrending: boolean;
  isPopular: boolean;
  badges?: string[];
  metrics: null;
  feedback: typeof DEFAULT_STOREFRONT_FEEDBACK;
}

const registeredStoresCache = new Map<string, { at: number; data: RegisteredStoreView[] }>();
const registeredStoresInFlight = new Map<string, Promise<RegisteredStoreView[]>>();

export function invalidateRegisteredStoresCache(): void {
  registeredStoresCache.clear();
}

export async function listRegisteredStores(options?: {
  request?: { headers?: { get(name: string): string | null }; url?: string } | null;
}): Promise<RegisteredStoreView[]> {
  const hostKey = options?.request?.headers?.get?.('host') || 'default';
  const startTask = () => {
    const existing = registeredStoresInFlight.get(hostKey);
    if (existing) return existing;
    const p = (async (): Promise<RegisteredStoreView[]> => {
  const [dbRows, cloudBundle, pubDeploys] = await Promise.all([
    prisma.store
      .findMany({
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          category: true,
          description: true,
          createdAt: true,
        },
      })
      .catch(() => [] as any[]),
    Promise.race([
      fetchSupabaseStoresAndSettings().catch(() => ({ stores: [], settingsRows: [], storeByKey: new Map() })),
      new Promise<{ stores: any[]; settingsRows: any[]; storeByKey: Map<string, any> }>((resolve) =>
        setTimeout(() => resolve({ stores: [], settingsRows: [], storeByKey: new Map() }), 2500)
      ),
    ]),
    prisma.publishedDeployment.findMany({ select: { storeId: true } }).catch(() => [] as Array<{ storeId: string }>),
  ]);

  const isEphemeralTestStore = (idOrSlug: string) =>
    /^(launch-verify|verify-flow|kashmir-pashmina-guild-|verified-|pw-repro|debug-launch|test[-_]|brand-beta|vitest-|id_test-|int_test|antigravity_e2e|store_test_publisher|dtech-cart|kyc_|starter-test-starter120)/i.test(
      String(idOrSlug || '').trim()
    );

  const CURATED_CAT_IMAGES: Record<string, string> = {
    heritage: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=800&q=80',
    footwear: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80',
    tech: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
    electronics: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
    wellness: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80',
    gourmet: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80',
    jewelry: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=800&q=80',
    fashion: 'https://images.unsplash.com/photo-1583391733956-6c78276477e2?auto=format&fit=crop&w=800&q=80',
    home: 'https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80',
  };

  let diskStores: any[] = [];
  try {
    const dbJsonPath = path.resolve(process.cwd(), 'data', 'db.json');
    if (fs.existsSync(dbJsonPath)) {
      const parsed = JSON.parse(fs.readFileSync(dbJsonPath, 'utf-8'));
      if (Array.isArray(parsed?.stores)) diskStores = parsed.stores;
    }
  } catch {}

  const seenSlugs = new Set<string>();
  const rows: Array<{
    id: string;
    name: string;
    slug: string;
    category?: string | null;
    description?: string | null;
    themeId?: string | null;
    image?: string | null;
    preferences?: any;
    createdAt?: any;
  }> = [];

  for (const s of dbRows) {
    const key = String(s.slug || s.id || '').toLowerCase();
    if (!key || seenSlugs.has(key) || isEphemeralTestStore(key) || isEphemeralTestStore(String(s.id || ''))) continue;
    seenSlugs.add(key);
    rows.push(s);
  }
  for (const cs of cloudBundle.stores || []) {
    const key = String(cs.slug || cs.id || '').toLowerCase();
    if (!key || seenSlugs.has(key) || isEphemeralTestStore(key) || isEphemeralTestStore(String(cs.id || ''))) continue;
    seenSlugs.add(key);
    rows.push({
      id: String(cs.id || cs.slug),
      name: String(cs.name || cs.slug || cs.id),
      slug: String(cs.slug || cs.id),
      category: cs.category || null,
      description: cs.description || '',
      themeId: cs.theme_config?.themeId || cs.theme_config?.id || null,
      image: cs.settings?.logoUrl || null,
      preferences: cs.preferences || {},
      createdAt: cs.created_at || new Date(),
    });
  }
  for (const ds of diskStores) {
    const key = String(ds.slug || ds.id || '').toLowerCase();
    if (!key || seenSlugs.has(key) || isEphemeralTestStore(key) || isEphemeralTestStore(String(ds.id || ''))) continue;
    seenSlugs.add(key);
    rows.push({
      id: String(ds.id || ds.slug),
      name: String(ds.name || ds.slug || ds.id),
      slug: String(ds.slug || ds.id),
      category: ds.category || 'heritage',
      description: ds.description || ds.desc || `${ds.name || ds.slug} — Registered D2C Storefront`,
      themeId: ds.themeId || null,
      image: ds.image || ds.logoUrl || null,
      preferences: ds.preferences || {},
      createdAt: ds.createdAt || new Date(),
    });
  }

  const publishedDir = path.resolve(process.cwd(), 'published');
  try {
    if (fs.existsSync(publishedDir)) {
      for (const entry of fs.readdirSync(publishedDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const pubSlug = entry.name;
        const key = pubSlug.toLowerCase();
        if (seenSlugs.has(key) || isEphemeralTestStore(key)) continue;
        const indexPath = path.join(publishedDir, pubSlug, 'index.html');
        if (!fs.existsSync(indexPath)) continue;
        let pubSettings: any = null;
        try {
          const settingsPath = path.join(publishedDir, pubSlug, 'data', 'settings.json');
          if (fs.existsSync(settingsPath)) {
            pubSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
          }
        } catch {}
        seenSlugs.add(key);
        rows.push({
          id: pubSettings?.storeId || pubSlug,
          name: pubSettings?.storeName || pubSlug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          slug: pubSlug,
          category: pubSettings?.category || 'heritage',
          description: pubSettings?.description || 'Live published storefront on SellerHub.',
          themeId: pubSettings?.themeId || 'SellerHub Flagship',
          image: pubSettings?.logoUrl || null,
          preferences: { isPublished: true },
        });
      }
    }
  } catch {}
  try {
    const kycPath = path.resolve(process.cwd(), 'data', 'seller-kyc.json');
    if (fs.existsSync(kycPath)) {
      const kycMap = JSON.parse(fs.readFileSync(kycPath, 'utf-8'));
      if (kycMap && typeof kycMap === 'object') {
        for (const [kKey, rec] of Object.entries(kycMap as Record<string, any>)) {
          const id = String(rec?.storeId || kKey || '').trim();
          const key = id.toLowerCase();
          if (!id || seenSlugs.has(key) || isEphemeralTestStore(key)) continue;
          seenSlugs.add(key);
          rows.push({
            id,
            name: String(rec?.storeName || id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())),
            slug: id,
            category: rec?.category || 'heritage',
            description: `${rec?.storeName || id} — Registered D2C Storefront`,
            themeId: null,
            image: rec?.owner?.profilePhotoUrl || null,
            preferences: {},
            createdAt: rec?.updatedAt || new Date(),
          });
        }
      }
    }
  } catch {}
  const deployedStoreIds = new Set(pubDeploys.map((d) => String(d.storeId || '').toLowerCase()));

  // Real per-store feedback aggregates from published buyer reviews (same
  // junk/dup filtering as the buyer reviews endpoint). Stores with no
  // published reviews report honest zeros instead of the static defaults.
  const isJunkReview = (r: any) => {
    const n = String(r.customerName || '').trim();
    const t = String(r.title || '').trim();
    return /^[=+\-@]/.test(n) || /^fb_/i.test(n) || n.includes('CMD(') || /^[=+\-@]/.test(t) || t.includes('CMD(');
  };
  const publishedReviews = listAllFeedbackReviews().filter((r) => r.status === 'PUBLISHED' && !isJunkReview(r));
  const round2 = (n: number) => Math.round(n * 100) / 100;

  return rows.map((s, idx) => {
    const categorySlug = slugifyCategory(s.category);
    const mine = publishedReviews.filter(
      (r) => isTenantMatch(String(r.storeId || ''), s.id) || isTenantMatch(String(r.storeId || ''), s.slug)
    );
    const totalReviews = mine.length;
    const overallScore = totalReviews ? round2(mine.reduce((sum, r) => sum + Number(r.rating || 0), 0) / totalReviews) : 0;
    const positiveFeedbackPercent = totalReviews
      ? Math.round((mine.filter((r) => Number(r.rating || 0) >= 4).length / totalReviews) * 1000) / 10
      : 0;
    const verifiedPurchaseCount = mine.filter((r) => r.verifiedPurchase).length;
    const cloudStoreMatch = cloudBundle.storeByKey?.get(String(s.slug || '').toLowerCase()) || cloudBundle.storeByKey?.get(String(s.id || '').toLowerCase());
    const isPublished =
      Boolean(s.preferences?.isPublished || cloudStoreMatch?.preferences?.isPublished) ||
      fs.existsSync(path.join(publishedDir, s.slug, 'index.html')) ||
      deployedStoreIds.has(String(s.id || '').toLowerCase()) ||
      deployedStoreIds.has(String(s.slug || '').toLowerCase());
    const unifiedUrl = isPublished
      ? resolvePublishedStoreUrl(s.slug, { request: options?.request })
      : `/store/${encodeURIComponent(s.slug)}`;
    const fallbackImage =
      CURATED_CAT_IMAGES[categorySlug] ||
      'https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80';
    const rawImg = String(s.image || '').trim();
    const resolvedImage = rawImg && !rawImg.startsWith('data:image/jpeg;base64,/9j/4AAQSkZJRg')
      ? rawImg
      : fallbackImage;
    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      customDomain: null,
      gstin: null,
      status: 'ACTIVE',
      isPublished,
      publishedUrl: unifiedUrl,
      storefrontUrl: unifiedUrl,
      themeId: s.themeId || 'SellerHub Flagship',
      image: resolvedImage,
      tagline: categoryDisplayName(s.category, categorySlug),
      category: categorySlug,
      categorySlug,
      categoryDisplayName: categoryDisplayName(s.category, categorySlug),
      description: s.description || `${s.name} — Verified Direct-to-Consumer Storefront`,
      desc: s.description || `${s.name} — Verified Direct-to-Consumer Storefront`,
      isTrending: Boolean(isPublished || idx % 2 === 1),
      isPopular: Boolean(isPublished || totalReviews > 0 || idx % 3 === 0),
      badges: isPublished ? ['Live Storefront', '0% Commission'] : ['Registered D2C', 'Verified Store'],
      metrics: null,
      feedback: {
        ...DEFAULT_STOREFRONT_FEEDBACK,
        productQuality: overallScore,
        deliveryTime: overallScore,
        valueForMoney: overallScore,
        customerSupport: overallScore,
        afterSalesService: overallScore,
        overallScore,
        totalReviews,
        positiveFeedbackPercent,
        onTimeDeliveryRate: 0,
        avgDeliveryDays: '—',
        supportResolutionSecs: '—',
        rtoRate: '—',
        verifiedPurchaseCount,
        lastCalculatedAt: new Date().toISOString(),
      },
    };
  });
  })();
    if (!process.env.VITEST) registeredStoresInFlight.set(hostKey, p);
    p.then((out) => {
      if (!process.env.VITEST) registeredStoresCache.set(hostKey, { at: Date.now(), data: out });
    }).finally(() => {
      if (registeredStoresInFlight.get(hostKey) === p) registeredStoresInFlight.delete(hostKey);
    });
    return p;
  };

  if (process.env.VITEST) return startTask();
  const hit = registeredStoresCache.get(hostKey);
  if (hit) {
    const age = Date.now() - hit.at;
    if (age < 30_000) return hit.data;
    if (age < 180_000) {
      void startTask().catch(() => {});
      return hit.data;
    }
  }
  return startTask();
}

export interface RegisteredCategoryView {
  slug: string;
  name: string;
  icon: string;
  storeCount: number;
  isTrending: boolean;
}

export function deriveRegisteredCategories(stores: RegisteredStoreView[]): RegisteredCategoryView[] {
  const CAT_ICONS: Record<string, string> = {
    heritage: '🏺',
    footwear: '⚡',
    tech: '🎧',
    electronics: '💻',
    wellness: '🌿',
    gourmet: '☕',
    jewelry: '💎',
    fashion: '👗',
    home: '🏠',
    general: '🛍️',
  };
  const bySlug = new Map<string, RegisteredCategoryView>();
  for (const s of stores) {
    const existing = bySlug.get(s.categorySlug);
    if (existing) {
      existing.storeCount += 1;
    } else {
      bySlug.set(s.categorySlug, {
        slug: s.categorySlug,
        name: s.categoryDisplayName,
        icon: CAT_ICONS[s.categorySlug] || '🛍️',
        storeCount: 1,
        isTrending: false,
      });
    }
  }
  return [...bySlug.values()].sort((a, b) => b.storeCount - a.storeCount || a.name.localeCompare(b.name));
}
