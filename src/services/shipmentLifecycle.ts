import { z } from 'zod';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import { SupabaseStorage } from './supabaseService.js';

/* =========================================================
 * Zod schemas
 * ========================================================= */

const carrierSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Carrier name is required'),
  service_name: z.string().optional(),
  api_key: z.string().optional(),
  api_secret: z.string().optional(),
  webhook_url: z.string().optional(),
  is_active: z.boolean().default(true),
});

const createShipmentSchema = z.object({
  order_id: z.string().min(1, 'Order ID is required'),
  carrier_id: z.string().optional(),
  carrier_name: z.string().optional(),
  service_name: z.string().optional(),
  shipping_address: z.object({
    name: z.string().optional(),
    address_line1: z.string().optional(),
    address_line2: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
    country: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().optional(),
  }).optional(),
  items: z.array(
    z.object({
      order_item_id: z.string().optional(),
      product_id: z.string().optional(),
      variant_id: z.string().optional(),
      title: z.string().min(1, 'Item title is required'),
      sku: z.string().optional(),
      quantity: z.number().int().positive().default(1),
    })
  ).min(1, 'At least one shipment item is required'),
  shipping_cost: z.number().nonnegative().default(0),
  estimated_delivery: z.string().optional(),
  notify_customer: z.boolean().default(true),
});

const updateShipmentSchema = z.object({
  id: z.string().min(1),
  carrier_id: z.string().optional(),
  carrier_name: z.string().optional(),
  service_name: z.string().optional(),
  status: z.enum(['created', 'label_generated', 'in_transit', 'out_for_delivery', 'delivered', 'exception', 'returned']).optional(),
  tracking_number: z.string().optional(),
  label_url: z.string().optional(),
  label_data: z.any().optional(),
  shipping_cost: z.number().nonnegative().optional(),
  estimated_delivery: z.string().optional(),
  delivered_at: z.string().optional(),
  exception_reason: z.string().optional(),
  notify_customer: z.boolean().default(true),
});

const generateLabelSchema = z.object({
  shipment_id: z.string().min(1),
  carrier_id: z.string().optional(),
  carrier_name: z.string().optional(),
});

const trackingUpdateSchema = z.object({
  shipment_id: z.string().min(1),
  status: z.enum(['created', 'label_generated', 'in_transit', 'out_for_delivery', 'delivered', 'exception', 'returned']),
  location: z.string().optional(),
  description: z.string().optional(),
  event_time: z.string().optional(),
  raw_payload: z.any().optional(),
  notify_customer: z.boolean().default(true),
});

/* =========================================================
 * Helpers
 * ========================================================= */

function nowIso(): string {
  return new Date().toISOString();
}

function findShipment(shipmentId: string): any {
  return db.shipments.find((s: any) => s.id === shipmentId);
}

function findOrder(orderId: string): any {
  return db.orders.find((o: any) => o.id === orderId);
}

/* =========================================================
 * Flow 9: Shipment Lifecycle Service
 * ========================================================= */

export interface ShipmentResult {
  success: boolean;
  shipment?: any;
  trackingEvent?: any;
  error?: string;
}

/**
 * Create a new shipment for an order.
 * Supports partial fulfillment (one order can have multiple shipments).
 * Emits shipment.created hook.
 */
export async function createShipment(input: any): Promise<ShipmentResult> {
  const { ok, error } = validateObject(createShipmentSchema, input);
  if (!ok) return { success: false, error };

  const {
    order_id,
    carrier_id,
    carrier_name,
    service_name,
    shipping_address,
    items,
    shipping_cost,
    estimated_delivery,
    notify_customer,
  } = input;

  const order = findOrder(order_id);
  if (!order) return { success: false, error: 'Order not found' };

  // Determine carrier_id
  let resolvedCarrierId = carrier_id;
  if (!resolvedCarrierId && carrier_name) {
    const existing = db.carriers.find(
      (c: any) => c.store_id === order.storeId && c.name === carrier_name
    );
    if (existing) {
      resolvedCarrierId = existing.id;
    } else {
      const newCarrier: any = {
        id: `carrier_${Date.now().toString(36)}`,
        store_id: order.storeId,
        name: carrier_name,
        service_name,
        is_active: true,
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      db.carriers.push(newCarrier);
      db.save();
      resolvedCarrierId = newCarrier.id;
    }
  }

  const shipmentId = `ship_${Date.now().toString(36)}`;
  const trackingNumber = `TRK${Date.now().toString(36).toUpperCase().slice(-10)}`;

  const shipment: any = {
    id: shipmentId,
    store_id: order.storeId,
    order_id,
    carrier_id: resolvedCarrierId,
    carrier_name,
    service_name,
    status: 'created',
    tracking_number: trackingNumber,
    shipping_address: shipping_address || {},
    shipping_cost,
    estimated_delivery,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.shipments.push(shipment);
  db.save();

  // Create shipment items
  const shipmentItems: any[] = items.map((it: any, idx: number) => ({
    id: `shi_${Date.now().toString(36)}_${idx}`,
    shipment_id: shipmentId,
    order_item_id: it.order_item_id,
    product_id: it.product_id,
    variant_id: it.variant_id,
    title: it.title,
    sku: it.sku,
    quantity: it.quantity,
    created_at: nowIso(),
  }));
  db.shipmentItems.push(...shipmentItems);
  db.save();

  // Emit tracking event
  const trackingEvent: any = {
    id: `ste_${Date.now().toString(36)}`,
    shipment_id: shipmentId,
    status: 'created',
    description: 'Shipment created',
    event_time: nowIso(),
    raw_payload: {},
    created_at: nowIso(),
  };
  db.shipmentTrackingEvents.push(trackingEvent);
  db.save();

  // Notify customer
  if (notify_customer) {
    const customerEmail = order.customer?.email || shipping_address?.email;
    if (customerEmail) {
      db.notifications.push({
        id: `not_${Date.now().toString(36)}`,
        store_id: order.storeId,
        customer_email: customerEmail,
        type: 'shipment_created',
        subject: 'Shipment Created',
        message: `Your shipment ${trackingNumber} has been created for order ${order.orderNumber}.`,
        status: 'sent',
        created_at: nowIso(),
        sent_at: nowIso(),
      });
      db.save();
    }
  }

  await emit('shipment.created', {
    shipmentId,
    orderId: order_id,
    storeId: order.storeId,
    trackingNumber,
    status: 'created',
  });

  return { success: true, shipment, trackingEvent };
}

/**
 * Update a shipment (status, label, cost, etc.).
 * Emits shipment.updated hook.
 */
export async function updateShipment(input: any): Promise<ShipmentResult> {
  const { ok, error } = validateObject(updateShipmentSchema, input);
  if (!ok) return { success: false, error };

  const { id, carrier_id, carrier_name, service_name, status, tracking_number, label_url, label_data, shipping_cost, estimated_delivery, delivered_at, exception_reason, notify_customer } = input;

  const shipment = findShipment(id);
  if (!shipment) return { success: false, error: 'Shipment not found' };

  const oldStatus = shipment.status;

  // Update fields
  if (carrier_id) shipment.carrier_id = carrier_id;
  if (carrier_name) shipment.carrier_name = carrier_name;
  if (service_name) shipment.service_name = service_name;
  if (status) shipment.status = status;
  if (tracking_number) shipment.tracking_number = tracking_number;
  if (label_url) shipment.label_url = label_url;
  if (label_data !== undefined) shipment.label_data = label_data;
  if (shipping_cost !== undefined) shipment.shipping_cost = shipping_cost;
  if (estimated_delivery) shipment.estimated_delivery = estimated_delivery;
  if (delivered_at) shipment.delivered_at = delivered_at;
  if (exception_reason !== undefined) shipment.exception_reason = exception_reason;
  shipment.updated_at = nowIso();
  db.save();

  // Emit tracking event for status changes
  if (status && status !== oldStatus) {
    const trackingEvent: any = {
      id: `ste_${Date.now().toString(36)}`,
      shipment_id: id,
      status,
      description: status === 'delivered' ? 'Shipment delivered' : `Status changed to ${status}`,
      event_time: nowIso(),
      raw_payload: {},
      created_at: nowIso(),
    };
    db.shipmentTrackingEvents.push(trackingEvent);
    db.save();

    // Notify customer
    if (notify_customer) {
      const order = findOrder(shipment.order_id);
      const customerEmail = order?.customer?.email || shipment.shipping_address?.email;
      if (customerEmail) {
        db.notifications.push({
          id: `not_${Date.now().toString(36)}`,
          store_id: shipment.store_id,
          customer_email: customerEmail,
          type: status === 'delivered' ? 'order_fulfilled' : 'shipment_tracking',
          subject: `Shipment ${status}`,
          message: `Your shipment ${shipment.tracking_number} status updated to ${status}.`,
          status: 'sent',
          created_at: nowIso(),
          sent_at: nowIso(),
        });
        db.save();
      }
    }
  }

  await emit('shipment.updated', {
    shipmentId: id,
    orderId: shipment.order_id,
    storeId: shipment.store_id,
    oldStatus,
    newStatus: status || shipment.status,
    trackingNumber: shipment.tracking_number,
  });

  return { success: true, shipment };
}

/**
 * Generate shipping label for a shipment.
 * Sets status to 'label_generated'.
 */
export async function generateLabel(input: any): Promise<ShipmentResult> {
  const { ok, error } = validateObject(generateLabelSchema, input);
  if (!ok) return { success: false, error };

  const { shipment_id, carrier_id, carrier_name } = input;
  const shipment = findShipment(shipment_id);
  if (!shipment) return { success: false, error: 'Shipment not found' };

  // Resolve carrier
  let resolvedCarrierId = carrier_id || shipment.carrier_id;
  if (!resolvedCarrierId && carrier_name) {
    const existing = db.carriers.find(
      (c: any) => c.store_id === shipment.store_id && c.name === carrier_name
    );
    if (existing) {
      resolvedCarrierId = existing.id;
    } else {
      const newCarrier: any = {
        id: `carrier_${Date.now().toString(36)}`,
        store_id: shipment.store_id,
        name: carrier_name,
        is_active: true,
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      db.carriers.push(newCarrier);
      db.save();
      resolvedCarrierId = newCarrier.id;
    }
  }

  if (resolvedCarrierId) shipment.carrier_id = resolvedCarrierId;
  if (carrier_name) shipment.carrier_name = carrier_name;

  // Generate real PDF shipping label / manifest slip & upload to Supabase order-documents bucket
  const carrierLabel = shipment.carrier_name || carrier_name || 'BlueDart Air';
  const pdfText = [
    '%PDF-1.4',
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length 120 >>\nstream\nBT /F1 11 Tf 42 780 Td (SHIPPING LABEL - ${shipment.tracking_number} | ${carrierLabel} | Order ${shipment.order_id}) Tj ET\nendstream\nendobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    'xref\n0 6\n0000000000 65535 f \ntrailer << /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF',
  ].join('\n');
  let labelUrl = `https://labels.sellerhub.in/${shipment.tracking_number}.pdf`;
  try {
    const up = await SupabaseStorage.uploadStoreAsset(
      Buffer.from(pdfText, 'utf8'),
      `${shipment.tracking_number}_label.pdf`,
      shipment.store_id || 'store_artisan_01',
      'manifests',
      'application/pdf',
      { shipmentId: shipment_id, orderId: shipment.order_id, trackingNumber: shipment.tracking_number, carrier: carrierLabel }
    );
    if (up?.publicUrl) labelUrl = up.publicUrl;
  } catch {}
  shipment.label_url = labelUrl;
  shipment.label_data = {
    barcode: `BAR${shipment.tracking_number}`,
    qr_code: `QR${shipment.tracking_number}`,
    generated_at: nowIso(),
  };
  shipment.status = 'label_generated';
  shipment.updated_at = nowIso();
  db.save();

  // Emit tracking event
  const trackingEvent: any = {
    id: `ste_${Date.now().toString(36)}`,
    shipment_id: shipment_id,
    status: 'label_generated',
    description: 'Shipping label generated',
    event_time: nowIso(),
    raw_payload: { label_url: labelUrl },
    created_at: nowIso(),
  };
  db.shipmentTrackingEvents.push(trackingEvent);
  db.save();

  await emit('shipment.updated', {
    shipmentId: shipment_id,
    orderId: shipment.order_id,
    storeId: shipment.store_id,
    oldStatus: 'created',
    newStatus: 'label_generated',
    trackingNumber: shipment.tracking_number,
  });

  return { success: true, shipment, trackingEvent };
}

/**
 * Process a tracking update from carrier webhook.
 * Updates shipment status and emits appropriate hooks.
 */
export async function processTrackingUpdate(input: any): Promise<ShipmentResult> {
  const { ok, error } = validateObject(trackingUpdateSchema, input);
  if (!ok) return { success: false, error };

  const { shipment_id, status, location, description, event_time, raw_payload, notify_customer } = input;

  const shipment = findShipment(shipment_id);
  if (!shipment) return { success: false, error: 'Shipment not found' };

  const oldStatus = shipment.status;
  shipment.status = status;
  shipment.updated_at = nowIso();

  if (status === 'delivered') shipment.delivered_at = nowIso();
  if (status === 'exception') shipment.exception_reason = description || 'Exception occurred';

  db.save();

  // Create tracking event
  const trackingEvent: any = {
    id: `ste_${Date.now().toString(36)}`,
    shipment_id,
    status,
    location: location || '',
    description: description || `Status updated to ${status}`,
    event_time: event_time || nowIso(),
    raw_payload: raw_payload || {},
    created_at: nowIso(),
  };
  db.shipmentTrackingEvents.push(trackingEvent);
  db.save();

  // Notify customer
  if (notify_customer) {
    const order = findOrder(shipment.order_id);
    const customerEmail = order?.customer?.email || shipment.shipping_address?.email;
    if (customerEmail) {
      const typeMap: Record<string, string> = {
        delivered: 'order_fulfilled',
        exception: 'shipment_exception',
        in_transit: 'shipment_tracking',
        out_for_delivery: 'shipment_tracking',
      };
      db.notifications.push({
        id: `not_${Date.now().toString(36)}`,
        store_id: shipment.store_id,
        customer_email: customerEmail,
        type: typeMap[status] || 'shipment_tracking',
        subject: `Shipment ${status}`,
        message: description || `Your shipment ${shipment.tracking_number} is now ${status}.`,
        status: 'sent',
        created_at: nowIso(),
        sent_at: nowIso(),
      });
      db.save();
    }
  }

  // Emit appropriate hook
  if (status === 'delivered') {
    await emit('shipment.delivered', {
      shipmentId: shipment_id,
      orderId: shipment.order_id,
      storeId: shipment.store_id,
      trackingNumber: shipment.tracking_number,
      deliveredAt: nowIso(),
    });
  } else if (status === 'exception') {
    await emit('shipment.exception', {
      shipmentId: shipment_id,
      orderId: shipment.order_id,
      storeId: shipment.store_id,
      trackingNumber: shipment.tracking_number,
      reason: description || 'Exception occurred',
    });
  } else {
    await emit('shipment.updated', {
      shipmentId: shipment_id,
      orderId: shipment.order_id,
      storeId: shipment.store_id,
      oldStatus,
      newStatus: status,
      trackingNumber: shipment.tracking_number,
    });
  }

  return { success: true, shipment, trackingEvent };
}

/**
 * List shipments for a store with optional order filter and status filter.
 */
export async function listShipments(params: {
  storeId: string;
  orderId?: string;
  status?: string;
}): Promise<{ success: boolean; shipments: any[]; total: number }> {
  const { storeId, orderId, status } = params;
  let shipments = db.shipments.filter((s: any) => s.store_id === storeId);
  if (orderId) shipments = shipments.filter((s: any) => s.order_id === orderId);
  if (status) shipments = shipments.filter((s: any) => s.status === status);
  shipments.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return { success: true, shipments, total: shipments.length };
}

/**
 * Get shipment details with items and tracking events.
 */
export async function getShipmentDetail(shipmentId: string): Promise<{ success: boolean; shipment?: any; items?: any[]; trackingEvents?: any[]; error?: string }> {
  const shipment = findShipment(shipmentId);
  if (!shipment) return { success: false, error: 'Shipment not found' };

  const items = db.shipmentItems.filter((i: any) => i.shipment_id === shipmentId);
  const trackingEvents = db.shipmentTrackingEvents
    .filter((t: any) => t.shipment_id === shipmentId)
    .sort((a: any, b: any) => new Date(a.event_time).getTime() - new Date(b.event_time).getTime());

  return { success: true, shipment, items, trackingEvents };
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