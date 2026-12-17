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
  category: string;
  categorySlug: string;
  categoryDisplayName: string;
  description: string;
  desc: string;
  isTrending: boolean;
  isPopular: boolean;
  metrics: null;
  feedback: typeof DEFAULT_STOREFRONT_FEEDBACK;
}

export async function listRegisteredStores(options?: {
  request?: { headers?: { get(name: string): string | null }; url?: string } | null;
}): Promise<RegisteredStoreView[]> {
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
    fetchSupabaseStoresAndSettings().catch(() => ({ stores: [], settingsRows: [], storeByKey: new Map() })),
    prisma.publishedDeployment.findMany({ select: { storeId: true } }).catch(() => [] as Array<{ storeId: string }>),
  ]);

  const seenSlugs = new Set<string>();
  const rows: Array<{ id: string; name: string; slug: string; category?: string | null; description?: string | null; preferences?: any; createdAt?: any }> = [];
  for (const s of dbRows) {
    const key = String(s.slug || s.id || '').toLowerCase();
    if (!key || seenSlugs.has(key)) continue;
    seenSlugs.add(key);
    rows.push(s);
  }
  for (const cs of cloudBundle.stores || []) {
    const key = String(cs.slug || cs.id || '').toLowerCase();
    if (!key || seenSlugs.has(key)) continue;
    seenSlugs.add(key);
    rows.push({
      id: String(cs.id || cs.slug),
      name: String(cs.name || cs.slug || cs.id),
      slug: String(cs.slug || cs.id),
      category: cs.category || null,
      description: cs.description || '',
      preferences: cs.preferences || {},
      createdAt: cs.created_at || new Date(),
    });
  }
  const deployedStoreIds = new Set(pubDeploys.map((d) => String(d.storeId || '').toLowerCase()));
  const publishedDir = path.resolve(process.cwd(), 'published');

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

  return rows.map((s) => {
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
      themeId: null,
      category: categorySlug,
      categorySlug,
      categoryDisplayName: categoryDisplayName(s.category, categorySlug),
      description: s.description || '',
      desc: s.description || '',
      isTrending: false,
      isPopular: false,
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
}

export interface RegisteredCategoryView {
  slug: string;
  name: string;
  icon: string;
  storeCount: number;
  isTrending: boolean;
}

export function deriveRegisteredCategories(stores: RegisteredStoreView[]): RegisteredCategoryView[] {
  const bySlug = new Map<string, RegisteredCategoryView>();
  for (const s of stores) {
    const existing = bySlug.get(s.categorySlug);
    if (existing) {
      existing.storeCount += 1;
    } else {
      bySlug.set(s.categorySlug, {
        slug: s.categorySlug,
        name: s.categoryDisplayName,
        icon: '🛍️',
        storeCount: 1,
        isTrending: false,
      });
    }
  }
  return [...bySlug.values()].sort((a, b) => b.storeCount - a.storeCount || a.name.localeCompare(b.name));
}
