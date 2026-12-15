import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminDomainsOverview,
  getDomainHub,
  updateDomainConfiguration,
  syncDomainToSellerPublishedStores,
} from '@/lib/data/domain-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getDomainHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminDomainsOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin domain fetch failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    await updateDomainConfiguration(storeId, body);
    const syncedSlugs = await syncDomainToSellerPublishedStores(storeId);
    const hub = await getDomainHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin domain update failed' }, { status: 400 });
  }
}
