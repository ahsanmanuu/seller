import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminSecurityOverview,
  getSecuritySettingsHub,
  rotateWebhookSigningSecret,
  syncSecuritySettingsToSellerPublishedStores,
  updateSecuritySettingsConfiguration,
} from '@/lib/data/security-settings-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getSecuritySettingsHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminSecurityOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin security settings fetch failed' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    const action = String(body.action || 'update_config').trim();

    if (action === 'rotate_secret') {
      await rotateWebhookSigningSecret(storeId);
    } else if (action === 'sync_published') {
      await syncSecuritySettingsToSellerPublishedStores(storeId);
    } else {
      await updateSecuritySettingsConfiguration(storeId, body);
    }

    const syncedSlugs = await syncSecuritySettingsToSellerPublishedStores(storeId);
    const hub = await getSecuritySettingsHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin security settings update failed' },
      { status: 400 }
    );
  }
}
