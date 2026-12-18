import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { listAllCatalogOverviews } from '@/lib/data/catalog-service';
import { listStockAdjustments } from '@/lib/data/stock-adjustments';

export const dynamic = 'force-dynamic';

// GET /api/admin/catalog — per-store product/inventory overviews (counts + value, no PII).
// ?storeId= also returns that store's recent stock adjustments.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const storeId = request.nextUrl.searchParams.get('storeId') || '';
    const overviews = listAllCatalogOverviews();
    const stores = storeId ? overviews.filter((o) => o.storeId === storeId) : overviews;
    return NextResponse.json({
      success: true,
      stores,
      totals: {
        storeCount: stores.length,
        totalProducts: stores.reduce((n, s) => n + s.totalProducts, 0),
        activeCount: stores.reduce((n, s) => n + s.activeCount, 0),
        draftCount: stores.reduce((n, s) => n + s.draftCount, 0),
        blockedCount: stores.reduce((n, s) => n + s.blockedCount, 0),
        outOfStockCount: stores.reduce((n, s) => n + s.outOfStockCount, 0),
        lowStockCount: stores.reduce((n, s) => n + s.lowStockCount, 0),
        inventoryValueInr: stores.reduce((n, s) => n + s.inventoryValueInr, 0),
      },
      ...(storeId ? { stockAdjustments: listStockAdjustments(storeId, undefined, 100) } : {}),
    });
  } catch (err: any) {
    console.error('[GET /api/admin/catalog] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load catalog overview' }, { status: 500 });
  }
}
