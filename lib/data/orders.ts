import fs from 'fs';
import path from 'path';
import { prisma } from '../prisma';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { OrderData, OrderItemData } from './types';
import { resolveRuntimeDataFile, atomicWriteJsonFile, LEGACY_FALLBACK_DIR } from './runtime-paths';
import { getTenantStoreAliases, isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { ensureHydratedFromSupabase, invalidateSupabaseHydration } from '../storage/supabase-hydration';
import { persistOrderInvoiceToSupabase } from '../storage/invoice-manifest-storage';
import { emitRealtimeEvent } from '../realtime/event-bus';
import { safeSupabaseUpsert } from '../geo/persist-location';
export type { OrderData, OrderItemData };

const FALLBACK_ORDERS_FILE = resolveRuntimeDataFile('orders.json', [
  path.join(LEGACY_FALLBACK_DIR, 'orders.json'),
]);

function loadFallbackOrders(): OrderData[] {
  try {
    if (!fs.existsSync(FALLBACK_ORDERS_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(FALLBACK_ORDERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrderData[]) : [];
  } catch {
    return [];
  }
}

function saveFallbackOrders(orders: OrderData[]) {
  try {
    atomicWriteJsonFile(FALLBACK_ORDERS_FILE, orders);
  } catch (e) {
    console.warn('[OrdersService] Failed to persist fallback orders:', e);
  }
}

function parseShippingAddress(raw: any): OrderData['shippingAddress'] | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function normalizePrismaOrder(row: any, fallbackMatch?: OrderData): OrderData {
  const shippingAddress =
    parseShippingAddress(row.shippingAddress) || fallbackMatch?.shippingAddress;
  const dbItems = Array.isArray(row.items) ? row.items : [];
  const mergedItems =
    dbItems.length >= (fallbackMatch?.items?.length || 0)
      ? dbItems
      : fallbackMatch?.items || dbItems;

  return {
    id: row.id,
    storeId: row.storeId || fallbackMatch?.storeId || 'artisancrafts',
    orderNumber: row.orderNumber || fallbackMatch?.orderNumber || row.id,
    awb: row.awb || fallbackMatch?.awb,
    customerName: row.customerName || fallbackMatch?.customerName,
    email: row.email || fallbackMatch?.email,
    phone: row.phone || fallbackMatch?.phone || shippingAddress?.phone,
    status: row.status,
    paymentStatus: row.paymentStatus,
    fulfillmentStatus: row.fulfillmentStatus,
    total: row.total,
    currency: row.currency,
    shippingAddress,
    items: mergedItems,
    createdAt:
      row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || ''),
    updatedAt:
      row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt || ''),
  };
}

export const ordersService = {
  /**
   * List all orders with optional status and tenant storeId filters
   */
  async list(filters?: {
    status?: string;
    paymentStatus?: string;
    fulfillmentStatus?: string;
    storeId?: string;
  }): Promise<OrderData[]> {
    await ensureHydratedFromSupabase().catch(() => false);
    const fallbackOrders = loadFallbackOrders();
    const fallbackById = new Map<string, OrderData>();
    for (const o of fallbackOrders) {
      if (o?.id) fallbackById.set(o.id, o);
    }

    const mergedById = new Map<string, OrderData>();

    try {
      const where: any = {};
      if (filters?.storeId) where.storeId = { in: getTenantStoreAliases(filters.storeId) };
      if (filters?.status) where.status = filters.status;
      if (filters?.paymentStatus) where.paymentStatus = filters.paymentStatus;
      if (filters?.fulfillmentStatus) where.fulfillmentStatus = filters.fulfillmentStatus;

      const dbOrders = await prisma.order.findMany({
        where,
        include: {
          items: {
            include: { product: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      for (const row of dbOrders) {
        const normalized = normalizePrismaOrder(row, fallbackById.get(row.id));
        if (filters?.storeId && !isTenantMatch(normalized.storeId, filters.storeId)) continue;
        mergedById.set(row.id, normalized);
      }
    } catch (err) {
      console.warn('[OrdersService.list] Prisma error, using fallback JSON:', err);
    }

    for (const fb of fallbackOrders) {
      if (!mergedById.has(fb.id)) {
        if (filters?.storeId && !isTenantMatch(fb.storeId, filters.storeId)) continue;
        if (filters?.status && fb.status !== filters.status) continue;
        if (filters?.paymentStatus && fb.paymentStatus !== filters.paymentStatus) continue;
        if (filters?.fulfillmentStatus && fb.fulfillmentStatus !== filters.fulfillmentStatus) continue;
        mergedById.set(fb.id, fb);
      }
    }

    // Always merge live Supabase public.orders non-destructively so newly placed buyer orders
    // and status updates appear instantly across Buyer, Seller, and SuperAdmin views.
    if (isSupabaseConfigured() && supabaseAdmin && !(process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1')) {
      try {
        let sbQuery = supabaseAdmin
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(300);
        if (filters?.storeId) {
          sbQuery = sbQuery.in('store_id', getTenantStoreAliases(filters.storeId));
        }
        const sbRes = await Promise.race([
          sbQuery,
          new Promise<{ data: null; error: any }>((r) => setTimeout(() => r({ data: null, error: null }), 8000)),
        ]);
        const sbRows = Array.isArray(sbRes?.data) ? sbRes.data : [];
        if (sbRows.length > 0) {
          const orderIds = sbRows.map((r: any) => String(r.id)).filter(Boolean);
          const itemsByOrder = new Map<string, any[]>();
          if (orderIds.length > 0) {
            const itRes = await Promise.race([
              supabaseAdmin.from('order_items').select('*').in('order_id', orderIds).limit(1500),
              new Promise<{ data: null; error: any }>((r) => setTimeout(() => r({ data: null, error: null }), 6000)),
            ]);
            for (const it of Array.isArray(itRes?.data) ? itRes.data : []) {
              const oid = String(it.order_id || '');
              if (!oid) continue;
              if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
              itemsByOrder.get(oid)!.push({
                id: String(it.id),
                orderId: oid,
                productId: String(it.product_id || it.sku || 'item'),
                quantity: Number(it.quantity || 1),
                price: Number(it.unit_price || 0),
                product: {
                  id: String(it.product_id || it.sku || 'item'),
                  name: String(it.title || 'Product'),
                  price: Number(it.unit_price || 0),
                  category: 'General',
                },
              });
            }
          }
          for (const o of sbRows) {
            if (!o?.id) continue;
            const prev = mergedById.get(String(o.id)) || fallbackById.get(String(o.id));
            const cloudStore = normalizeTenantStoreId(o.store_id || prev?.storeId);
            if (filters?.storeId && !isTenantMatch(cloudStore, filters.storeId)) continue;
            const cloudName = String(o.customer_name || '').trim();
            const cloudAddr: any = o.shipping_address && typeof o.shipping_address === 'object' ? o.shipping_address : {};
            const cloudEmail = String(o.customer_email || cloudAddr.email || '').trim();
            const cloudPhone = String(o.customer_phone || cloudAddr.phone || '').trim();
            const cloudItems = itemsByOrder.get(String(o.id)) || [];
            const prevAddr: any = prev?.shippingAddress || {};
            const norm: OrderData = {
              id: String(o.id),
              storeId: cloudStore,
              orderNumber: String(o.order_number || prev?.orderNumber || o.id),
              awb: o.awb_number || o.awb || prev?.awb,
              customerName:
                cloudName && cloudName.toLowerCase() !== 'customer'
                  ? cloudName
                  : (prev?.customerName || cloudAddr.recipientName || cloudName || 'Customer'),
              email: cloudEmail || prev?.email || '',
              phone: cloudPhone || prev?.phone || prevAddr.phone || '',
              status: String(o.status || prev?.status || 'confirmed').toLowerCase(),
              paymentStatus: String(o.payment_status || prev?.paymentStatus || 'paid').toLowerCase(),
              fulfillmentStatus: String(o.fulfillment_status || o.sla_adherence || prev?.fulfillmentStatus || 'processing').toLowerCase(),
              total: Number(o.total_amount ?? o.total ?? prev?.total ?? 0),
              currency: String(o.currency || prev?.currency || 'INR'),
              shippingAddress: {
                ...prevAddr,
                ...cloudAddr,
                recipientName: (cloudName && cloudName.toLowerCase() !== 'customer' ? cloudName : '') || cloudAddr.recipientName || prevAddr.recipientName || prev?.customerName || '',
                phone: cloudPhone || cloudAddr.phone || prevAddr.phone || prev?.phone || '',
                addressLine1: cloudAddr.addressLine1 || cloudAddr.street || prevAddr.addressLine1 || prevAddr.street || o.customer_address || '',
                street: cloudAddr.street || cloudAddr.addressLine1 || prevAddr.street || prevAddr.addressLine1 || o.customer_address || '',
                city: o.customer_city || cloudAddr.city || prevAddr.city || '',
                state: o.customer_state || cloudAddr.state || prevAddr.state || '',
                postalCode: o.customer_pincode || cloudAddr.postalCode || cloudAddr.pincode || prevAddr.postalCode || '',
                country: cloudAddr.country || prevAddr.country || 'India',
              },
              items: cloudItems.length > 0 ? cloudItems : (prev?.items || []),
              createdAt: o.created_at || prev?.createdAt || new Date().toISOString(),
              updatedAt: o.updated_at || o.created_at || prev?.updatedAt || new Date().toISOString(),
              ...(o.delivery_meta && typeof o.delivery_meta === 'object' ? { deliveryMeta: o.delivery_meta } : {}),
              ...(o.invoice_number ? { invoiceNumber: o.invoice_number } : {}),
              ...(o.promo_code ? { promoCode: o.promo_code } : {}),
              ...(o.discount !== undefined && o.discount !== null ? { discount: Number(o.discount) } : {}),
              ...(o.carrier ? { carrier: o.carrier } : {}),
            } as OrderData;
            if (filters?.status && norm.status !== filters.status) continue;
            if (filters?.paymentStatus && norm.paymentStatus !== filters.paymentStatus) continue;
            if (filters?.fulfillmentStatus && norm.fulfillmentStatus !== filters.fulfillmentStatus) continue;
            mergedById.set(String(o.id), norm);
          }
        }
      } catch { }
    }

    return Array.from(mergedById.values()).sort(
      (a, b) =>
        (new Date(String(b.createdAt || 0)).getTime() || 0) -
        (new Date(String(a.createdAt || 0)).getTime() || 0)
    );
  },

  /**
   * Get an order by ID (optionally scoped by tenant storeId)
   */
  async get(id: string, storeId?: string): Promise<OrderData | null> {
    await ensureHydratedFromSupabase().catch(() => false);
    const fallbackOrders = loadFallbackOrders();
    const fbMatch = fallbackOrders.find((o) => o.id === id);

    try {
      const order = await prisma.order.findUnique({
        where: { id },
        include: {
          items: {
            include: { product: true },
          },
        },
      });
      if (order) {
        const normalized = normalizePrismaOrder(order, fbMatch);
        if (storeId && !isTenantMatch(normalized.storeId, storeId)) return null;
        return normalized;
      }
    } catch (err) {
      console.warn('[OrdersService.get] Prisma error, using fallback JSON:', err);
    }

    if (fbMatch && (!storeId || isTenantMatch(fbMatch.storeId, storeId))) {
      return fbMatch;
    }

    // Cloud fallback after Render redeploy before local orders.json / SQLite rehydrates
    if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
      try {
        const { data: o } = await supabaseAdmin
          .from('orders')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (o?.id) {
          const cloudStore = normalizeTenantStoreId(o.store_id);
          if (storeId && !isTenantMatch(cloudStore, storeId)) return null;
          const { data: itRows } = await supabaseAdmin
            .from('order_items')
            .select('*')
            .eq('order_id', id);
          const cloudAddr: any = o.shipping_address && typeof o.shipping_address === 'object' ? o.shipping_address : {};
          return {
            id: String(o.id),
            storeId: cloudStore,
            orderNumber: String(o.order_number || o.id),
            awb: o.awb_number || o.awb || undefined,
            customerName: String(o.customer_name || cloudAddr.recipientName || 'Customer'),
            email: String(o.customer_email || cloudAddr.email || ''),
            phone: String(o.customer_phone || cloudAddr.phone || ''),
            status: String(o.status || 'confirmed').toLowerCase(),
            paymentStatus: String(o.payment_status || 'pending').toLowerCase(),
            fulfillmentStatus: String(o.fulfillment_status || o.sla_adherence || 'processing').toLowerCase(),
            total: Number(o.total_amount ?? o.total ?? 0),
            currency: String(o.currency || 'INR'),
            shippingAddress: {
              ...cloudAddr,
              city: o.customer_city || cloudAddr.city || '',
              state: o.customer_state || cloudAddr.state || '',
              postalCode: o.customer_pincode || cloudAddr.postalCode || '',
              country: cloudAddr.country || 'India',
            },
            items: (Array.isArray(itRows) ? itRows : []).map((it: any) => ({
              id: String(it.id),
              orderId: String(o.id),
              productId: String(it.product_id || it.sku || 'item'),
              quantity: Number(it.quantity || 1),
              price: Number(it.unit_price || 0),
              product: {
                id: String(it.product_id || it.sku || 'item'),
                name: String(it.title || 'Product'),
                price: Number(it.unit_price || 0),
                category: 'General',
              },
            })),
            createdAt: o.created_at || new Date().toISOString(),
            updatedAt: o.updated_at || o.created_at || new Date().toISOString(),
          };
        }
      } catch {}
    }
    return null;
  },

  /**
   * Create an order with items and shipping address
   */
  async create(
    data: Omit<OrderData, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<OrderData> {
    const now = new Date().toISOString();
    const orderId = data.id || `ord_${Date.now()}`;
    const orderNumber = data.orderNumber || orderId;
    const targetStoreId = normalizeTenantStoreId(data.storeId, 'artisancrafts');
    const rawItems = Array.isArray(data.items) ? data.items : [];
    const serializedAddress = data.shippingAddress ? JSON.stringify(data.shippingAddress) : null;

    const fullOrderRecord: OrderData = {
      id: orderId,
      storeId: targetStoreId,
      orderNumber,
      awb: data.awb,
      customerName: data.customerName,
      email: data.email,
      phone: data.phone || data.shippingAddress?.phone || '',
      status: data.status || 'pending',
      paymentStatus: data.paymentStatus || 'pending',
      fulfillmentStatus: data.fulfillmentStatus || 'unfulfilled',
      total: data.total,
      currency: data.currency || 'INR',
      shippingAddress: data.shippingAddress,
      items: rawItems.map((it: any, idx: number) => ({
        id: it.id || `${orderId}_item_${idx + 1}`,
        orderId,
        productId: String(it.productId || it.id || `item_${idx + 1}`),
        quantity: Number(it.quantity) || 1,
        price: Number(it.price) || 0,
        product:
          it.product ||
          (it.name
            ? {
              id: String(it.productId || it.id || `item_${idx + 1}`),
              name: String(it.name),
              category: String(it.category || 'Handcrafted'),
              price: Number(it.price) || 0,
            }
            : null),
      })),
      createdAt: now,
      updatedAt: now,
    };

    // Always persist full order record (including non-DB catalog items and shippingAddress) to fallback JSON
    const existingFallback = loadFallbackOrders().filter((o) => o.id !== orderId);
    existingFallback.unshift(fullOrderRecord);
    saveFallbackOrders(existingFallback);

    // Persist to SQLite via Prisma (only attach OrderItem FK rows for Product IDs present in SQLite Product table)
    try {
      const candidateProductIds = Array.from(
        new Set(rawItems.map((it) => String(it.productId || '')).filter(Boolean))
      );
      let validProductIds = new Set<string>();
      if (candidateProductIds.length > 0) {
        const existingProducts = await prisma.product.findMany({
          where: { id: { in: candidateProductIds } },
          select: { id: true },
        });
        validProductIds = new Set(existingProducts.map((p) => p.id));
      }

      const validDbItems = rawItems
        .filter((it) => validProductIds.has(String(it.productId || '')))
        .map((it) => ({
          id: it.id,
          productId: String(it.productId),
          quantity: Number(it.quantity) || 1,
          price: Number(it.price) || 0,
        }));

      await prisma.order.create({
        data: {
          id: orderId,
          storeId: targetStoreId,
          orderNumber,
          awb: data.awb || null,
          customerName: data.customerName,
          email: data.email,
          phone: data.phone || data.shippingAddress?.phone || null,
          status: data.status || 'pending',
          paymentStatus: data.paymentStatus || 'pending',
          fulfillmentStatus: data.fulfillmentStatus || 'unfulfilled',
          total: data.total,
          currency: data.currency || 'INR',
          shippingAddress: serializedAddress,
          ...(validDbItems.length > 0
            ? {
              items: {
                create: validDbItems,
              },
            }
            : {}),
        },
      });
    } catch (err) {
      console.warn('[OrdersService.create] Prisma persistence warning (saved to fallback JSON):', err);
    }

    // Sync to Supabase public.orders + public.order_items using exact live schema columns
    if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
      try {
        const mappedStoreId =
          targetStoreId === 'artisancrafts' ? 'store_artisan_01' : targetStoreId;
        const sAddr: any = data.shippingAddress || {};
        const shipLat = sAddr.latitude ?? sAddr.lat ?? null;
        const shipLng = sAddr.longitude ?? sAddr.lng ?? null;
        const fullShipAddr = [sAddr.addressLine1 || sAddr.street || '', sAddr.landmark || '', sAddr.city || '', sAddr.state || '', sAddr.postalCode || sAddr.pincode || '']
          .filter(Boolean)
          .join(', ');
        const cleanCustomerName = String(data.customerName || sAddr.recipientName || '').trim();
        const cleanCustomerEmail = String(data.email || '').trim().toLowerCase();
        const cleanCustomerPhone = String(data.phone || sAddr.phone || '').trim();
        const extra = data as any;
        const totalNum = Number(data.total || 0);
        const okOrd = await safeSupabaseUpsert(
          'orders',
          {
            id: orderId,
            order_number: orderNumber,
            store_id: mappedStoreId,
            total_amount: totalNum,
            total: totalNum,
            currency: data.currency || 'INR',
            status: (data.status || 'CONFIRMED').toUpperCase(),
            payment_method: extra.paymentMethod || (String(data.paymentStatus || '').toLowerCase() === 'pending' ? 'COD' : 'UPI'),
            payment_status: (data.paymentStatus || 'PAID').toUpperCase(),
            fulfillment_status: data.fulfillmentStatus || 'processing',
            customer_name: cleanCustomerName || null,
            customer_email: cleanCustomerEmail || null,
            customer_phone: cleanCustomerPhone || null,
            customer_address: fullShipAddr || null,
            customer_city: sAddr.city || '',
            customer_state: sAddr.state || '',
            customer_pincode: sAddr.postalCode || sAddr.pincode || '',
            shipping_latitude: Number.isFinite(Number(shipLat)) ? Number(shipLat) : null,
            shipping_longitude: Number.isFinite(Number(shipLng)) ? Number(shipLng) : null,
            shipping_address: sAddr && typeof sAddr === 'object' ? sAddr : {},
            carrier: extra.carrier || 'Shiprocket Express',
            awb_number: data.awb || null,
            awb: data.awb || null,
            invoice_number: extra.invoiceNumber || null,
            promo_code: extra.promoCode || null,
            discount: Number(extra.discount || 0),
            delivery_meta: extra.deliveryMeta && typeof extra.deliveryMeta === 'object' ? extra.deliveryMeta : {},
            source: extra.source || 'storefront',
            sla_adherence: data.fulfillmentStatus || 'ON_SCHEDULE',
            created_at: now,
            updated_at: now,
          },
          'id'
        );
        if (!okOrd) {
          console.error('[OrdersService.create] CRITICAL: Supabase public.orders upsert failed for', orderId, mappedStoreId);
        }
        if (okOrd && rawItems.length > 0) {
          // Delete-before-insert keeps retries idempotent (no duplicate line items)
          await supabaseAdmin.from('order_items').delete().eq('order_id', orderId);
          const lineItems = rawItems.map((it: any, idx: number) => {
            const qty = Number(it.quantity) || 1;
            const price = Number(it.price) || 0;
            return {
              order_id: orderId,
              product_id: String(it.productId || it.id || `item_${idx + 1}`),
              title: String(it.name || it.title || it.product?.name || 'Product'),
              sku: String(it.sku || `SKU-${it.productId || idx + 1}`),
              quantity: qty,
              unit_price: price,
              total_price: Math.round(price * qty * 100) / 100,
            };
          });
          const { error: itemErr } = await supabaseAdmin.from('order_items').insert(lineItems);
          if (itemErr) {
            console.warn('[OrdersService.create] Supabase order_items insert notice:', itemErr.message);
          }
        }
        // Bounded await so Render container restart/deploy never drops the invoice PDF upload
        await Promise.race([
          persistOrderInvoiceToSupabase(fullOrderRecord).catch(() => undefined),
          new Promise((r) => setTimeout(r, 4000)),
        ]);
      } catch (sbEx: any) {
        console.warn('[OrdersService.create] Supabase sync warning:', sbEx?.message || sbEx);
      }
    }

    invalidateSupabaseHydration();
    emitRealtimeEvent({ table: 'orders', eventType: 'INSERT', storeId: targetStoreId, recordId: orderId });
    return fullOrderRecord;
  },

  /**
   * Update order status or totals
   */
  async update(
    id: string,
    data: Partial<Omit<OrderData, 'id' | 'createdAt' | 'updatedAt' | 'items'>>
  ): Promise<OrderData | null> {
    if (data.storeId) {
      const owned = await this.get(id, data.storeId);
      if (!owned) return null;
    }
    const now = new Date().toISOString();
    const dbPatch: any = {};
    if (data.status !== undefined) dbPatch.status = data.status;
    if (data.paymentStatus !== undefined) dbPatch.paymentStatus = data.paymentStatus;
    if (data.fulfillmentStatus !== undefined) dbPatch.fulfillmentStatus = data.fulfillmentStatus;
    if (data.customerName !== undefined) dbPatch.customerName = data.customerName;
    if (data.email !== undefined) dbPatch.email = data.email;
    if (data.phone !== undefined) dbPatch.phone = data.phone;
    if (data.total !== undefined) dbPatch.total = data.total;
    if (data.awb !== undefined) dbPatch.awb = data.awb;
    if (data.currency !== undefined) dbPatch.currency = data.currency;
    if (data.shippingAddress !== undefined) {
      dbPatch.shippingAddress =
        typeof data.shippingAddress === 'string'
          ? data.shippingAddress
          : JSON.stringify(data.shippingAddress);
    }

    let updatedDb: OrderData | null = null;
    try {
      const updated = await prisma.order.update({
        where: { id },
        data: dbPatch,
        include: {
          items: {
            include: { product: true },
          },
        },
      });
      updatedDb = normalizePrismaOrder(updated);
    } catch { }

    if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
      try {
        const sbPatch: Record<string, any> = { updated_at: now };
        if (data.status !== undefined) sbPatch.status = String(data.status).toUpperCase();
        if (data.paymentStatus !== undefined) sbPatch.payment_status = String(data.paymentStatus).toUpperCase();
        if (data.fulfillmentStatus !== undefined) sbPatch.fulfillment_status = data.fulfillmentStatus;
        if (data.customerName !== undefined) sbPatch.customer_name = data.customerName;
        if (data.email !== undefined) sbPatch.customer_email = data.email;
        if (data.phone !== undefined) sbPatch.customer_phone = data.phone;
        if (data.awb !== undefined) { sbPatch.awb_number = data.awb; sbPatch.awb = data.awb; }
        if (data.total !== undefined) { sbPatch.total_amount = data.total; sbPatch.total = data.total; }
        if (data.shippingAddress !== undefined) {
          sbPatch.shipping_address = typeof data.shippingAddress === 'object' ? data.shippingAddress : parseShippingAddress(data.shippingAddress) || {};
        }
        // Strip columns the live project has not created yet (fulfillment_status /
        // updated_at before migration 024) instead of failing the whole update.
        const patchPayload = { ...sbPatch };
        for (let attempt = 0; attempt < 6; attempt++) {
          const { error } = await supabaseAdmin.from('orders').update(patchPayload).eq('id', id);
          if (!error) break;
          const msg = String(error.message || '');
          const colMatch =
            msg.match(/Could not find the '([^']+)' column/i) ||
            msg.match(/column "([^"]+)" of relation "[^"]+" does not exist/i);
          if (colMatch && colMatch[1] && Object.prototype.hasOwnProperty.call(patchPayload, colMatch[1])) {
            delete patchPayload[colMatch[1]];
            continue;
          }
          console.warn('[OrdersService.update] Supabase sync warning:', msg);
          break;
        }
      } catch { }
    }

    const fallbackList = loadFallbackOrders();
    const fbIdx = fallbackList.findIndex((o) => o.id === id);
    if (fbIdx >= 0) {
      const merged = {
        ...fallbackList[fbIdx],
        ...data,
        updatedAt: now,
      };
      fallbackList[fbIdx] = merged;
      saveFallbackOrders(fallbackList);
      invalidateSupabaseHydration();
      emitRealtimeEvent({ table: 'orders', eventType: 'UPDATE', storeId: merged.storeId, recordId: id });
      return updatedDb ? { ...merged, ...updatedDb, shippingAddress: merged.shippingAddress || updatedDb.shippingAddress } : merged;
    }
    if (updatedDb) emitRealtimeEvent({ table: 'orders', eventType: 'UPDATE', storeId: updatedDb.storeId, recordId: id });
    if (updatedDb) {
      invalidateSupabaseHydration();
      emitRealtimeEvent({ table: 'orders', eventType: 'UPDATE', storeId: updatedDb.storeId, recordId: id });
    }
    return updatedDb;
  },

  /**
   * Delete an order (optionally scoped by tenant storeId)
   */
  async delete(id: string, storeId?: string): Promise<boolean> {
    if (storeId) {
      const owned = await this.get(id, storeId);
      if (!owned) return false;
    }
    let deletedAny = false;
    try {
      if (storeId) {
        const res = await prisma.order.deleteMany({
          where: { id, storeId: { in: getTenantStoreAliases(storeId) } },
        });
        if (res.count > 0) deletedAny = true;
      } else {
        await prisma.order.delete({ where: { id } });
        deletedAny = true;
      }
    } catch { }

    if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
      try {
        await supabaseAdmin.from('orders').delete().eq('id', id);
      } catch { }
    }

    const fallbackList = loadFallbackOrders();
    const nextFallback = fallbackList.filter((o) => o.id !== id);
    if (nextFallback.length !== fallbackList.length) {
      saveFallbackOrders(nextFallback);
      deletedAny = true;
    }

    if (deletedAny) emitRealtimeEvent({ table: 'orders', eventType: 'DELETE', storeId: storeId || null, recordId: id });
    if (deletedAny) {
      invalidateSupabaseHydration();
      emitRealtimeEvent({ table: 'orders', eventType: 'DELETE', storeId: storeId || null, recordId: id });
    }
    return deletedAny;
  },
};
