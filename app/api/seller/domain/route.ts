import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  getDomainHub,
  syncDomainToSellerPublishedStores,
  updateDomainConfiguration,
  verifyCustomDomainDns,
} from '@/lib/data/domain-service';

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
    const hub = await getDomainHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/domain] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load domain settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || 'save_domain_config').trim();

    if (action === 'save_domain_config' || action === 'connect_custom_domain' || action === 'update_local_override') {
      const res = await updateDomainConfiguration(storeId, {
        subdomain: body.subdomain,
        customDomain: body.customDomain,
        registrarId: body.registrarId,
        localDomain: body.localDomain,
        localPort: body.localPort,
        enableLocalOverride: body.enableLocalOverride,
        forceHttps: body.forceHttps,
        hstsEnabled: body.hstsEnabled,
        wwwRedirectMode: body.wwwRedirectMode,
        autoSyncPublishedStores: body.autoSyncPublishedStores,
      });
      const hub = await getDomainHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'disconnect_custom_domain') {
      const res = await updateDomainConfiguration(storeId, { customDomain: '' });
      const hub = await getDomainHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'verify_dns') {
      const res = await verifyCustomDomainDns(storeId, body.customDomain || body.domain);
      const hub = await getDomainHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncDomainToSellerPublishedStores(storeId);
      const hub = await getDomainHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported domain action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/domain] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Domain configuration failed' },
      { status: 400 }
    );
  }
}
