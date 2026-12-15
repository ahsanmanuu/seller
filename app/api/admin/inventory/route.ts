import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminInventoryOverview,
  getInventorySettingsHub,
  updateInventorySettingsConfiguration,
  syncInventorySettingsToSellerPublishedStores,
} from '@/lib/data/inventory-settings-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getInventorySettingsHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminInventoryOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin inventory fetch failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    await updateInventorySettingsConfiguration(storeId, body);
    const syncedSlugs = await syncInventorySettingsToSellerPublishedStores(storeId);
    const hub = await getInventorySettingsHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin inventory update failed' }, { status: 400 });
  }
}
