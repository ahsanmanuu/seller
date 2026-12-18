import { NextRequest, NextResponse } from 'next/server';
import {
  createBuyerPaymentIntentAsync,
  getBuyerCheckoutPaymentOptionsAsync,
  isPlatformAdminGatewayScope,
  resolveSellerStoreGatewayScope,
} from '@/lib/data/payment-gateways-service';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const rawRequested = request.nextUrl.searchParams.get('storeId');
    if (rawRequested && isPlatformAdminGatewayScope(rawRequested)) {
      return NextResponse.json(
        {
          success: false,
          code: 'PIPELINE_ISOLATION_VIOLATION',
          error: 'SuperAdmin platform subscription gateways are not available on Buyer storefront checkout.',
        },
        { status: 403 }
      );
    }
    const storeId = resolveSellerStoreGatewayScope(extractStoreIdFromRequest(request), 'artisancrafts');
    const amountInr = Number(request.nextUrl.searchParams.get('amountInr') || 0);
    const options = await getBuyerCheckoutPaymentOptionsAsync(storeId, { amountInr });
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
    const rawRequested = String(body.storeId || request.nextUrl.searchParams.get('storeId') || '').trim();
    if (rawRequested && isPlatformAdminGatewayScope(rawRequested)) {
      return NextResponse.json(
        {
          success: false,
          code: 'PIPELINE_ISOLATION_VIOLATION',
          error: 'SuperAdmin platform subscription gateways cannot process Buyer storefront checkouts.',
        },
        { status: 403 }
      );
    }
    const storeId = resolveSellerStoreGatewayScope(
      rawRequested || extractStoreIdFromRequest(request, body),
      'artisancrafts'
    );
    const intent = await createBuyerPaymentIntentAsync(storeId, {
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
