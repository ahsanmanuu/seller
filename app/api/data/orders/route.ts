import { NextRequest, NextResponse } from 'next/server';
import { ordersService } from '@/lib/data/orders';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { resolveAdminSession } from '@/lib/auth/admin-auth';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { mapFulfillmentToMilestone, recordMilestone, updateDeliveryFields } from '@/lib/data/order-delivery-service';
import { restoreOrderWalletFunds } from '@/lib/data/buyer-wallet-store';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';

export async function GET(request: NextRequest) {
  try {
    // Ensure local data is hydrated from Supabase after Render sleep/restart
    await ensureHydratedFromSupabase(false);

    const { searchParams } = new URL(request.url);
    const isAdmin = Boolean(resolveAdminSession(request));
    const sellerCookieStore = !isAdmin ? resolveAuthenticatedSellerStoreId(request) : undefined;
    // Signed seller session strictly scopes GET /api/data/orders to their own store only.
    const storeId = sellerCookieStore
      ? normalizeTenantStoreId(sellerCookieStore)
      : extractStoreIdFromRequest(request);
    const status = searchParams.get('status') || undefined;
    const paymentStatus = searchParams.get('paymentStatus') || undefined;

    const orders = await ordersService.list({ status, paymentStatus, storeId });
    return NextResponse.json({ success: true, count: orders.length, data: orders });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Require an authenticated buyer session before placing any order
    const authHeader = request.headers.get('Authorization') || '';
    const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
    const verifiedBuyer = verifyBuyerToken(bearerToken || cookieToken);
    if (!verifiedBuyer) {
      return NextResponse.json(
        {
          success: false,
          code: 'AUTH_REQUIRED',
          error: 'Please sign in or register an account before placing an order.',
        },
        { status: 401 }
      );
    }

    const extractedStoreId = extractStoreIdFromRequest(request, body, verifiedBuyer?.storeId || 'artisancrafts');
    const storeId =
      verifiedBuyer?.storeId &&
      (!extractedStoreId || extractedStoreId === 'default' || extractedStoreId === 'artisancrafts' || extractedStoreId === 'store_artisan_01' || isTenantMatch(verifiedBuyer.storeId, extractedStoreId))
        ? normalizeTenantStoreId(verifiedBuyer.storeId)
        : extractedStoreId || 'artisancrafts';
    const {
      customerName,
      email,
      phone,
      orderNumber,
      awb,
      shippingAddress,
      total,
      currency = 'INR',
      status = 'pending',
      paymentStatus = 'pending',
      fulfillmentStatus = 'unfulfilled',
      items = [],
    } = body;

    // Accept nested customer{} payloads and token identity as fallbacks so
    // buyer name/email/phone are never silently dropped.
    const resolvedCustomerName = customerName || body.customer?.name || verifiedBuyer?.name || '';
    const resolvedEmail = email || body.customer?.email || verifiedBuyer?.email || '';
    const resolvedPhone = phone || body.customer?.phone || verifiedBuyer?.phone || '';

    if (!resolvedCustomerName || !resolvedEmail || typeof total !== 'number') {
      return NextResponse.json(
        { success: false, error: 'Customer name, email, and total amount are required.' },
        { status: 400 }
      );
    }

    const order = await ordersService.create({
      storeId,
      customerName: resolvedCustomerName,
      email: resolvedEmail,
      phone: resolvedPhone,
      orderNumber,
      awb,
      shippingAddress,
      total,
      currency,
      status,
      paymentStatus,
      fulfillmentStatus,
      items,
    });

    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const isAdmin = Boolean(resolveAdminSession(request));
    const sellerCookieStore = !isAdmin ? resolveAuthenticatedSellerStoreId(request) : undefined;
    const storeId = sellerCookieStore
      ? normalizeTenantStoreId(sellerCookieStore)
      : extractStoreIdFromRequest(request, body);
    const { id, status, paymentStatus, fulfillmentStatus } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Order ID is required for update.' }, { status: 400 });
    }

    const updated = await ordersService.update(id, {
      storeId,
      status,
      paymentStatus,
      fulfillmentStatus,
    });
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Order not found for this store.' }, { status: 404 });
    }

    // Additive delivery sync: seller/admin status updates (existing surfaces)
    // drive the buyer's live animated milestone track + parcel details/OTP.
    try {
      const milestone = mapFulfillmentToMilestone(fulfillmentStatus, status);
      if (milestone) {
        recordMilestone(updated.id, milestone, {
          orderNumber: updated.orderNumber || updated.id,
          storeId: updated.storeId,
          awb: (body as any).awb || updated.awb,
          carrier: (body as any).carrier,
        });
      }
      if ((body as any).awb || (body as any).carrier || (body as any).instructions || (body as any).contactPhone) {
        updateDeliveryFields(updated.id, {
          awb: (body as any).awb,
          carrier: (body as any).carrier,
          instructions: (body as any).instructions,
          contactPhone: (body as any).contactPhone,
          orderNumber: updated.orderNumber || updated.id,
          storeId: updated.storeId,
        });
      }
    } catch (deliveryErr) {
      console.warn('[PUT /api/data/orders] delivery sync warning:', deliveryErr);
    }

    // Refund/cancel via existing seller/admin surfaces restores wallet
    // funds and reverses order cashback (idempotent).
    try {
      if (String((body as any).paymentStatus || '').toLowerCase() === 'refunded' || String(status || '').toLowerCase() === 'cancelled') {
        restoreOrderWalletFunds(updated as any);
      }
    } catch (walletErr) {
      console.warn('[PUT /api/data/orders] wallet restore warning:', walletErr);
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
