import { NextRequest, NextResponse } from 'next/server';
import { getBuyerLogisticsCheckoutQuote } from '@/lib/data/logistics-aggregators-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

/**
 * GET /api/buyer/logistics?storeId=<slug>&subtotal=<INR>&pincode=<6d>&weightGrams=<g>&cod=<0|1>&carrierId=<id>
 * Public, tenant-isolated, secret-free shipping quote powered by the seller's live Logistics Settings.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeId = normalizeTenantStoreId(
      searchParams.get('storeId') || extractStoreIdFromRequest(request) || 'artisancrafts',
      'artisancrafts'
    );
    const subtotalInr = Math.max(0, Number(searchParams.get('subtotal') || 0));
    const destPincode = String(searchParams.get('pincode') || '').trim();
    const weightGrams = Math.max(100, Number(searchParams.get('weightGrams') || 500));
    const cod = searchParams.get('cod') === '1' || searchParams.get('cod') === 'true';
    const carrierId = searchParams.get('carrierId') || undefined;

    const quote = await getBuyerLogisticsCheckoutQuote(storeId, {
      subtotalInr,
      destPincode,
      weightGrams,
      cod,
      carrierId,
    });

    return NextResponse.json(
      { success: true, ...quote },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: any) {
    console.error('[GET /api/buyer/logistics] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to compute live shipping quote.' },
      { status: 500 }
    );
  }
}
