import { NextRequest, NextResponse } from 'next/server';
import { getBuyerTaxAndPricingQuote } from '@/lib/data/finance-settings-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const subtotalInr = Number(request.nextUrl.searchParams.get('subtotalInr') || 0);
    const quote = getBuyerTaxAndPricingQuote(storeId, { subtotalInr });
    return NextResponse.json({ success: true, ...quote });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to compute buyer tax quote' }, { status: 500 });
  }
}
