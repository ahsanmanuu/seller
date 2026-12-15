import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { ordersService } from '@/lib/data/orders';
import {
  getOrderDelivery,
  issueDeliveryOtp,
  listAllDeliveries,
  recordMilestone,
  updateDeliveryFields,
  verifyDeliveryOtp,
  type MilestoneKey,
} from '@/lib/data/order-delivery-service';

export const dynamic = 'force-dynamic';

// Same admin gate as /api/admin/privacy-settings and /api/admin/tickets.
const adminGate = requireAdminApiGate;

async function findOrder(ref: string) {
  const refText = String(ref || '').trim();
  if (!refText) return null;
  const all = (await ordersService.list().catch(() => [] as any[])) as any[];
  return all.find((o) => o.id === refText || o.orderNumber === refText) || null;
}

// GET /api/admin/delivery — all parcel delivery metas (SuperAdmin oversight).
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  const deliveries = listAllDeliveries();
  return NextResponse.json(
    { success: true, count: deliveries.length, deliveries },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

// POST /api/admin/delivery { action, orderId|orderNumber, ... }
export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const order = await findOrder(String(body.orderId || body.orderNumber || ''));
    if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    const action = String(body.action || '');

    if (action === 'set_milestone') {
      const delivery = recordMilestone(order.id, String(body.milestone || '') as MilestoneKey, {
        orderNumber: order.orderNumber || order.id,
        storeId: order.storeId,
        awb: body.awb || order.awb,
        carrier: body.carrier,
      });
      if (String(body.milestone) === 'delivered') {
        await ordersService.update(order.id, { storeId: order.storeId, status: 'delivered', fulfillmentStatus: 'delivered' }).catch(() => null);
      }
      return NextResponse.json({ success: true, delivery });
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
      return NextResponse.json({ success: true, delivery });
    }
    if (action === 'generate_otp') {
      const delivery = issueDeliveryOtp(order.id, { orderNumber: order.orderNumber || order.id, storeId: order.storeId });
      return NextResponse.json({ success: true, delivery });
    }
    if (action === 'get_delivery') {
      return NextResponse.json({ success: true, delivery: getOrderDelivery(order.id) });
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
    return NextResponse.json({ success: false, error: err?.message || 'Admin delivery operation failed' }, { status: 500 });
  }
}
