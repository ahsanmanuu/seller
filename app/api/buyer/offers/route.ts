import { NextRequest, NextResponse } from 'next/server';
import { getBuyerOfferEvaluation } from '@/lib/data/offer-settings-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const sp = request.nextUrl.searchParams;
    const evaluation = getBuyerOfferEvaluation(storeId, {
      subtotalInr: Number(sp.get('subtotalInr') || 0),
      isAbandonedCart: sp.get('abandoned') === 'true',
    });
    return NextResponse.json({ success: true, ...evaluation });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to evaluate buyer offers' }, { status: 500 });
  }
}
