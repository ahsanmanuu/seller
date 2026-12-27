import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { ordersService } from '@/lib/data/orders';
import { prisma } from '@/lib/prisma';
import { getTenantStoreAliases, normalizeTenantStoreId } from '@/lib/security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { isEphemeralAdminTestRecord } from '@/lib/data/admin-overview-service';
import { emitRealtimeEvent } from '@/lib/realtime/event-bus';
import { normalizeOrderTotalPaise } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

type NormalizedOrderStatus = 'IN_PROCESS' | 'TRANSIT' | 'DELIVERED' | 'CANCELLED' | 'RTO';

function normalizeStatus(order: any): NormalizedOrderStatus {
  const st = String(order?.status || '').toLowerCase();
  const ful = String(order?.fulfillmentStatus || order?.deliveryStatus || '').toLowerCase();
  const combined = `${st} ${ful}`;
  if (/rto|return.?to.?origin|returned/.test(combined)) return 'RTO';
  if (/cancel/.test(combined)) return 'CANCELLED';
  if (/deliver/.test(combined)) return 'DELIVERED';
  if (/transit|ship|dispatch|out.?for.?delivery|in.?transit|picked/.test(combined)) return 'TRANSIT';
  return 'IN_PROCESS';
}

function toRupees(orderOrRaw: any): number {
  if (orderOrRaw && typeof orderOrRaw === 'object') {
    return Math.round(normalizeOrderTotalPaise(orderOrRaw) / 100);
  }
  const n = Number(orderOrRaw || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n >= 100000 && n % 100 === 0 ? Math.round(n / 100) : Math.round(n * 100) / 100;
}

export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;

  try {
    const [localOrders, prismaStores, prismaSettings, sbOrdersRes, sbStoresRes, sbSellersRes, sbSettingsRes] = await Promise.all([
      ordersService.list().catch(() => [] as any[]),
      prisma.store
        .findMany({ select: { id: true, slug: true, name: true, ownerEmail: true } })
        .catch(() => [] as any[]),
      prisma.storeSettings
        .findMany({ select: { storeId: true, phone: true, email: true } })
        .catch(() => [] as any[]),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.race([
            supabaseAdmin.from('orders').select('*').order('created_at', { ascending: false }).limit(500),
            new Promise<{ data: null }>((r) => setTimeout(() => r({ data: null }), 5000)),
          ])
        : Promise.resolve({ data: null }),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.race([
            supabaseAdmin.from('stores').select('id,slug,name,owner_email,phone').limit(300),
            new Promise<{ data: null }>((r) => setTimeout(() => r({ data: null }), 4000)),
          ])
        : Promise.resolve({ data: null }),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.race([
            supabaseAdmin.from('sellers').select('store_id,email,phone').limit(300),
            new Promise<{ data: null }>((r) => setTimeout(() => r({ data: null }), 4000)),
          ])
        : Promise.resolve({ data: null }),
      isSupabaseConfigured() && supabaseAdmin
        ? Promise.race([
            supabaseAdmin.from('store_settings').select('store_id,settings').limit(300),
            new Promise<{ data: null }>((r) => setTimeout(() => r({ data: null }), 4000)),
          ])
        : Promise.resolve({ data: null }),
    ]);

    const storeMeta = new Map<string, { name: string; email: string; phone: string; slug: string }>();
    const registerStore = (s: any) => {
      if (!s) return;
      const key = String(s.slug || s.id || '').toLowerCase();
      const prev = storeMeta.get(key) || storeMeta.get(String(s.id || '').toLowerCase());
      const meta = {
        name: String(s.name || prev?.name || s.slug || s.id || 'Store'),
        email: String(s.owner_email || s.ownerEmail || s.email || prev?.email || ''),
        phone: String(s.phone || prev?.phone || ''),
        slug: String(s.slug || prev?.slug || s.id || ''),
      };
      for (const alias of getTenantStoreAliases(String(s.id || s.slug || ''))) {
        storeMeta.set(alias.toLowerCase(), meta);
      }
      if (s.slug) storeMeta.set(String(s.slug).toLowerCase(), meta);
      if (s.id) storeMeta.set(String(s.id).toLowerCase(), meta);
    };
    for (const s of prismaStores || []) registerStore(s);
    for (const ps of prismaSettings || []) {
      const k = String(ps?.storeId || '').toLowerCase();
      const prev = storeMeta.get(k);
      if (prev) {
        if (!prev.email && ps.email) prev.email = String(ps.email);
        if (!prev.phone && ps.phone) prev.phone = String(ps.phone);
      }
    }
    for (const s of ((sbStoresRes as any)?.data || [])) registerStore(s);
    for (const sr of ((sbSellersRes as any)?.data || [])) {
      const k = String(sr.store_id || '').toLowerCase();
      const prev = storeMeta.get(k);
      if (prev) {
        if (!prev.email && sr.email) prev.email = String(sr.email);
        if (!prev.phone && sr.phone) prev.phone = String(sr.phone);
      }
    }
    for (const stRow of ((sbSettingsRes as any)?.data || [])) {
      const k = String(stRow.store_id || '').toLowerCase();
      const owner = stRow?.settings?.kyc?.owner || stRow?.settings?.profile || null;
      const prev = storeMeta.get(k);
      if (prev && owner && typeof owner === 'object') {
        if (!prev.email && owner.email) prev.email = String(owner.email);
        if (!prev.phone && (owner.phone || owner.mobile)) prev.phone = String(owner.phone || owner.mobile);
      }
    }

    const byId = new Map<string, any>();
    for (const o of localOrders || []) {
      if (o?.id) byId.set(String(o.id), o);
    }
    for (const so of ((sbOrdersRes as any)?.data || [])) {
      if (!so?.id || byId.has(String(so.id))) continue;
      const sa = so.shipping_address && typeof so.shipping_address === 'object' ? so.shipping_address : {};
      const dm = so.delivery_meta && typeof so.delivery_meta === 'object' ? so.delivery_meta : {};
      let parsedItems: any[] = [];
      try {
        parsedItems = Array.isArray(so.items) ? so.items : typeof so.items === 'string' ? JSON.parse(so.items) : [];
      } catch {}
      byId.set(String(so.id), {
        id: so.id,
        orderNumber: so.order_number || so.id,
        storeId: so.store_id || 'artisancrafts',
        customerName: so.customer_name || sa.recipientName || dm.buyerName || 'Buyer',
        email: so.customer_email || so.email || sa.email || dm.buyerEmail || '',
        phone: so.customer_phone || so.phone || sa.phone || dm.buyerPhone || '',
        total: so.total_amount ?? so.total ?? 0,
        status: so.status || 'pending',
        fulfillmentStatus: so.fulfillment_status || so.delivery_status || 'unfulfilled',
        paymentStatus: so.payment_status || 'pending',
        paymentMethod: so.payment_method || dm.paymentMethod || '',
        shippingAddress: {
          ...sa,
          addressLine1: sa.addressLine1 || sa.street || so.customer_address || '',
          city: so.customer_city || sa.city || so.shipping_city || so.city || '',
          state: so.customer_state || sa.state || so.shipping_state || so.state || '',
          postalCode: so.customer_pincode || sa.postalCode || sa.pincode || so.shipping_pincode || so.pincode || '',
        },
        items: parsedItems,
        awbNumber: so.awb_number || so.awb || dm.awb || '',
        courier: so.carrier || so.courier_name || dm.carrier || '',
        createdAt: so.created_at || new Date().toISOString(),
        updatedAt: so.updated_at || so.created_at || new Date().toISOString(),
      });
    }

    const orders = Array.from(byId.values())
      .map((o) => {
        const sid = String(o.storeId || 'artisancrafts');
        const normSid = normalizeTenantStoreId(sid, sid);
        const st =
          storeMeta.get(sid.toLowerCase()) ||
          storeMeta.get(normSid.toLowerCase()) ||
          { name: normSid, email: '', phone: '', slug: normSid };
        const items = Array.isArray(o.items) ? o.items : [];
        const first = items[0] || {};
        const addr = o.shippingAddress && typeof o.shippingAddress === 'object' ? o.shippingAddress : {};
        const location = [addr.city, addr.state, addr.postalCode || addr.pincode]
          .filter(Boolean)
          .join(', ') || String(addr.addressLine1 || addr.street || '').slice(0, 60);
        const statusCode = normalizeStatus(o);
        return {
          id: String(o.id),
          orderNumber: String(o.orderNumber || o.id),
          storeId: sid,
          storeSlug: st.slug || normSid,
          storeName: st.name,
          sellerEmail: st.email,
          sellerPhone: st.phone,
          productName: String(
            first?.product?.name || first?.title || first?.name || (items.length > 1 ? `${items.length} items` : 'Product')
          ),
          productImage: String(
            first?.product?.images?.[0] || first?.image || first?.coverImageUrl || ''
          ),
          itemCount: items.reduce((s: number, it: any) => s + Math.max(1, Number(it?.quantity || 1)), 0) || 1,
          userName: String(o.customerName || addr.name || 'Buyer'),
          location: location || 'India',
          mobile: String(o.phone || addr.phone || ''),
          email: String(o.email || o.customerEmail || ''),
          orderValueInr: toRupees(o),
          paymentStatus: String(o.paymentStatus || 'pending'),
          paymentMethod: String(o.paymentMethod || o.deliveryMeta?.paymentMethod || 'Prepaid'),
          courier: String(o.courier || o.carrier || o.deliveryMeta?.carrier || ''),
          awbNumber: String(o.awbNumber || o.awb || o.deliveryMeta?.awb || ''),
          rawStatus: String(o.status || 'pending'),
          fulfillmentStatus: String(o.fulfillmentStatus || 'unfulfilled'),
          status: statusCode,
          createdAt: String(o.createdAt || new Date().toISOString()),
          updatedAt: String(o.updatedAt || o.createdAt || new Date().toISOString()),
        };
      })
      .filter((o) => !isEphemeralAdminTestRecord(o.storeId) && !isEphemeralAdminTestRecord(o.id) && !isEphemeralAdminTestRecord(o.orderNumber) && !isEphemeralAdminTestRecord(o.email))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    const summary = {
      total: orders.length,
      latest: orders[0] ? 1 : 0,
      latestOrderNumber: orders[0]?.orderNumber || '',
      latestOrderAt: orders[0]?.createdAt || '',
      inProcess: orders.filter((o) => o.status === 'IN_PROCESS').length,
      transit: orders.filter((o) => o.status === 'TRANSIT').length,
      delivered: orders.filter((o) => o.status === 'DELIVERED').length,
      cancelled: orders.filter((o) => o.status === 'CANCELLED').length,
      rto: orders.filter((o) => o.status === 'RTO').length,
      totalValueInr: Math.round(orders.reduce((sum, o) => sum + (o.status === 'CANCELLED' ? 0 : o.orderValueInr), 0)),
    };

    const stores = Array.from(new Set(orders.map((o) => o.storeName))).sort();

    return NextResponse.json(
      { success: true, orders, summary, stores, updatedAt: new Date().toISOString() },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load orders' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;

  try {
    const body = await request.json().catch(() => ({}));
    const orderId = String(body?.orderId || '').trim();
    const action = String(body?.action || 'cancel').toLowerCase();
    if (!orderId) {
      return NextResponse.json({ success: false, error: 'orderId is required.' }, { status: 400 });
    }

    const nextStatus = action === 'cancel' ? 'cancelled' : String(body?.status || 'cancelled').toLowerCase();
    const nextFulfillment = action === 'cancel' ? 'cancelled' : String(body?.fulfillmentStatus || nextStatus).toLowerCase();

    try {
      await ordersService.update(orderId, {
        status: nextStatus as any,
        fulfillmentStatus: nextFulfillment as any,
      });
    } catch {}

    if (isSupabaseConfigured() && supabaseAdmin) {
      try {
        await supabaseAdmin
          .from('orders')
          .update({
            status: nextStatus,
            fulfillment_status: nextFulfillment,
            updated_at: new Date().toISOString(),
          })
          .eq('id', orderId);
      } catch {}
    }

    emitRealtimeEvent({ table: 'orders', eventType: 'UPDATE', storeId: null, recordId: orderId });
    return NextResponse.json({
      success: true,
      orderId,
      status: nextStatus,
      fulfillmentStatus: nextFulfillment,
      message: action === 'cancel' ? `Order ${orderId} cancelled across all records.` : `Order ${orderId} updated.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update order' },
      { status: 500 }
    );
  }
}
