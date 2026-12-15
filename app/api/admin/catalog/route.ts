import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { listAllCatalogOverviews } from '@/lib/data/catalog-service';
import { listStockAdjustments } from '@/lib/data/stock-adjustments';

export const dynamic = 'force-dynamic';

function adminGate(request: NextRequest): NextResponse | null {
  const configured = String(process.env.ADMIN_API_TOKEN || '').trim();
  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { success: false, error: 'Admin API is disabled until ADMIN_API_TOKEN is configured', code: 'ADMIN_NOT_CONFIGURED' },
        { status: 503 }
      );
    }
    return null;
  }
  const headerToken = String(request.headers.get('x-admin-token') || '').trim();
  const authHeader = String(request.headers.get('authorization') || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const provided = headerToken || bearerToken;
  const a = Buffer.from(configured);
  const b = Buffer.from(provided);
  if (!provided || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json(
      { success: false, error: 'Admin authentication required', code: 'ADMIN_UNAUTHORIZED' },
      { status: 401 }
    );
  }
  return null;
}

// GET /api/admin/catalog — per-store product/inventory overviews (counts + value, no PII).
// ?storeId= also returns that store's recent stock adjustments.
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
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
