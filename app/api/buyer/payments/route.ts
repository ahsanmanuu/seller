import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import {
  getBuyerPaymentTransaction,
  initiateBuyerPayment,
  verifyBuyerPayment,
} from '@/lib/data/buyer-payment-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

function getVerifiedBuyer(request: NextRequest) {
  const authHeader = request.headers.get('Authorization') || '';
  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
  return (bearerToken ? verifyBuyerToken(bearerToken) : null) || (cookieToken ? verifyBuyerToken(cookieToken) : null);
}

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request), 'artisancrafts');
    const txId = String(request.nextUrl.searchParams.get('transactionId') || '').trim();
    if (!txId) {
      return NextResponse.json({ success: false, error: 'transactionId is required.' }, { status: 400 });
    }
    const tx = await getBuyerPaymentTransaction(storeId, txId);
    if (!tx) {
      return NextResponse.json({ success: false, error: 'Payment session not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, transaction: tx });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load payment status.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const buyer = getVerifiedBuyer(request);
    if (!buyer) {
      return NextResponse.json(
        {
          success: false,
          code: 'AUTH_REQUIRED',
          error: 'Please sign in or register an account before initiating payment.',
        },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'initiate').trim().toLowerCase();
    const storeId = normalizeTenantStoreId(
      String(body.storeId || extractStoreIdFromRequest(request, body) || buyer.storeId || 'artisancrafts'),
      'artisancrafts'
    );

    if (action === 'initiate') {
      const tx = await initiateBuyerPayment({
        storeId,
        buyerEmail: String(body.buyerEmail || buyer.email || '').trim().toLowerCase(),
        buyerName: String(body.buyerName || buyer.name || 'Customer').trim(),
        buyerPhone: String(body.buyerPhone || (buyer as any).phone || '').trim(),
        gatewayId: String(body.gatewayId || 'direct_upi'),
        amountInr: Number(body.amountInr || 0),
        orderRef: body.orderRef ? String(body.orderRef) : undefined,
        returnUrl: body.returnUrl ? String(body.returnUrl) : undefined,
      });
      return NextResponse.json({ success: true, transaction: tx });
    }

    if (action === 'verify') {
      const tx = await verifyBuyerPayment({
        storeId,
        transactionId: String(body.transactionId || ''),
        utrReference: body.utrReference ? String(body.utrReference) : undefined,
        razorpayOrderId: body.razorpayOrderId ? String(body.razorpayOrderId) : undefined,
        razorpayPaymentId: body.razorpayPaymentId ? String(body.razorpayPaymentId) : undefined,
        razorpaySignature: body.razorpaySignature ? String(body.razorpaySignature) : undefined,
        sandboxConfirm: Boolean(body.sandboxConfirm),
        codConfirm: Boolean(body.codConfirm),
      });
      return NextResponse.json({ success: true, transaction: tx });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Payment operation failed.' },
      { status: 400 }
    );
  }
}
