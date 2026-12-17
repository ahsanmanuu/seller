import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { ordersService } from '@/lib/data/orders';
import {
  getOrderDelivery,
  issueDeliveryOtp,
  recordMilestone,
  updateDeliveryFields,
  verifyDeliveryOtp,
  type MilestoneKey,
} from '@/lib/data/order-delivery-service';
import { persistManifestSlipToSupabase } from '@/lib/storage/invoice-manifest-storage';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') return explicit;
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) return normalizeTenantStoreId(cookieStore);
  return explicit || 'artisancrafts';
}

async function findOrderForStore(storeId: string, ref: string) {
  const refText = String(ref || '').trim();
  if (!refText) return null;
  const all = (await ordersService.list().catch(() => [] as any[])) as any[];
  return (
    all.find(
      (o) => (o.id === refText || o.orderNumber === refText) && isTenantMatch(String(o.storeId || ''), storeId)
    ) || null
  );
}

// GET/POST /api/seller/orders/delivery — seller parcel milestones, AWB/carrier,
// instructions, contact, and OTP issuing/verification for their orders.
export async function GET(request: NextRequest) {
  const storeId = resolveTargetStoreId(request);
  const orderId = String(new URL(request.url).searchParams.get('orderId') || '');
  if (!orderId) return NextResponse.json({ success: true, storeId, delivery: null });
  const order = await findOrderForStore(storeId, orderId);
  if (!order) return NextResponse.json({ success: false, error: 'Order not found for this store' }, { status: 404 });
  return NextResponse.json({ success: true, storeId, delivery: getOrderDelivery(order.id) });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const order = await findOrderForStore(storeId, String(body.orderId || body.orderNumber || ''));
    if (!order) return NextResponse.json({ success: false, error: 'Order not found for this store' }, { status: 404 });
    const action = String(body.action || '');

    if (action === 'set_milestone') {
      const milestone = String(body.milestone || '') as MilestoneKey;
      const delivery = recordMilestone(order.id, milestone, {
        orderNumber: order.orderNumber || order.id,
        storeId: order.storeId,
        awb: body.awb || order.awb,
        carrier: body.carrier,
      });
      if (milestone === 'delivered') {
        await ordersService.update(order.id, { storeId: order.storeId, status: 'delivered', fulfillmentStatus: 'delivered' }).catch(() => null);
      } else if (milestone === 'dispatched' || milestone === 'out_for_delivery') {
        await ordersService.update(order.id, { storeId: order.storeId, fulfillmentStatus: milestone }).catch(() => null);
      }
      let manifestUrl: string | undefined;
      if (milestone === 'dispatched' || milestone === 'out_for_delivery' || body.awb) {
        const slip = await persistManifestSlipToSupabase({
          orderId: order.id,
          orderNumber: order.orderNumber || order.id,
          storeId: order.storeId,
          carrier: body.carrier || delivery.carrier,
          awb: body.awb || delivery.awb || order.awb,
          customerName: order.customerName,
          customerPhone: order.phone,
          customerEmail: order.email,
          address: order.shippingAddress,
          items: order.items,
          totalAmount: order.total,
          paymentStatus: order.paymentStatus,
          slipType: milestone === 'out_for_delivery' ? 'OUT_FOR_DELIVERY_MANIFEST' : 'DISPATCH_MANIFEST',
        }).catch(() => ({ success: false, manifestUrl: undefined }));
        manifestUrl = slip.manifestUrl;
      }
      return NextResponse.json({ success: true, delivery, ...(manifestUrl ? { manifestUrl } : {}) });
    }
    if (action === 'update_fields') {
      const delivery = updateDeliveryFields(order.id, {
        carrier: body.carrier,
        awb: body.awb,
        instructions: body.instructions,
        contactPhone: body.contactPhone,
        orderNumber: order.orderNumber || order.id,
        storeId: order.storeId,
      });
      let manifestUrl: string | undefined;
      if (body.awb || body.carrier) {
        const slip = await persistManifestSlipToSupabase({
          orderId: order.id,
          orderNumber: order.orderNumber || order.id,
          storeId: order.storeId,
          carrier: body.carrier || delivery.carrier,
          awb: body.awb || delivery.awb || order.awb,
          customerName: order.customerName,
          customerPhone: order.phone,
          customerEmail: order.email,
          address: order.shippingAddress,
          items: order.items,
          totalAmount: order.total,
          paymentStatus: order.paymentStatus,
          slipType: 'DISPATCH_MANIFEST',
        }).catch(() => ({ success: false, manifestUrl: undefined }));
        manifestUrl = slip.manifestUrl;
      }
      return NextResponse.json({ success: true, delivery, ...(manifestUrl ? { manifestUrl } : {}) });
    }
    if (action === 'generate_manifest') {
      const delivery = getOrderDelivery(order.id);
      const slip = await persistManifestSlipToSupabase({
        orderId: order.id,
        orderNumber: order.orderNumber || order.id,
        storeId: order.storeId,
        carrier: body.carrier || delivery?.carrier,
        awb: body.awb || delivery?.awb || order.awb,
        customerName: order.customerName,
        customerPhone: order.phone,
        customerEmail: order.email,
        address: order.shippingAddress,
        items: order.items,
        totalAmount: order.total,
        paymentStatus: order.paymentStatus,
        slipType: String(body.slipType || 'DISPATCH_MANIFEST'),
      });
      return NextResponse.json({ ...slip, success: true, delivery });
    }
    if (action === 'generate_otp') {
      const delivery = issueDeliveryOtp(order.id, { orderNumber: order.orderNumber || order.id, storeId: order.storeId });
      return NextResponse.json({ success: true, delivery });
    }
    if (action === 'verify_otp') {
      const result = verifyDeliveryOtp(order.id, String(body.otp || ''));
      if (result.ok) {
        await ordersService.update(order.id, { storeId: order.storeId, status: 'delivered', fulfillmentStatus: 'delivered' }).catch(() => null);
      }
      return NextResponse.json(
        { success: result.ok, error: result.ok ? undefined : result.error, delivery: result.delivery },
        { status: result.ok ? 200 : 400 }
      );
    }
    return NextResponse.json({ success: false, error: 'Unsupported delivery action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Delivery operation failed' }, { status: 500 });
  }
}
