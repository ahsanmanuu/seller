import { z } from 'zod';
import { db } from '../db/database.js';
import { emit, HookEvent } from '../hooks/registry.js';

/* =========================================================
 * Zod schemas
 * ========================================================= */

const orderItemInputSchema = z.object({
  productId: z.string().optional(),
  variantId: z.string().optional(),
  title: z.string().min(1).optional().default("Untitled Product"),
  sku: z.string().optional(),
  quantity: z.number().int().positive().default(1),
  unitPrice: z.number().nonnegative().default(0),
});

const createOrderSchema = z.object({
  storeId: z.string().min(1),
  customerId: z.string().optional(),
  customer: z.object({
    name: z.string().optional(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
  }).optional(),
  items: z.array(orderItemInputSchema).min(1),
  subtotal: z.number().nonnegative().default(0),
  tax: z.number().nonnegative().default(0),
  shipping: z.number().nonnegative().default(0),
  discount: z.number().nonnegative().default(0),
  currency: z.string().default('INR'),
  paymentMethod: z.string().optional(),
  source: z.enum(['manual', 'storefront', 'external']).default('manual'),
});

const updatePaymentSchema = z.object({
  orderId: z.string().min(1),
  paymentStatus: z.enum(['pending', 'paid', 'partially_paid', 'refunded', 'failed']),
  transactionId: z.string().optional(),
  amountPaid: z.number().nonnegative().optional(),
});

const fulfillOrderSchema = z.object({
  orderId: z.string().min(1),
  carrier: z.string().optional(),
  trackingNumber: z.string().optional(),
  items: z.array(
    z.object({
      itemId: z.string().min(1),
      quantity: z.number().int().positive(),
    })
  ).optional(),
  notifyCustomer: z.boolean().default(true),
});

const refundOrderSchema = z.object({
  orderId: z.string().min(1),
  amount: z.number().positive(),
  reason: z.string().optional(),
  restock: z.boolean().default(false),
  transactionId: z.string().optional(),
});

const cancelOrderSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().optional(),
});

/* =========================================================
 * Helpers
 * ========================================================= */

function nowIso(): string {
  return new Date().toISOString();
}

function computeTotal(subtotal: number, tax: number, shipping: number, discount: number): number {
  return Math.max(0, subtotal + tax + shipping - discount);
}

function findOrder(orderId: string): any {
  return db.orders.find((o: any) => o.id === orderId);
}

function deriveFulfillmentStatus(order: any): string {
  const items = db.orderItems.filter((i: any) => i.orderId === order.id);
  if (items.length === 0) return 'pending';
  const totalQty = items.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
  const fulfilledQty = items.reduce((sum, i) => sum + Number(i.quantityFulfilled || 0), 0);
  if (fulfilledQty === 0) return 'pending';
  if (fulfilledQty >= totalQty) return 'fulfilled';
  return 'partially_fulfilled';
}

function derivePaymentStatus(order: any): string {
  return order.paymentStatus || 'pending';
}

/* =========================================================
 * Flow 7: Order Lifecycle Service
 * ========================================================= */

export interface OrderResult {
  success: boolean;
  order?: any;
  error?: string;
  transaction?: any;
  shipment?: any;
  refund?: any;
}

/**
 * Create an order (manual, storefront, or external ingestion).
 * Emits order.created hook.
 */
export async function createOrder(input: any): Promise<OrderResult> {
  const { ok, error } = validateObject(createOrderSchema, input);
  if (!ok) return { success: false, error };

  const {
    storeId,
    customerId,
    customer,
    items,
    subtotal,
    tax,
    shipping,
    discount,
    currency,
    paymentMethod,
    source,
  } = input;

  const total = computeTotal(subtotal, tax, shipping, discount);
  const orderId = `ord_${Date.now().toString(36)}`;
  const orderNumber = `ODR-${Date.now().toString(36).slice(-8).toUpperCase()}`;

  const order: any = {
    id: orderId,
    orderNumber,
    storeId,
    customerId,
    customer: customer || {},
    items: items.map((it: any) => ({
      ...it,
      totalPrice: it.unitPrice * it.quantity,
    })),
    subtotal,
    tax,
    shipping,
    discount,
    total,
    currency,
    paymentMethod,
    source,
    paymentStatus: 'pending',
    fulfillmentStatus: 'pending',
    status: 'pending',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db.orders.push(order);
  db.save();

  // Timeline event
  const actorId = (input as any).actorId || 'seller_dev';
  const actorName = (input as any).actorName || 'Seller';
  db.orderTimelineEvents.push({
    id: `tl_${Date.now().toString(36)}`,
    orderId,
    storeId,
    event: 'order.created',
    actor: actorName,
    metadata: { source, total },
    createdAt: nowIso(),
  });
  db.save();

  // Create order items
  const orderItems: any[] = items.map((it: any, idx: number) => ({
    id: `oi_${Date.now().toString(36)}_${idx}`,
    orderId,
    productId: it.productId,
    variantId: it.variantId,
    title: it.title,
    sku: it.sku,
    quantity: it.quantity,
    unitPrice: it.unitPrice,
    totalPrice: it.unitPrice * it.quantity,
    quantityFulfilled: 0,
    quantityRefunded: 0,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }));
  db.orderItems.push(...orderItems);
  db.save();

  await emit('order.created', { orderId, orderNumber, storeId, source, total });
  return { success: true, order };
}

/**
 * Update payment status. If paid: decrement inventory, create transaction,
 * trigger fulfillment flow. Emits order.paid hook.
 */
export async function updatePayment(input: any): Promise<OrderResult> {
  const { ok, error } = validateObject(updatePaymentSchema, input);
  if (!ok) return { success: false, error };

  const { orderId, paymentStatus, transactionId, amountPaid, paymentMethod } = input;
  const order = findOrder(orderId);
  if (!order) return { success: false, error: 'Order not found' };

  order.paymentStatus = paymentStatus;
  order.updatedAt = nowIso();
  db.save();

  let transaction: any = null;
  if (transactionId) {
    transaction = {
      id: `txn_${Date.now().toString(36)}`,
      orderId,
      type: 'sale',
      amount: amountPaid ?? order.total,
      currency: order.currency,
      status: paymentStatus === 'paid' ? 'completed' : 'pending',
      provider: paymentMethod || 'manual',
      rawPayload: { transactionId },
      createdAt: nowIso(),
    };
    db.transactions.push(transaction);
    db.save();
  }

  // If fully paid, decrement inventory and trigger fulfillment
  if (paymentStatus === 'paid') {
    await decrementInventory(order.id);
    order.status = 'paid';
    order.updatedAt = nowIso();
    db.save();

    // Timeline event
    db.orderTimelineEvents.push({
      id: `tl_${Date.now().toString(36)}`,
      orderId,
      storeId: order.storeId,
      event: 'order.paid',
      actor: 'seller_dev',
      metadata: { amount: amountPaid ?? order.total, transactionId },
      createdAt: nowIso(),
    });
    db.save();

    await emit('order.paid', { orderId, orderNumber: order.orderNumber, storeId: order.storeId, total: order.total });
  }

  return { success: true, order, transaction };
}

/**
 * Decrement inventory for all order items.
 */
async function decrementInventory(orderId: string): Promise<void> {
  const items = db.orderItems.filter((i: any) => i.orderId === orderId);
  for (const item of items) {
    const product = db.products.find((p: any) => p.id === item.productId) as any;
    if (product) {
      product.inventory = Math.max(0, Number(product.inventory || 0) - Number(item.quantity));
      product.updatedAt = nowIso();
    }
    if (item.variantId) {
      const variant = db.products.flatMap((p: any) => p.variants || []).find((v: any) => v.id === item.variantId);
      if (variant) {
        variant.stockQuantity = Math.max(0, Number(variant.stockQuantity || 0) - Number(item.quantity));
      }
    }
  }
  db.save();
}

/**
 * Fulfill an order: create shipment, update quantities, notify customer.
 * Emits order.fulfilled hook when all items fulfilled.
 */
export async function fulfillOrder(input: any): Promise<OrderResult> {
  const { ok, error } = validateObject(fulfillOrderSchema, input);
  if (!ok) return { success: false, error };

  const { orderId, carrier, trackingNumber, items: fulfillItems, notifyCustomer } = input;
  const order = findOrder(orderId);
  if (!order) return { success: false, error: 'Order not found' };

  const shipmentId = `ship_${Date.now().toString(36)}`;
  const shipment: any = {
    id: shipmentId,
    orderId,
    carrier: carrier || '',
    trackingNumber: trackingNumber || '',
    status: 'shipped',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db.shipments.push(shipment);
  db.save();

  // Update fulfilled quantities
  const itemsToFulfill = fulfillItems || db.orderItems.filter((i: any) => i.orderId === orderId);
  for (const fi of itemsToFulfill) {
    let item: any = null;
    if (fi.itemId) {
      item = db.orderItems.find((i: any) => i.id === fi.itemId);
    }
    if (!item && fi.productId) {
      item = db.orderItems.find((i: any) => i.orderId === orderId && i.productId === fi.productId);
    }
    if (!item && fi.itemId === undefined && !fi.productId) {
      item = db.orderItems.find((i: any) => i.orderId === orderId);
    }
    if (!item) continue;
    const remaining = Number(item.quantity) - Number(item.quantityFulfilled || 0);
    const qtyToFulfill = fi.quantity !== undefined ? Math.min(Number(fi.quantity), remaining) : remaining;
    item.quantityFulfilled = Number(item.quantityFulfilled || 0) + qtyToFulfill;
    item.updatedAt = nowIso();
  }
  db.save();

  order.fulfillmentStatus = deriveFulfillmentStatus(order);
  order.status = order.fulfillmentStatus === 'fulfilled' ? 'fulfilled' : order.status;
  order.updatedAt = nowIso();
  db.save();

  // Timeline event
  db.orderTimelineEvents.push({
    id: `tl_${Date.now().toString(36)}`,
    orderId,
    storeId: order.storeId,
    event: 'order.fulfilled',
    actor: 'seller_dev',
    metadata: { shipmentId, carrier, trackingNumber },
    createdAt: nowIso(),
  });
  db.save();

  // Notify customer
  if (notifyCustomer) {
    await createNotification(order.storeId, order.customer?.email, 'order_fulfilled',
      'Order Fulfilled', `Your order ${order.orderNumber} has been fulfilled.`);
  }

  let hook: HookEvent = 'order.fulfilled';
  if (order.fulfillmentStatus !== 'fulfilled') hook = 'order.fulfilled'; // partial still emits
  await emit(hook, { orderId, orderNumber: order.orderNumber, storeId: order.storeId, shipmentId });

  return { success: true, order, shipment };
}

/**
 * Refund an order (full or partial). Optionally restock inventory.
 * Emits order.refunded hook.
 */
export async function refundOrder(input: any): Promise<OrderResult> {
  const { ok, error } = validateObject(refundOrderSchema, input);
  if (!ok) return { success: false, error };

  const { orderId, amount, reason, restock, transactionId } = input;
  const order = findOrder(orderId);
  if (!order) return { success: false, error: 'Order not found' };

  const refundId = `ref_${Date.now().toString(36)}`;
  const refund: any = {
    id: refundId,
    orderId,
    transactionId,
    amount,
    reason: reason || '',
    restock: restock || false,
    status: 'completed',
    processedAt: nowIso(),
    createdAt: nowIso(),
  };
  db.refunds.push(refund);
  db.save();

  // Create refund transaction
  const refundTxn: any = {
    id: `txn_${Date.now().toString(36)}`,
    orderId,
    type: 'refund',
    amount,
    currency: order.currency,
    status: 'completed',
    provider: 'manual',
    rawPayload: { refundId, reason },
    createdAt: nowIso(),
  };
  db.transactions.push(refundTxn);
  db.save();

  // Restock if requested
  if (restock) {
    const items = db.orderItems.filter((i: any) => i.orderId === orderId);
    const refundRatio = amount / order.total;
    for (const item of items) {
      const restockQty = Math.ceil(Number(item.quantity) * refundRatio);
      item.quantityRefunded = Number(item.quantityRefunded || 0) + restockQty;
      const product = db.products.find((p: any) => p.id === item.productId) as any;
      if (product) {
        product.inventory = Number(product.inventory || 0) + restockQty;
        product.updatedAt = nowIso();
      }
      item.updatedAt = nowIso();
    }
    db.save();
  }

  // Update order financial status
  const totalRefunded = db.refunds
    .filter((r: any) => r.orderId === orderId && r.status === 'completed')
    .reduce((sum, r) => sum + Number(r.amount), 0);
  if (totalRefunded >= order.total) {
    order.paymentStatus = 'refunded';
    order.status = 'refunded';
  } else {
    order.paymentStatus = 'partially_refunded';
    order.status = 'partially_refunded';
  }
  order.updatedAt = nowIso();
  db.save();

  // Timeline event
  db.orderTimelineEvents.push({
    id: `tl_${Date.now().toString(36)}`,
    orderId,
    storeId: order.storeId,
    event: 'order.refunded',
    actor: 'seller_dev',
    metadata: { amount, refundId, restock },
    createdAt: nowIso(),
  });
  db.save();

  await createNotification(order.storeId, order.customer?.email, 'order_refunded',
    'Order Refunded', `A refund of ₹${amount} has been processed for order ${order.orderNumber}.`);

  await emit('order.refunded', { orderId, orderNumber: order.orderNumber, storeId: order.storeId, amount, refundId });
  return { success: true, order, refund, transaction: refundTxn };
}

/**
 * Cancel an order.
 * Emits order.cancelled hook.
 */
export async function cancelOrder(input: any): Promise<OrderResult> {
  const { ok, error } = validateObject(cancelOrderSchema, input);
  if (!ok) return { success: false, error };

  const { orderId, reason } = input;
  const order = findOrder(orderId);
  if (!order) return { success: false, error: 'Order not found' };

  if (order.paymentStatus === 'paid' || order.fulfillmentStatus === 'fulfilled') {
    return { success: false, error: 'Cannot cancel a paid or fulfilled order' };
  }

  order.status = 'cancelled';
  order.paymentStatus = 'cancelled';
  order.fulfillmentStatus = 'cancelled';
  order.cancelledAt = nowIso();
  order.cancelledReason = reason || '';
  order.updatedAt = nowIso();
  db.save();

  // Timeline event
  db.orderTimelineEvents.push({
    id: `tl_${Date.now().toString(36)}`,
    orderId,
    storeId: order.storeId,
    event: 'order.cancelled',
    actor: 'seller_dev',
    metadata: { reason },
    createdAt: nowIso(),
  });
  db.save();

  await createNotification(order.storeId, order.customer?.email, 'order_cancelled',
    'Order Cancelled', `Your order ${order.orderNumber} has been cancelled.`);

  await emit('order.cancelled', { orderId, orderNumber: order.orderNumber, storeId: order.storeId, reason });
  return { success: true, order };
}

/**
 * Create a notification record.
 */
async function createNotification(storeId: string, customerEmail: string | undefined, type: string, subject: string, message: string): Promise<void> {
  const notif: any = {
    id: `not_${Date.now().toString(36)}`,
    storeId,
    customerEmail: customerEmail || '',
    type,
    subject,
    message,
    status: 'pending',
    createdAt: nowIso(),
  };
  db.notifications.push(notif);
  db.save();
}

function validateObject(schema: z.ZodTypeAny, obj: any): { ok: boolean; error?: string } {
  try {
    schema.parse(obj);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.errors?.map((err: any) => err.message).join(', ') };
  }
}

export {};