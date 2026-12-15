import { NextRequest, NextResponse } from 'next/server';
import {
  createBuyerPaymentIntent,
  getBuyerCheckoutPaymentOptions,
} from '@/lib/data/payment-gateways-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const amountInr = Number(request.nextUrl.searchParams.get('amountInr') || 0);
    const options = getBuyerCheckoutPaymentOptions(storeId, { amountInr });
    return NextResponse.json({ success: true, ...options });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load buyer payment options' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(
      String(body.storeId || extractStoreIdFromRequest(request, body) || 'artisancrafts')
    );
    const intent = createBuyerPaymentIntent(storeId, {
      gatewayId: String(body.gatewayId || ''),
      amountInr: Number(body.amountInr || 0),
      orderRef: body.orderRef ? String(body.orderRef) : undefined,
    });
    return NextResponse.json({ success: true, intent });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create buyer payment intent' },
      { status: 400 }
    );
  }
}
