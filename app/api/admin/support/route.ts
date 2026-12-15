import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminSupportOverview,
  getSupportSettingsHub,
  updateSupportSettingsConfiguration,
  syncSupportSettingsToSellerPublishedStores,
} from '@/lib/data/support-settings-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getSupportSettingsHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminSupportOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin support fetch failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    await updateSupportSettingsConfiguration(storeId, body);
    const syncedSlugs = await syncSupportSettingsToSellerPublishedStores(storeId);
    const hub = await getSupportSettingsHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin support update failed' }, { status: 400 });
  }
}
