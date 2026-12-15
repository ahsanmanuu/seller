import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminLogisticsOverview,
  getLogisticsAggregatorHub,
  updateLogisticsRouting,
  syncLogisticsToSellerPublishedStores,
} from '@/lib/data/logistics-aggregators-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getLogisticsAggregatorHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminLogisticsOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin logistics fetch failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    if (body.routing) {
      updateLogisticsRouting(storeId, body.routing);
    }
    const syncedSlugs = await syncLogisticsToSellerPublishedStores(storeId);
    const hub = await getLogisticsAggregatorHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin logistics update failed' }, { status: 400 });
  }
}
