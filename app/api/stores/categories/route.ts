import { NextResponse } from 'next/server';
import { listRegisteredStores, deriveRegisteredCategories } from '@/lib/data/registered-stores';
import { getOrSetCache } from '@/lib/cache/redis-cache';

export const dynamic = 'force-dynamic';

const CATEGORIES_CACHE_TTL_MS = 60_000;

// GET /api/stores/categories - Dynamic categories & trending tabs derived from registered stores (Redis L2 + L1 cached)
export async function GET() {
  try {
    const payload = await getOrSetCache(
      'stores:categories:v1',
      async () => {
        const stores = await listRegisteredStores();
        const categories = deriveRegisteredCategories(stores);
        const trendingTabs = [
          { id: 'all', label: '🌟 All Stores', count: stores.length, icon: 'storefront' },
          { id: 'trending', label: '🔥 Trending Drops', count: stores.filter((s) => s.isTrending).length, icon: 'local_fire_department' },
          { id: 'popular', label: '⭐ Most Popular', count: stores.filter((s) => s.isPopular).length, icon: 'star' },
          { id: 'fastest', label: '⚡ Fastest Delivery (<1.5d)', count: stores.filter((s) => parseFloat(s.feedback?.avgDeliveryDays || '99') < 1.5).length, icon: 'bolt' },
          { id: 'top_quality', label: '🏆 Top Quality (4.95+)', count: stores.filter((s) => (s.feedback?.productQuality || 0) >= 4.95).length, icon: 'verified' },
        ];
        return {
          success: true,
          count: categories.length,
          categories,
          trendingTabs,
          timestamp: new Date().toISOString(),
        };
      },
      { ttlMs: CATEGORIES_CACHE_TTL_MS }
    );

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=300' },
    });
  } catch (err: any) {
    console.error('[GET /api/stores/categories] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load store categories' },
      { status: 500 }
    );
  }
}
