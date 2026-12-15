import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminOffersOverview,
  getOfferSettingsHub,
  updateOfferSettingsConfiguration,
  syncOfferSettingsToSellerPublishedStores,
} from '@/lib/data/offer-settings-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getOfferSettingsHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminOffersOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin offers fetch failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    await updateOfferSettingsConfiguration(storeId, body);
    const syncedSlugs = await syncOfferSettingsToSellerPublishedStores(storeId);
    const hub = await getOfferSettingsHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin offers update failed' }, { status: 400 });
  }
}
