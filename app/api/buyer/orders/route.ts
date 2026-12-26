import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ordersService } from '@/lib/data/orders';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { getOrderDelivery, verifyDeliveryOtp } from '@/lib/data/order-delivery-service';
import { restoreOrderWalletFunds } from '@/lib/data/buyer-wallet-store';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';

export const dynamic = 'force-dynamic';

function resolveBuyerEmail(request: NextRequest, explicit?: string): string {
  let email = String(explicit || '').trim().toLowerCase();
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
  const verified = (bearer ? verifyBuyerToken(bearer) : null) || (cookieToken ? verifyBuyerToken(cookieToken) : null);
  if (verified?.email) email = verified.email.toLowerCase();
  return email;
}

// GET /api/buyer/orders?email=... (Bearer token or sovereign_buyer_session cookie overrides email)
// Returns the buyer's orders in the shape the user dashboard renders.
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = resolveBuyerEmail(request, searchParams.get('email') || '');

    if (!email) {
      return NextResponse.json({ success: true, orders: [] });
    }

    const [allOrders, dbStores, sbStoresRes] = await Promise.all([
      ordersService.list().catch(() => [] as any[]),
      prisma.store.findMany({ select: { id: true, slug: true, name: true } }).catch(() => [] as any[]),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.resolve(supabaseAdmin.from('stores').select('id, slug, name'))
            .then((r) => (Array.isArray(r.data) ? r.data : []))
            .catch(() => [] as any[])
        : Promise.resolve([] as any[]),
    ]);

    const storeNameByKey = new Map<string, string>();
    for (const s of [...(dbStores as any[]), ...(sbStoresRes as any[])]) {
      if (s.id) storeNameByKey.set(String(s.id), s.name || s.slug || s.id);
      if (s.slug) storeNameByKey.set(String(s.slug), s.name || s.slug || s.id);
    }

    const orders = (allOrders as any[])
      .filter((o) => {
        const orderEmail = String(
          o.email || o.customerEmail || o.customer?.email || o.shippingAddress?.email || ''
        ).trim().toLowerCase();
        return Boolean(orderEmail) && orderEmail === email;
      })
      .map((o) => {
        const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
        let rawTotal = round2(Number(o.total || 0));
        const rawItems = (Array.isArray(o.items) ? o.items : []).map((it: any) => ({
          id: it.id,
          productId: it.productId || it.id,
          title: it.product?.name || it.name || it.productId || 'Product',
          name: it.product?.name || it.name || it.productId || 'Product',
          quantity: Math.max(1, Number(it.quantity || 1)),
          price: round2(Number(it.price || it.product?.price || 0)),
        }));
        const rawItemsSubtotal = round2(
          rawItems.reduce((sum: number, it: any) => sum + it.price * it.quantity, 0)
        );
        // Self-heal legacy 100x paise/rupee mismatch on historical orders
        const itemsWerePaise =
          rawTotal > 0 &&
          rawItemsSubtotal > 0 &&
          rawItemsSubtotal / rawTotal >= 90 &&
          rawItemsSubtotal / rawTotal <= 110;
        const totalWasPaise =
          rawTotal > 0 &&
          rawItemsSubtotal > 0 &&
          rawTotal / rawItemsSubtotal >= 90 &&
          rawTotal / rawItemsSubtotal <= 110;
        const items = itemsWerePaise
          ? rawItems.map((it: any) => ({ ...it, price: round2(it.price / 100) }))
          : rawItems;
        if (totalWasPaise) rawTotal = round2(rawTotal / 100);

        const delivery =
          getOrderDelivery(o.id) ||
          (o.deliveryMeta && typeof o.deliveryMeta === 'object' ? o.deliveryMeta : null);
        const derivedSubtotal = round2(
          items.reduce((sum: number, it: any) => sum + it.price * it.quantity, 0)
        );
        let deliverySub =
          delivery?.subtotal !== undefined ? round2(Number(delivery.subtotal)) : undefined;
        if (
          deliverySub !== undefined &&
          rawTotal > 0 &&
          deliverySub / rawTotal >= 90 &&
          deliverySub / rawTotal <= 110
        ) {
          deliverySub = round2(deliverySub / 100);
        }
        const subtotal = deliverySub !== undefined && deliverySub > 0 ? deliverySub : derivedSubtotal;
        const rawDiscount =
          delivery?.discount !== undefined
            ? round2(Number(delivery.discount))
            : (o.discount !== undefined ? round2(Number(o.discount)) : (subtotal > rawTotal ? round2(subtotal - rawTotal) : 0));
        const discount = Math.max(0, Math.min(rawDiscount, subtotal > 0 ? subtotal : rawDiscount));
        const shipping =
          delivery?.shipping !== undefined
            ? Math.max(0, round2(Number(delivery.shipping)))
            : Math.max(0, round2(rawTotal - (subtotal - discount)));
        const accurateTotal =
          rawTotal > 0 ? rawTotal : Math.max(0, round2(subtotal - discount + shipping));
        return {
          id: o.id,
          orderNumber: o.orderNumber || o.id,
          customerName: o.customerName || '',
          storeId: o.storeId || '',
          storeName:
            storeNameByKey.get(String(o.storeId || '')) ||
            storeNameByKey.get(normalizeTenantStoreId(String(o.storeId || ''), '')) ||
            String(o.storeId || 'SellerHub Store'),
          storeSlug: normalizeTenantStoreId(String(o.storeId || ''), ''),
          status: o.status || 'pending',
          paymentStatus: o.paymentStatus || 'pending',
          fulfillmentStatus: o.fulfillmentStatus || 'unfulfilled',
          awb: o.awb || '',
          total: accurateTotal,
          totalAmount: accurateTotal,
          currency: o.currency || 'INR',
          createdAt: o.createdAt || null,
          shippingAddress: o.shippingAddress || null,
          delivery,
          pricing: {
            subtotal,
            discount,
            shipping,
            promoCode: delivery?.promoCode || '',
            paymentMethod:
              delivery?.paymentMethod ||
              (String(o.paymentStatus || '').toLowerCase() === 'pending' ? 'Cash on Delivery' : 'Online payment (UPI/Card)'),
          },
          items,
        };
      });

    return NextResponse.json({ success: true, count: orders.length, orders });
  } catch (err: any) {
    console.error('[GET /api/buyer/orders] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load orders' },
      { status: 500 }
    );
  }
}

// POST /api/buyer/orders { action: 'cancel', orderId, email }
// Buyer-safe cancellation: ownership-checked, only while not yet shipped.
// Seller/admin see the cancelled status instantly via their existing
// orders surfaces (same ordersService storage).
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '');
    if (action === 'verify_otp') {
      const otpEmail = resolveBuyerEmail(request, body.email);
      const oid = String(body.orderId || '').trim();
      if (!otpEmail || !oid) {
        return NextResponse.json({ success: false, error: 'Email, orderId and otp are required' }, { status: 400 });
      }
      const all = (await ordersService.list().catch(() => [] as any[])) as any[];
      const order = all.find((o) => {
        if (o.id !== oid && o.orderNumber !== oid) return false;
        const oe = String(o.email || o.shippingAddress?.email || '').trim().toLowerCase();
        return Boolean(oe) && oe === otpEmail;
      });
      if (!order) return NextResponse.json({ success: false, error: 'Order not found for this buyer' }, { status: 404 });
      const result = verifyDeliveryOtp(order.id, String(body.otp || ''));
      if (!result.ok) {
        return NextResponse.json({ success: false, error: result.error || 'Invalid OTP', delivery: result.delivery }, { status: 400 });
      }
      await ordersService.update(order.id, { storeId: order.storeId, status: 'delivered', fulfillmentStatus: 'delivered' }).catch(() => null);
      return NextResponse.json({ success: true, delivery: result.delivery });
    }
    if (action !== 'cancel') {
      return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
    }
    const email = resolveBuyerEmail(request, body.email);
    const orderId = String(body.orderId || '').trim();
    if (!email || !orderId) {
      return NextResponse.json({ success: false, error: 'Email and orderId are required' }, { status: 400 });
    }
    const all = (await ordersService.list().catch(() => [] as any[])) as any[];
    const order = all.find((o) => {
      if (o.id !== orderId && o.orderNumber !== orderId) return false;
      const oe = String(o.email || o.shippingAddress?.email || '').trim().toLowerCase();
      return Boolean(oe) && oe === email;
    });
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found for this buyer' }, { status: 404 });
    }
    const state = `${order.fulfillmentStatus || ''} ${order.status || ''}`.toLowerCase();
    if (/deliver|ship|cancel|return/.test(state)) {
      return NextResponse.json(
        { success: false, error: 'This order can no longer be cancelled (already shipped/delivered). Please raise a support ticket for help.' },
        { status: 409 }
      );
    }
    const updated = await ordersService.update(order.id, {
      storeId: order.storeId,
      status: 'cancelled',
      fulfillmentStatus: 'cancelled',
    });
    // Restore wallet funds + reverse cashback for this order (idempotent)
    try { restoreOrderWalletFunds(order); } catch {}
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Order could not be updated' }, { status: 500 });
    }
    return NextResponse.json({
      success: true,
      order: {
        id: updated.id,
        orderNumber: updated.orderNumber || updated.id,
        status: updated.status,
        fulfillmentStatus: updated.fulfillmentStatus,
        paymentStatus: updated.paymentStatus,
      },
    });
  } catch (err: any) {
    console.error('[POST /api/buyer/orders] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to cancel order' },
      { status: 500 }
    );
  }
}
