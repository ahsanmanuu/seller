import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminFinanceOverview,
  getFinanceAnalyticsHub,
  updateFinanceSettingsConfiguration,
  syncFinanceSettingsToSellerPublishedStores,
} from '@/lib/data/finance-settings-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getFinanceAnalyticsHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminFinanceOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin finance fetch failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    await updateFinanceSettingsConfiguration(storeId, body);
    const syncedSlugs = await syncFinanceSettingsToSellerPublishedStores(storeId);
    const hub = await getFinanceAnalyticsHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin finance update failed' }, { status: 400 });
  }
}
