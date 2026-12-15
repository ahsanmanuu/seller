import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ordersService } from '@/lib/data/orders';
import { getOrderDelivery } from '@/lib/data/order-delivery-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

function digits(v: string) {
  return String(v || '').replace(/\D/g, '');
}

// GET /api/buyer/orders/track?order=<orderNumber|id>&contact=<phone-or-email>
// Guest tracking for buyers: order number must match AND the contact must
// match the order's phone or email. The delivery OTP value is never
// returned here (status only) — only the signed-in buyer sees the code.
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ref = String(searchParams.get('order') || '').trim();
    const contact = String(searchParams.get('contact') || '').trim();
    if (!ref || !contact) {
      return NextResponse.json({ success: false, error: 'Order number and contact (phone/email) are required' }, { status: 400 });
    }
    const orders = (await ordersService.list().catch(() => [] as any[])) as any[];
    const order = orders.find((o) => String(o.orderNumber || o.id || '').toLowerCase() === ref.toLowerCase());
    if (!order) {
      return NextResponse.json({ success: false, error: 'No order found with that number' }, { status: 404 });
    }
    const contactDigits = digits(contact);
    const phoneMatch = contactDigits.length >= 7 && (digits(order.phone || '') === contactDigits || digits(order.shippingAddress?.phone || '') === contactDigits);
    const emailMatch = contact.includes('@') && contact.toLowerCase() === String(order.email || '').trim().toLowerCase();
    if (!phoneMatch && !emailMatch) {
      return NextResponse.json({ success: false, error: 'Contact does not match this order' }, { status: 403 });
    }

    let storeName = String(order.storeId || '');
    try {
      const stores = await prisma.store.findMany({ select: { id: true, slug: true, name: true } });
      const hit = (stores as any[]).find(
        (s) => String(s.id) === String(order.storeId) || String(s.slug) === normalizeTenantStoreId(String(order.storeId || ''), '')
      );
      if (hit?.name) storeName = hit.name;
    } catch {}

    const delivery = getOrderDelivery(order.id);
    return NextResponse.json(
      {
        success: true,
        order: {
          id: order.id,
          orderNumber: order.orderNumber || order.id,
          storeName,
          status: order.status,
          paymentStatus: order.paymentStatus,
          fulfillmentStatus: order.fulfillmentStatus,
          awb: delivery?.awb || order.awb || '',
          total: Number(order.total || 0),
          currency: order.currency || 'INR',
          createdAt: order.createdAt || null,
          shippingAddress: order.shippingAddress
            ? {
                city: order.shippingAddress.city || '',
                state: order.shippingAddress.state || '',
                postalCode: order.shippingAddress.postalCode || order.shippingAddress.pincode || '',
              }
            : null,
          items: (Array.isArray(order.items) ? order.items : []).map((it: any) => ({
            title: it.product?.name || it.name || it.productId || 'Product',
            quantity: Number(it.quantity || 1),
            price: Number(it.price || it.product?.price || 0),
          })),
          delivery: delivery
            ? {
                carrier: delivery.carrier || '',
                awb: delivery.awb || '',
                instructions: delivery.instructions || '',
                contactPhone: delivery.contactPhone || '',
                milestones: delivery.milestones || {},
                otpStatus: delivery.otpStatus || 'expired',
                otpVerifiedAt: delivery.otpVerifiedAt || null,
              }
            : null,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Tracking lookup failed' }, { status: 500 });
  }
}
