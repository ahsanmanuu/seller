import fs from 'fs';
import path from 'path';
import { ordersService, OrderData } from './orders';
import { settingsService } from './settings';
import { getCatalogProducts, updateCatalogProduct } from './catalog-service';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { updateDeliveryFields } from './order-delivery-service';

export type SellerOrderStatus =
  | 'PROCESSING'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'NDR_PENDING'
  | 'RTO_INITIATED'
  | 'CANCELLED';

export interface OrderTimelineEvent {
  title: string;
  location: string;
  timestamp: string;
  completed: boolean;
}

export interface PersistedOrderMeta {
  orderStatus?: SellerOrderStatus;
  carrier?: string;
  awbNumber?: string;
  paymentMethod?: 'PREPAID' | 'COD';
  channel?: 'D2C' | 'WhatsApp' | 'ONDC' | 'Manual';
  region?: 'NORTH' | 'SOUTH' | 'WEST' | 'EAST' | 'CENTRAL';
  slaAdherence?: 'ON_TIME' | 'AT_RISK' | 'BREACHED';
  ndrReason?: string;
  ndrResolution?: string;
  notes?: Array<{ id: string; text: string; createdAt: string }>;
  cancellationDetails?: {
    reason: string;
    customReason?: string;
    refundMode?: string;
    refundedAmount?: number;
    autoRestock?: boolean;
    notifyCustomer?: boolean;
    cancelledAt: string;
  };
}

export interface EnrichedSellerOrder {
  id: string;
  storeId: string;
  orderNumber: string;
  orderStatus: SellerOrderStatus;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  paymentMethod: 'PREPAID' | 'COD';
  channel: string;
  region: string;
  totalAmount: number;
  amount: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  customerName: string;
  city: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    region: string;
  };
  logistics: {
    carrier: string;
    awbNumber: string;
    slaAdherence: string;
    ndrReason?: string;
    ndrResolution?: string;
  };
  items: Array<{
    productId: string;
    title: string;
    quantity: number;
    unitPrice: number;
    price: number;
    totalPrice: number;
  }>;
  notes: Array<{ id: string; text: string; createdAt: string }>;
  cancellationDetails?: PersistedOrderMeta['cancellationDetails'];
  timeline: OrderTimelineEvent[];
}

function getZoneFromState(state?: string): 'NORTH' | 'SOUTH' | 'WEST' | 'EAST' | 'CENTRAL' {
  const s = String(state || '').toLowerCase();
  if (/delhi|haryana|punjab|uttar pradesh|uttarakhand|himachal|jammu|kashmir|chandigarh|rajasthan/.test(s)) return 'NORTH';
  if (/karnataka|tamil nadu|kerala|andhra|telangana|puducherry|lakshadweep/.test(s)) return 'SOUTH';
  if (/maharashtra|gujarat|goa|daman|dadra/.test(s)) return 'WEST';
  if (/west bengal|odisha|bihar|jharkhand|assam|sikkim|manipur|meghalaya|mizoram|nagaland|tripura|arunachal/.test(s)) return 'EAST';
  if (/madhya pradesh|chhattisgarh/.test(s)) return 'CENTRAL';
  return 'NORTH';
}

function getCarrierPrefix(carrier: string): string {
  const c = carrier.toLowerCase();
  if (c.includes('delhivery')) return 'DL';
  if (c.includes('xpress')) return 'XB';
  if (c.includes('dtdc')) return 'DT';
  if (c.includes('ecom')) return 'EC';
  return 'BD';
}

function generateAwbCode(carrier: string, orderId: string): string {
  const prefix = getCarrierPrefix(carrier);
  const digits = (orderId.replace(/\D/g, '') + String(Date.now())).slice(-9).padStart(9, '7');
  return `${prefix}${digits}`;
}

function getOrdersMetaDiskPath(storeId: string): string {
  const safe = normalizeTenantStoreId(storeId);
  return path.join(process.cwd(), 'data', `orders-meta-${safe}.json`);
}

async function loadOrdersMeta(storeId: string): Promise<Record<string, PersistedOrderMeta>> {
  try {
    const settings = await settingsService.get(undefined, storeId);
    if (settings?.socialLinks) {
      const social =
        typeof settings.socialLinks === 'string'
          ? JSON.parse(settings.socialLinks)
          : settings.socialLinks;
      if (social && social._ordersMeta && typeof social._ordersMeta === 'object') {
        return social._ordersMeta as Record<string, PersistedOrderMeta>;
      }
    }
  } catch {}

  try {
    const diskPath = getOrdersMetaDiskPath(storeId);
    if (fs.existsSync(diskPath)) {
      const parsed = JSON.parse(fs.readFileSync(diskPath, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}

  return {};
}

async function saveOrdersMeta(storeId: string, metaMap: Record<string, PersistedOrderMeta>): Promise<void> {
  const safeStoreId = normalizeTenantStoreId(storeId);
  try {
    const diskPath = getOrdersMetaDiskPath(safeStoreId);
    fs.mkdirSync(path.dirname(diskPath), { recursive: true });
    fs.writeFileSync(diskPath, JSON.stringify(metaMap, null, 2), 'utf8');
  } catch (err) {
    console.warn('[OrdersIntelligence] Disk meta save warning:', err);
  }

  try {
    const settings = await settingsService.get(undefined, safeStoreId);
    if (settings) {
      let social: Record<string, any> = {};
      try {
        social =
          typeof settings.socialLinks === 'string'
            ? JSON.parse(settings.socialLinks)
            : (settings.socialLinks || {});
      } catch {}
      social._ordersMeta = metaMap;
      await settingsService.update(settings.id, {
        socialLinks: JSON.stringify(social),
      });
    }
  } catch (err) {
    console.warn('[OrdersIntelligence] DB meta save warning:', err);
  }
}

function mapRawToSellerOrderStatus(order: OrderData, meta?: PersistedOrderMeta): SellerOrderStatus {
  if (meta?.orderStatus) return meta.orderStatus;
  const st = String(order.status || '').toLowerCase();
  const ful = String(order.fulfillmentStatus || '').toLowerCase();
  if (st === 'cancelled' || ful === 'cancelled') return 'CANCELLED';
  if (ful === 'rto_initiated' || ful === 'rto') return 'RTO_INITIATED';
  if (ful === 'ndr_pending' || ful === 'ndr') return 'NDR_PENDING';
  if (ful === 'delivered') return 'DELIVERED';
  if (ful === 'out_for_delivery' || ful === 'ofd') return 'OUT_FOR_DELIVERY';
  if (ful === 'shipped' || ful === 'in_transit') return 'SHIPPED';
  return 'PROCESSING';
}

function buildTimeline(
  orderStatus: SellerOrderStatus,
  carrier: string,
  city: string,
  createdAt: string,
  updatedAt: string
): OrderTimelineEvent[] {
  const rank: Record<SellerOrderStatus, number> = {
    PROCESSING: 1,
    SHIPPED: 2,
    OUT_FOR_DELIVERY: 3,
    DELIVERED: 4,
    NDR_PENDING: 3,
    RTO_INITIATED: 3,
    CANCELLED: 0,
  };
  const r = rank[orderStatus];
  if (orderStatus === 'CANCELLED') {
    return [
      { title: 'Order Placed', location: 'Storefront Checkout', timestamp: createdAt, completed: true },
      { title: 'Order Cancelled & Refund Initiated', location: 'Merchant Operations', timestamp: updatedAt, completed: true },
    ];
  }
  return [
    { title: 'Order Confirmed & Packed', location: 'Seller Fulfillment Hub', timestamp: createdAt, completed: r >= 1 },
    { title: `Dispatched via ${carrier}`, location: 'Origin Air/Surface Hub', timestamp: r >= 2 ? updatedAt : 'Pending pickup', completed: r >= 2 },
    {
      title: orderStatus === 'NDR_PENDING' ? 'NDR Doorstep Attempt Flagged' : orderStatus === 'RTO_INITIATED' ? 'Return to Origin Initiated' : `Out for Delivery (${city || 'Destination'})`,
      location: city || 'Destination Hub',
      timestamp: r >= 3 ? updatedAt : 'Estimated',
      completed: r >= 3,
    },
    { title: 'Delivered to Customer', location: city || 'Customer Doorstep', timestamp: r >= 4 ? updatedAt : 'Scheduled', completed: r >= 4 },
  ];
}

function enrichOrder(order: OrderData, meta?: PersistedOrderMeta): EnrichedSellerOrder {
  const addr = order.shippingAddress || {};
  const city = String(addr.city || 'Mumbai');
  const state = String(addr.state || 'Maharashtra');
  const region = meta?.region || getZoneFromState(state);
  const orderStatus = mapRawToSellerOrderStatus(order, meta);
  const carrier = meta?.carrier || (order.awb?.startsWith('DL') ? 'Delhivery Surface' : 'BlueDart Air');
  const awbNumber = meta?.awbNumber || order.awb || 'PENDING';
  const paymentMethod: 'PREPAID' | 'COD' =
    meta?.paymentMethod ||
    (String(order.paymentStatus || '').toLowerCase() === 'pending' && orderStatus !== 'CANCELLED' ? 'COD' : 'PREPAID');

  const items = (Array.isArray(order.items) ? order.items : []).map((it: any) => {
    const qty = Number(it.quantity) || 1;
    const unitPrice = Number(it.price) || Number(it.product?.price) || 0;
    return {
      productId: String(it.productId || it.id || 'item'),
      title: String(it.product?.name || it.product?.title || it.title || it.name || 'Store Item'),
      quantity: qty,
      unitPrice,
      price: unitPrice,
      totalPrice: unitPrice * qty,
    };
  });

  const totalAmount = Number(order.total) || items.reduce((s, i) => s + i.totalPrice, 0);
  const createdAt =
    order.createdAt instanceof Date
      ? order.createdAt.toISOString()
      : String(order.createdAt || new Date().toISOString());
  const updatedAt =
    order.updatedAt instanceof Date
      ? order.updatedAt.toISOString()
      : String(order.updatedAt || createdAt);

  return {
    id: order.id,
    storeId: order.storeId || 'artisancrafts',
    orderNumber: order.orderNumber || order.id,
    orderStatus,
    status: order.status,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    paymentMethod,
    channel: meta?.channel || 'D2C',
    region,
    totalAmount,
    amount: totalAmount,
    currency: order.currency || 'INR',
    createdAt,
    updatedAt,
    customerName: order.customerName,
    city,
    customer: {
      name: order.customerName || addr.recipientName || 'Customer',
      email: order.email || '',
      phone: order.phone || addr.phone || 'Not provided',
      address: String(addr.addressLine1 || addr.street || 'Address on file'),
      city,
      state,
      pincode: String(addr.postalCode || addr.pincode || ''),
      region,
    },
    logistics: {
      carrier,
      awbNumber,
      slaAdherence: meta?.slaAdherence || (orderStatus === 'NDR_PENDING' ? 'AT_RISK' : 'ON_TIME'),
      ndrReason: meta?.ndrReason,
      ndrResolution: meta?.ndrResolution,
    },
    items,
    notes: Array.isArray(meta?.notes) ? meta!.notes! : [],
    cancellationDetails: meta?.cancellationDetails,
    timeline: buildTimeline(orderStatus, carrier, city, createdAt, updatedAt),
  };
}

export async function querySellerOrders(
  rawStoreId: string,
  filters?: {
    status?: string;
    search?: string;
    region?: string;
    city?: string;
    courier?: string;
    payment?: string;
    channel?: string;
    date?: string;
    sortBy?: string;
    sortOrder?: string;
  }
) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const rawOrders = await ordersService.list({ storeId });
  const metaMap = await loadOrdersMeta(storeId);
  const allEnriched = rawOrders
    .filter((o) => isTenantMatch(o.storeId, storeId))
    .map((o) => enrichOrder(o, metaMap[o.id]));

  const counts = {
    all: allEnriched.length,
    processing: allEnriched.filter((o) => o.orderStatus === 'PROCESSING').length,
    shipped: allEnriched.filter((o) => o.orderStatus === 'SHIPPED').length,
    outForDelivery: allEnriched.filter((o) => o.orderStatus === 'OUT_FOR_DELIVERY').length,
    delivered: allEnriched.filter((o) => o.orderStatus === 'DELIVERED').length,
    ndrPending: allEnriched.filter((o) => o.orderStatus === 'NDR_PENDING').length,
    rtoInitiated: allEnriched.filter((o) => o.orderStatus === 'RTO_INITIATED').length,
    cancelled: allEnriched.filter((o) => o.orderStatus === 'CANCELLED').length,
  };

  let filtered = [...allEnriched];
  const st = String(filters?.status || 'ALL').toUpperCase();
  if (st && st !== 'ALL') {
    filtered = filtered.filter((o) => o.orderStatus === st);
  }
  if (filters?.region && filters.region !== 'ALL') {
    const rUpper = filters.region.toUpperCase();
    filtered = filtered.filter((o) => o.region.toUpperCase() === rUpper);
  }
  if (filters?.city && filters.city !== 'ALL') {
    const cLow = filters.city.toLowerCase();
    filtered = filtered.filter((o) => o.city.toLowerCase() === cLow);
  }
  if (filters?.courier && filters.courier !== 'ALL') {
    const crLow = filters.courier.toLowerCase();
    filtered = filtered.filter((o) => o.logistics.carrier.toLowerCase().includes(crLow));
  }
  if (filters?.payment && filters.payment !== 'ALL') {
    const pUp = filters.payment.toUpperCase();
    filtered = filtered.filter((o) => o.paymentMethod === pUp);
  }
  if (filters?.channel && filters.channel !== 'ALL') {
    const chUp = filters.channel.toUpperCase();
    filtered = filtered.filter((o) => o.channel.toUpperCase() === chUp);
  }
  if (filters?.date) {
    filtered = filtered.filter((o) => String(o.createdAt || '').slice(0, 10) === filters.date);
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    filtered = filtered.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        o.customer.name.toLowerCase().includes(q) ||
        o.customer.email.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q) ||
        o.logistics.awbNumber.toLowerCase().includes(q) ||
        o.items.some((it) => it.title.toLowerCase().includes(q))
    );
  }

  const sortBy = filters?.sortBy || 'date';
  const dir = filters?.sortOrder === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (sortBy === 'amount') return (a.totalAmount - b.totalAmount) * dir;
    if (sortBy === 'status') return a.orderStatus.localeCompare(b.orderStatus) * dir;
    return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir;
  });

  const cancelledList = allEnriched.filter((o) => o.orderStatus === 'CANCELLED');
  const totalRefunded = cancelledList.reduce((s, o) => s + o.totalAmount, 0);
  const cancellationRate =
    allEnriched.length > 0 ? Number(((cancelledList.length / allEnriched.length) * 100).toFixed(1)) : 0;
  const totalGmv = allEnriched
    .filter((o) => o.orderStatus !== 'CANCELLED')
    .reduce((s, o) => s + o.totalAmount, 0);

  return {
    storeId,
    orders: filtered,
    allOrders: allEnriched,
    counts,
    metrics: {
      totalGmv,
      totalRefunded,
      cancellationRate,
      cancelledCount: cancelledList.length,
    },
  };
}

export async function getOrdersCalendarSummary(rawStoreId: string, month?: string) {
  const { allOrders, storeId } = await querySellerOrders(rawStoreId);
  const targetMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : new Date().toISOString().slice(0, 7);
  const dailySummary: Record<
    string,
    {
      count: number;
      gmv: number;
      statuses: { delivered: number; shipped: number; processing: number; ndr: number };
      isFestivePeak: boolean;
      ordersList: EnrichedSellerOrder[];
    }
  > = {};

  for (const o of allOrders) {
    const key = String(o.createdAt || '').slice(0, 10);
    if (!key.startsWith(targetMonth)) continue;
    if (!dailySummary[key]) {
      dailySummary[key] = {
        count: 0,
        gmv: 0,
        statuses: { delivered: 0, shipped: 0, processing: 0, ndr: 0 },
        isFestivePeak: false,
        ordersList: [],
      };
    }
    const bucket = dailySummary[key];
    bucket.count++;
    bucket.gmv += o.totalAmount;
    bucket.ordersList.push(o);
    if (o.orderStatus === 'DELIVERED') bucket.statuses.delivered++;
    else if (o.orderStatus === 'SHIPPED' || o.orderStatus === 'OUT_FOR_DELIVERY') bucket.statuses.shipped++;
    else if (o.orderStatus === 'NDR_PENDING' || o.orderStatus === 'RTO_INITIATED') bucket.statuses.ndr++;
    else if (o.orderStatus === 'PROCESSING') bucket.statuses.processing++;
    if (bucket.count >= 3) bucket.isFestivePeak = true;
  }

  return { storeId, month: targetMonth, dailySummary };
}

export async function getOrdersVelocitySeries(
  rawStoreId: string,
  opts?: { preset?: string; startDate?: string; endDate?: string }
) {
  const { allOrders, storeId } = await querySellerOrders(rawStoreId);
  const preset = String(opts?.preset || '7d').toLowerCase();
  const days = preset === '14d' ? 14 : preset === '30d' ? 30 : preset === '90d' ? 30 : 7;

  const end = opts?.endDate ? new Date(opts.endDate) : new Date();
  const start = opts?.startDate
    ? new Date(opts.startDate)
    : new Date(end.getTime() - (days - 1) * 24 * 60 * 60 * 1000);

  const dayCount = Math.min(45, Math.max(2, Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1));
  const series = [];

  for (let i = 0; i < dayCount; i++) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const dayOrders = allOrders.filter((o) => String(o.createdAt || '').slice(0, 10) === key);
    const dispatched = dayOrders.filter((o) =>
      ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(o.orderStatus)
    ).length;
    const delivered = dayOrders.filter((o) => o.orderStatus === 'DELIVERED').length;

    series.push({
      date: key,
      label,
      orders: dayOrders.length,
      dispatched,
      delivered,
    });
  }

  return {
    storeId,
    rangeLabel: `${preset.toUpperCase()} (${start.toISOString().slice(0, 10)} – ${end.toISOString().slice(0, 10)})`,
    velocitySeries: series,
  };
}

export async function cancelSellerOrder(
  rawStoreId: string,
  orderId: string,
  payload: {
    reason?: string;
    customReason?: string;
    autoRestock?: boolean;
    notifyCustomer?: boolean;
    refundMode?: string;
  }
) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const existing = await ordersService.get(orderId, storeId);
  if (!existing) {
    return { success: false, error: 'Order not found for this store.' };
  }

  const updated = await ordersService.update(orderId, {
    storeId,
    status: 'cancelled',
    paymentStatus: existing.paymentStatus === 'paid' ? 'refunded' : 'failed',
    fulfillmentStatus: 'cancelled',
  });

  if (payload.autoRestock) {
    try {
      const cat = getCatalogProducts({ storeId, limit: 200 });
      for (const item of existing.items || []) {
        const match = cat.products.find((p: any) => p.id === item.productId);
        if (match) {
          const nextQty = (Number(match.stockQuantity ?? match.inventoryCount) || 0) + (Number(item.quantity) || 1);
          await updateCatalogProduct(
            match.id,
            { stockQuantity: nextQty, inventoryCount: nextQty },
            storeId
          );
        }
      }
    } catch {}
  }

  const metaMap = await loadOrdersMeta(storeId);
  const now = new Date().toISOString();
  metaMap[orderId] = {
    ...(metaMap[orderId] || {}),
    orderStatus: 'CANCELLED',
    cancellationDetails: {
      reason: payload.reason || 'CUSTOMER_REQUEST',
      customReason: payload.customReason || '',
      refundMode: payload.refundMode || 'UPI_INSTANT',
      refundedAmount: existing.total,
      autoRestock: Boolean(payload.autoRestock),
      notifyCustomer: Boolean(payload.notifyCustomer),
      cancelledAt: now,
    },
  };
  await saveOrdersMeta(storeId, metaMap);

  const enriched = enrichOrder(updated || existing, metaMap[orderId]);
  return {
    success: true,
    order: enriched,
    message: `Order #${enriched.orderNumber} cancelled${payload.autoRestock ? ' & inventory restocked' : ''}.`,
  };
}

export async function executeSellerOrderAction(
  rawStoreId: string,
  action: string,
  payload: {
    orderId?: string;
    orderIds?: string[];
    orderStatus?: SellerOrderStatus;
    carrier?: string;
    awbNumber?: string;
    ndrReason?: string;
    ndrResolution?: string;
    noteText?: string;
  }
) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const metaMap = await loadOrdersMeta(storeId);
  const { allOrders } = await querySellerOrders(storeId);
  const targetIds =
    Array.isArray(payload.orderIds) && payload.orderIds.length > 0
      ? payload.orderIds
      : payload.orderId
        ? [payload.orderId]
        : [];

  let updatedCount = 0;
  let message = 'Order updated.';

  const syncToOrdersService = async (id: string, nextStatus: SellerOrderStatus, awb?: string) => {
    const dbStatus = nextStatus === 'CANCELLED' ? 'cancelled' : 'confirmed';
    const fulMap: Record<SellerOrderStatus, string> = {
      PROCESSING: 'processing',
      SHIPPED: 'shipped',
      OUT_FOR_DELIVERY: 'out_for_delivery',
      DELIVERED: 'delivered',
      NDR_PENDING: 'ndr_pending',
      RTO_INITIATED: 'rto_initiated',
      CANCELLED: 'cancelled',
    };
    await ordersService.update(id, {
      storeId,
      status: dbStatus,
      fulfillmentStatus: fulMap[nextStatus],
      ...(awb ? { awb } : {}),
    } as any);
  };

  switch (action) {
    case 'UPDATE_STATUS': {
      const nextStatus = payload.orderStatus || 'SHIPPED';
      for (const id of targetIds) {
        metaMap[id] = { ...(metaMap[id] || {}), orderStatus: nextStatus };
        await syncToOrdersService(id, nextStatus);
        updatedCount++;
      }
      message = `Updated ${updatedCount} order(s) to ${nextStatus.replace(/_/g, ' ')}.`;
      break;
    }
    case 'ASSIGN_COURIER': {
      const carrier = payload.carrier || 'BlueDart Air';
      for (const id of targetIds) {
        const awb = payload.awbNumber?.trim() || generateAwbCode(carrier, id);
        metaMap[id] = {
          ...(metaMap[id] || {}),
          carrier,
          awbNumber: awb,
        };
        await ordersService.update(id, { storeId, awb } as any);
        try {
          const ord = allOrders.find((o) => o.id === id);
          updateDeliveryFields(id, { awb, carrier, orderNumber: ord?.orderNumber || ord?.id, storeId });
          if (ord) {
            const { persistManifestSlipToSupabase } = await import('../storage/invoice-manifest-storage');
            void persistManifestSlipToSupabase({
              orderId: ord.id,
              orderNumber: ord.orderNumber || ord.id,
              storeId,
              carrier,
              awb,
              customerName: ord.customer?.name,
              customerPhone: ord.customer?.phone,
              customerEmail: ord.customer?.email,
              address: { city: ord.customer?.city, state: ord.customer?.state, pincode: ord.customer?.pincode },
              items: ord.items,
              totalAmount: ord.totalAmount,
              paymentMethod: ord.paymentMethod,
              paymentStatus: ord.paymentStatus,
            }).catch(() => undefined);
          }
        } catch {}
        updatedCount++;
      }
      message = `Assigned ${carrier} and synced AWB for ${updatedCount} order(s).`;
      break;
    }
    case 'GENERATE_AWB':
    case 'BULK_GENERATE_AWB': {
      const scope =
        targetIds.length > 0
          ? allOrders.filter((o) => targetIds.includes(o.id))
          : allOrders.filter((o) => o.orderStatus === 'PROCESSING' || o.logistics.awbNumber === 'PENDING');
      for (const o of scope) {
        const carrier = payload.carrier || o.logistics.carrier || 'BlueDart Air';
        const awb = generateAwbCode(carrier, o.id);
        const nextStatus: SellerOrderStatus =
          o.orderStatus === 'PROCESSING' ? 'SHIPPED' : o.orderStatus;
        metaMap[o.id] = {
          ...(metaMap[o.id] || {}),
          carrier,
          awbNumber: awb,
          orderStatus: nextStatus,
        };
        await syncToOrdersService(o.id, nextStatus, awb);
        try {
          updateDeliveryFields(o.id, { awb, carrier, orderNumber: o.orderNumber || o.id, storeId });
          const { persistManifestSlipToSupabase } = await import('../storage/invoice-manifest-storage');
          void persistManifestSlipToSupabase({
            orderId: o.id,
            orderNumber: o.orderNumber || o.id,
            storeId,
            carrier,
            awb,
            customerName: o.customer?.name,
            customerPhone: o.customer?.phone,
            customerEmail: o.customer?.email,
            address: { city: o.customer?.city, state: o.customer?.state, pincode: o.customer?.pincode },
            items: o.items,
            totalAmount: o.totalAmount,
            paymentMethod: o.paymentMethod,
            paymentStatus: o.paymentStatus,
          }).catch(() => undefined);
        } catch {}
        updatedCount++;
      }
      message =
        updatedCount > 0
          ? `Generated carrier AWBs for ${updatedCount} order(s)!`
          : 'All eligible orders already have AWBs.';
      break;
    }
    case 'RESOLVE_NDR': {
      const resType = payload.ndrResolution || 'REATTEMPT_TOMORROW';
      const nextStatus: SellerOrderStatus = resType === 'INITIATE_RTO' ? 'RTO_INITIATED' : 'OUT_FOR_DELIVERY';
      for (const id of targetIds) {
        metaMap[id] = {
          ...(metaMap[id] || {}),
          orderStatus: nextStatus,
          ndrResolution: resType,
          ndrReason: payload.ndrReason || metaMap[id]?.ndrReason || 'NDR Resolved by Seller',
        };
        await syncToOrdersService(id, nextStatus);
        updatedCount++;
      }
      message = `NDR resolved (${resType.replace(/_/g, ' ')}) for ${updatedCount} order(s).`;
      break;
    }
    case 'ADD_ORDER_NOTE': {
      const text = String(payload.noteText || '').trim();
      if (!text) return { success: false, message: 'Note text is required.', updatedCount: 0 };
      const now = new Date().toISOString();
      for (const id of targetIds) {
        const prev = metaMap[id]?.notes || [];
        metaMap[id] = {
          ...(metaMap[id] || {}),
          notes: [{ id: `ordnote_${Date.now()}`, text, createdAt: now }, ...prev],
        };
        updatedCount++;
      }
      message = 'Fulfillment note saved.';
      break;
    }
    default:
      return { success: false, message: `Unsupported order action: ${action}`, updatedCount: 0 };
  }

  await saveOrdersMeta(storeId, metaMap);
  return { success: true, message, updatedCount };
}

function escapeCsv(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildGstInvoicesCsv(orders: EnrichedSellerOrder[], merchantName: string, gstin: string): string {
  const headers = [
    'Invoice Number',
    'Order Number',
    'Date',
    'Merchant',
    'Seller GSTIN',
    'Customer Name',
    'State / Place of Supply',
    'Payment Mode',
    'Taxable Value (INR)',
    'CGST 9% (INR)',
    'SGST 9% (INR)',
    'Total Invoice Value (INR)',
    'Carrier',
    'AWB',
    'Order Status',
  ];
  const rows = orders.map((o) => {
    const amt = o.totalAmount || 0;
    const taxable = Math.round((amt / 1.18) * 100) / 100;
    const gst = Math.round((amt - taxable) * 100) / 100;
    const cgst = Math.round((gst / 2) * 100) / 100;
    const sgst = Math.round((gst - cgst) * 100) / 100;
    return [
      `INV-${o.orderNumber}`,
      o.orderNumber,
      o.createdAt.slice(0, 10),
      merchantName,
      gstin || 'UNREGISTERED',
      o.customer.name,
      o.customer.state,
      o.paymentMethod,
      taxable.toFixed(2),
      cgst.toFixed(2),
      sgst.toFixed(2),
      amt.toFixed(2),
      o.logistics.carrier,
      o.logistics.awbNumber,
      o.orderStatus,
    ];
  });
  return '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\r\n');
}
