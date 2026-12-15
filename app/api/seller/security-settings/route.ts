import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  getSecuritySettingsHub,
  revokeSecuritySession,
  rotateWebhookSigningSecret,
  syncSecuritySettingsToSellerPublishedStores,
  updateSecuritySettingsConfiguration,
} from '@/lib/data/security-settings-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return normalizeTenantStoreId(cookieStore);
  }
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const hub = await getSecuritySettingsHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/security-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load security settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || 'update_config').trim();

    if (action === 'rotate_secret') {
      const res = await rotateWebhookSigningSecret(storeId);
      const hub = await getSecuritySettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'revoke_session') {
      const res = await revokeSecuritySession(storeId, String(body.sessionId || ''));
      const hub = await getSecuritySettingsHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncSecuritySettingsToSellerPublishedStores(storeId);
      const hub = await getSecuritySettingsHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    const res = await updateSecuritySettingsConfiguration(storeId, body);
    const hub = await getSecuritySettingsHub(storeId);
    return NextResponse.json({ success: true, ...res, ...hub });
  } catch (err: any) {
    console.error('[POST /api/seller/security-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update security settings' },
      { status: 400 }
    );
  }
}
