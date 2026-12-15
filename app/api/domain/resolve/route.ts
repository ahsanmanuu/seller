import { NextRequest, NextResponse } from 'next/server';
import { resolveBuyerStoreByDomainHost } from '@/lib/data/domain-service';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const host = sp.get('host') || request.headers.get('host') || '';
    const fallbackStoreId = sp.get('storeId') || extractStoreIdFromRequest(request);
    const resolution = resolveBuyerStoreByDomainHost(host, fallbackStoreId);
    return NextResponse.json({ success: true, ...resolution });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Domain resolution failed' }, { status: 500 });
  }
}
