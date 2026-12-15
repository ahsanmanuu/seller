import { NextResponse } from 'next/server';
import { listRegisteredStores, deriveRegisteredCategories } from '@/lib/data/registered-stores';

export const dynamic = 'force-dynamic';

// GET /api/stores/categories - Dynamic categories & trending tabs derived from registered stores
export async function GET() {
  try {
    const stores = await listRegisteredStores();
    const categories = deriveRegisteredCategories(stores);
    const trendingTabs = [
      { id: 'all', label: '🌟 All Stores', count: stores.length, icon: 'storefront' },
      { id: 'trending', label: '🔥 Trending Drops', count: stores.filter((s) => s.isTrending).length, icon: 'local_fire_department' },
      { id: 'popular', label: '⭐ Most Popular', count: stores.filter((s) => s.isPopular).length, icon: 'star' },
      { id: 'fastest', label: '⚡ Fastest Delivery (<1.5d)', count: stores.filter((s) => parseFloat(s.feedback?.avgDeliveryDays || '99') < 1.5).length, icon: 'bolt' },
      { id: 'top_quality', label: '🏆 Top Quality (4.95+)', count: stores.filter((s) => (s.feedback?.productQuality || 0) >= 4.95).length, icon: 'verified' },
    ];

    return NextResponse.json({
      success: true,
      count: categories.length,
      categories,
      trendingTabs,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[GET /api/stores/categories] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load store categories' },
      { status: 500 }
    );
  }
}
