import { z } from 'zod';
import { Router, Request, Response } from 'express';
import { db } from '../db/database.js';
import { isSupabaseConfigured } from '../services/supabaseService.js';
import { tenantContextMiddleware } from '../middleware/tenantContext.js';
import { requireBuyerAuth } from '../middleware/buyerAuth.js';
import { requireAuth } from '../middleware/auth.js';
import { ingestData } from '../functions/ingestData.js';
import {
  createStoreSchema,
  updateStoreSchema,
  addressSchema,
  feedbackRateSchema,
  buyerLoginSchema,
  buyerRegisterSchema,
  guestOrderSchema,
  consentSchema
} from '../lib/validationSchemas.js';
import { createOrder, updatePayment, fulfillOrder, refundOrder, cancelOrder } from '../services/orderLifecycle.js';
import { createShipment, updateShipment, generateLabel, processTrackingUpdate, listShipments, getShipmentDetail } from '../services/shipmentLifecycle.js';

export const apiRoutes = Router();

/* ------------------------------------------------------------------ */
/* Global middleware for all /api routes                              */
/* ------------------------------------------------------------------ */
apiRoutes.use((req: Request, res: Response, next) => {
  res.set('x-request-id', (req.headers['x-request-id'] as string) || `req_${Date.now()}`);
  next();
});

// Require seller auth for protected API routes
// Require seller auth for protected API routes
apiRoutes.use(["/stores", "/products", "/orders", "/editor", "/v1/ingest", "/v1/sync", "/customers", "/shipments", "/transactions", "/discounts"], requireAuth);

/* ================================================================== */
/* INGESTION API                                                      */
/* ================================================================== */
apiRoutes.post('/v1/ingest/store-details', async (req: Request, res: Response) => {
  const { ok, error } = validateObject(createStoreSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });
  const result = await ingestData({ source: 'store-details', data: [req.body] });
  res.status(result.success ? 200 : 400).json(result);
});

apiRoutes.post('/v1/ingest/products', async (req: Request, res: Response) => {
  const data = Array.isArray(req.body) ? req.body : [req.body];
  const result = await ingestData({ source: 'products', data });
  res.status(result.success ? 200 : 400).json(result);
});

apiRoutes.post('/v1/ingest/categories', async (req: Request, res: Response) => {
  const result = await ingestData({ source: 'categories', data: req.body || [] });
  res.status(result.success ? 200 : 400).json(result);
});

apiRoutes.post('/v1/ingest/collections', async (req: Request, res: Response) => {
  const data = Array.isArray(req.body) ? req.body : [req.body];
  if (!db.categories) db.categories = [];
  const cats = db.categories as any[];
  for (const c of data) {
    const exists = cats.find((x: any) => x.id === c.id || x.slug === c.slug);
    if (!exists) cats.push({ ...c, createdAt: new Date().toISOString() });
  }
  db.save();
  res.json({ success: true, inserted: data.length });
});

apiRoutes.post('/v1/ingest/customers', async (req: Request, res: Response) => {
  const data = Array.isArray(req.body) ? req.body : [req.body];
  const result = await ingestData({ source: 'customers', data });
  res.status(result.success ? 200 : 400).json(result);
});

apiRoutes.post('/v1/ingest/orders', async (req: Request, res: Response) => {
  const data = Array.isArray(req.body) ? req.body : [req.body];
  const result = await ingestData({ source: 'orders', data });
  res.status(result.success ? 200 : 400).json(result);
});

apiRoutes.post('/v1/ingest/transactions', async (req: Request, res: Response) => {
  const data = Array.isArray(req.body) ? req.body : [req.body];
  const result = await ingestData({ source: 'transactions', data });
  res.status(result.success ? 200 : 400).json(result);
});

apiRoutes.post('/v1/ingest/shipments', async (req: Request, res: Response) => {
  const data = Array.isArray(req.body) ? req.body : [req.body];
  const result = await ingestData({ source: 'transactions', data }); // reuse walletTransactions bucket
  res.status(result.success ? 200 : 400).json(result);
});

/* ================================================================== */
/* SYNC API                                                             */
/* ================================================================== */
apiRoutes.post('/v1/sync/run', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { clientId, baseVersion, mutations } = req.body || {};
  const result = await ingestData({
    source: 'transactions',
    data: (mutations || []).map((m: any) => ({ ...m.payload, entity: m.entity, version: m.version }))
  } as any);
  res.json({ applied: result.inserted, results: result.errors.map((e) => ({ status: 'error', error: e })) });
});

apiRoutes.get('/v1/sync/history', tenantContextMiddleware, (_req: Request, res: Response) => {
  res.json({ history: (db as any).syncLogs || [] });
});

apiRoutes.post('/v1/sync/mapping', tenantContextMiddleware, (_req: Request, res: Response) => {
  res.json({ success: true, updated: 0 });
});

apiRoutes.post('/v1/sync/resolve-conflict', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { entity, id, version, payload } = req.body || {};
  db.save();
  res.json({ resolved: true, entity, id, version });
});

/* ================================================================== */
/* SELLER HUB CRUD API                                                 */
/* ================================================================== */
apiRoutes.get('/stores', tenantContextMiddleware, (_req: Request, res: Response) => {
  res.json({
    success: true,
    items: db.stores.map((s: any) => ({ id: s.id, name: s.name, slug: s.slug })),
    total: db.stores.length
  });
});

apiRoutes.post('/stores', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { ok, error } = validateObject(createStoreSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });
  const result = await ingestData({ source: 'store-details', data: [req.body] });
  res.status(result.success ? 200 : 400).json(result);
});

apiRoutes.get('/stores/:storeId', tenantContextMiddleware, (req: Request, res: Response) => {
  const store = db.stores.find((s: any) => s.id === req.params.storeId || s.slug === req.params.storeId);
  res.json({ success: true, store });
});

apiRoutes.patch('/stores/:storeId', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { ok, error } = validateObject(updateStoreSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });
  const store = db.stores.find((s: any) => s.id === req.params.storeId || s.slug === req.params.storeId);
  if (!store) return res.status(404).json({ success: false, error: 'Store not found' });
  Object.assign(store, req.body);
  db.save();
  res.json({ success: true, store });
});

apiRoutes.delete('/stores/:storeId', tenantContextMiddleware, (req: Request, res: Response) => {
  const idx = db.stores.findIndex((s: any) => s.id === req.params.storeId || s.slug === req.params.storeId);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Store not found' });
  db.stores.splice(idx, 1);
  db.save();
  res.json({ success: true, deleted: true });
});

apiRoutes.get('/products', tenantContextMiddleware, (_req: Request, res: Response) => {
  res.json({
    success: true,
    items: db.products.map((p: any) => p),
    total: db.products.length
  });
});

apiRoutes.post('/products', tenantContextMiddleware, async (req: Request, res: Response) => {
  const productSchema = z.object({
    title: z.string().min(1, 'Title is required'),
    handle: z.string().optional(),
    description: z.string().optional(),
    price: z.number().nonnegative().optional(),
  });
  const { ok, error } = validateObject(productSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });
  const productId = `prod_${Date.now().toString(36)}`;
  const product: any = {
    id: productId,
    ...req.body,
    createdAt: new Date().toISOString(),
  };
  db.products.push(product);
  db.save();
  res.status(201).json({ success: true, product });
});

apiRoutes.get('/products/:productId', tenantContextMiddleware, (req: Request, res: Response) => {
  const product = db.products.find((p: any) => p.id === req.params.productId);
  res.json({ success: true, product });
});

apiRoutes.patch('/products/:productId', tenantContextMiddleware, (req: Request, res: Response) => {
  const product = db.products.find((p: any) => p.id === req.params.productId);
  if (!product) return res.status(404).json({ success: false, error: 'Product not found' });
  Object.assign(product, req.body);
  db.save();
  res.json({ success: true, product });
});

apiRoutes.get('/orders', tenantContextMiddleware, (_req: Request, res: Response) => {
  res.json({
    success: true,
    items: db.orders.map((o: any) => o),
    total: db.orders.length
  });
});

apiRoutes.post('/orders', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await createOrder(req.body);
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.status(201).json(result);
});

// ORDER PAGE - must come before /orders/:orderId to avoid route matching conflicts
apiRoutes.get('/orders/page', tenantContextMiddleware, async (_req: Request, res: Response) => {
  const { storeId } = (_req as any).tenant || {};
  let orders = db.orders.filter((o: any) => o.storeId === storeId);

  // Filters
  const { q, status, paymentStatus, from, to, sort = 'createdAt', dir = 'desc', storeId: queryStoreId } = (_req as any).query || {};
  if (queryStoreId) {
    orders = orders.filter((o: any) => o.storeId === queryStoreId);
  }
  if (q) {
    const query = String(q).toLowerCase();
    orders = orders.filter((o: any) =>
      (o.orderNumber || '').toLowerCase().includes(query) ||
      (o.customer?.name || '').toLowerCase().includes(query) ||
      (o.customer?.email || '').toLowerCase().includes(query)
    );
  }
  if (status) orders = orders.filter((o: any) => o.status === status);
  if (paymentStatus) orders = orders.filter((o: any) => o.paymentStatus === paymentStatus);
  if (from) orders = orders.filter((o: any) => new Date(o.createdAt) >= new Date(from));
  if (to) orders = orders.filter((o: any) => new Date(o.createdAt) <= new Date(to));

  orders.sort((a: any, b: any) => {
    const av = new Date(a[sort] || a.createdAt).getTime();
    const bv = new Date(b[sort] || b.createdAt).getTime();
    return dir === 'asc' ? av - bv : bv - av;
  });

  const page = Number((_req as any).query.page) || 1;
  const limit = Number((_req as any).query.limit) || 20;
  const start = (page - 1) * limit;
  const paginated = orders.slice(start, start + limit);

  res.json({
    success: true,
    items: paginated,
    total: orders.length,
    page,
    limit,
    pages: Math.ceil(orders.length / limit),
  });
});

apiRoutes.get('/orders/:orderId', tenantContextMiddleware, (req: Request, res: Response) => {
  const order = db.orders.find((o: any) => o.id === req.params.orderId);
  res.json({ success: true, order });
});

apiRoutes.patch('/orders/:orderId', tenantContextMiddleware, (req: Request, res: Response) => {
  const order = db.orders.find((o: any) => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
  Object.assign(order, req.body);
  db.save();
  res.json({ success: true, order });
});

/* ================================================================== */
/* ORDER LIFECYCLE (Flow 7)                                           */
/* ================================================================== */
apiRoutes.post('/orders/:orderId/payment', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await updatePayment({ ...req.body, orderId: req.params.orderId });
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json({ success: true, order: result.order, transaction: result.transaction });
});

apiRoutes.post('/orders/:orderId/fulfill', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await fulfillOrder({ ...req.body, orderId: req.params.orderId });
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json({ success: true, order: result.order, shipment: result.shipment });
});

apiRoutes.post('/orders/:orderId/refund', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await refundOrder({ ...req.body, orderId: req.params.orderId });
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json({ success: true, order: result.order, refund: result.refund, transaction: result.transaction });
});

apiRoutes.post('/orders/:orderId/cancel', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await cancelOrder({ ...req.body, orderId: req.params.orderId });
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json({ success: true, order: result.order });
});

/* ================================================================== */
/* SHIPMENT LIFECYCLE (Flow 9)                                        */
/* ================================================================== */
apiRoutes.get('/shipments', tenantContextMiddleware, async (_req: Request, res: Response) => {
  const { storeId } = (_req as any).tenant || {};
  const { orderId, status } = _req.query as any;
  const orderIdStr = Array.isArray(orderId) ? orderId[0] : orderId;
  const statusStr = Array.isArray(status) ? status[0] : status;
  const result = await listShipments({ storeId, orderId: orderIdStr, status: statusStr });
  res.json(result);
});

apiRoutes.post('/shipments', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await createShipment(req.body);
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.status(201).json(result);
});

apiRoutes.get('/shipments/:shipmentId', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await getShipmentDetail(String(req.params.shipmentId));
  if (!result.success) return res.status(404).json({ success: false, error: result.error });
  res.json(result);
});

apiRoutes.patch('/shipments/:shipmentId', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await updateShipment({ ...req.body, id: req.params.shipmentId });
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json(result);
});

apiRoutes.post('/shipments/:shipmentId/label', tenantContextMiddleware, async (req: Request, res: Response) => {
  const result = await generateLabel({ ...req.body, shipment_id: req.params.shipmentId });
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json(result);
});

/* ================================================================== */
/* ORDER PAGE (Flow 8) - List, filters, search, detail, timeline, notes */
/* ================================================================== */
apiRoutes.get('/orders/:orderId/detail', tenantContextMiddleware, (req: Request, res: Response) => {
  const order = db.orders.find((o: any) => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
  const items = db.orderItems.filter((i: any) => i.orderId === order.id);
  const shipments = db.shipments.filter((s: any) => s.orderId === order.id);
  const transactions = db.transactions.filter((t: any) => t.orderId === order.id);
  const refunds = db.refunds.filter((r: any) => r.orderId === order.id);
  const notes = db.orderNotes.filter((n: any) => n.orderId === order.id).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const timeline = db.orderTimelineEvents.filter((t: any) => t.orderId === order.id).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.json({
    success: true,
    order,
    items,
    shipments,
    transactions,
    refunds,
    notes,
    timeline,
  });
});

apiRoutes.post('/orders/:orderId/notes', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { note, authorName, isInternal } = req.body || {};
  if (!note) return res.status(400).json({ success: false, error: 'Note is required' });
  const order = db.orders.find((o: any) => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ success: false, error: 'Order not found' });

  const noteId = `note_${Date.now().toString(36)}`;
  const noteObj: any = {
    id: noteId,
    orderId: req.params.orderId,
    storeId: order.storeId,
    authorId: (req as any).auth?.userId || 'seller_dev',
    authorName: authorName || 'Seller',
    note,
    isInternal: isInternal !== false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db.orderNotes.push(noteObj);
  db.save();

  await emitTimelineEvent(order.storeId, order.id, 'note.added', authorName || 'Seller', { noteId });

  res.status(201).json({ success: true, note: noteObj });
});

apiRoutes.patch('/orders/:orderId/notes/:noteId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { note, authorName, isInternal } = req.body || {};
  const noteObj = db.orderNotes.find((n: any) => n.id === req.params.noteId && n.orderId === req.params.orderId);
  if (!noteObj) return res.status(404).json({ success: false, error: 'Note not found' });
  if (note) noteObj.note = note;
  if (authorName) noteObj.authorName = authorName;
  if (isInternal !== undefined) noteObj.isInternal = isInternal;
  noteObj.updatedAt = nowIso();
  db.save();
  res.json({ success: true, note: noteObj });
});

apiRoutes.delete('/orders/:orderId/notes/:noteId', tenantContextMiddleware, (req: Request, res: Response) => {
  const idx = db.orderNotes.findIndex((n: any) => n.id === req.params.noteId && n.orderId === req.params.orderId);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Note not found' });
  db.orderNotes.splice(idx, 1);
  db.save();
  res.json({ success: true, deleted: true });
});

function nowIso(): string {
  return new Date().toISOString();
}

async function emitTimelineEvent(storeId: string, orderId: string, event: string, actor: string, metadata: any = {}): Promise<void> {
  const ev: any = {
    id: `tl_${Date.now().toString(36)}`,
    orderId,
    storeId,
    event,
    actor,
    metadata,
    createdAt: nowIso(),
  };
  db.orderTimelineEvents.push(ev);
  db.save();
}

export {};

// Customer routes are fully implemented in src/routes/customerRoutes.ts (Flow 11)

apiRoutes.get('/shipments', tenantContextMiddleware, (_req: Request, res: Response) => {
  res.json({ success: true, items: [], total: 0 });
});

apiRoutes.get('/shipments/:shipmentId', tenantContextMiddleware, (_req: Request, res: Response) => {
  res.json({ success: true, shipment: null });
});



apiRoutes.get('/discounts', tenantContextMiddleware, (_req: Request, res: Response) => {
  res.json({ success: true, items: db.coupons || [], total: (db.coupons || []).length });
});

/* ================================================================== */
/* OFFLINE SYNC API                                                     */
/* ================================================================== */
apiRoutes.post('/editor/:storeId/sync', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { clientId, baseVersion, mutations } = req.body || {};
  const result = await ingestData({
    source: 'transactions',
    data: (mutations || []).map((m: any) => ({ ...m.payload }))
  } as any);
  res.json({ applied: result.inserted, results: result.errors.map((e) => ({ status: 'error', error: e })) });
});

apiRoutes.post('/editor/:storeId/ai/generate', tenantContextMiddleware, async (_req: Request, res: Response) => {
  res.json({ success: true, generated: { message: 'AI generate placeholder' } });
});

apiRoutes.post('/editor/:storeId/publish', tenantContextMiddleware, async (req: Request, res: Response) => {
  res.json({ success: true, published: true, snapshotId: `snap_${Date.now()}` });
});

apiRoutes.post('/editor/:storeId/rollback/:snapshotId', tenantContextMiddleware, async (req: Request, res: Response) => {
  res.json({ success: true, restored: true, snapshotId: req.params.snapshotId });
});

/* ================================================================== */
/* STOREFRONT API                                                       */
/* ================================================================== */
apiRoutes.get('/storefront/:storeSlug/page', (_req: Request, res: Response) => {
  const store = db.stores.find((s: any) => s.slug === _req.params.storeSlug);
  res.json({ success: true, pageHtml: '', theme: store?.themeConfig || {}, settings: {} });
});

apiRoutes.get('/storefront/:storeSlug/product/:handle', (_req: Request, res: Response) => {
  const product = db.products.find((p: any) => p.slug === _req.params.handle);
  res.json({ success: true, product, reviews: [] });
});

apiRoutes.get('/storefront/:storeSlug/collection/:slug', (_req: Request, res: Response) => {
  res.json({ success: true, collection: {}, products: [] });
});

apiRoutes.get('/storefront/:storeSlug/content/:contentTypeSlug', (_req: Request, res: Response) => {
  res.json({ success: true, entries: [] });
});

apiRoutes.post('/storefront/:storeSlug/cart', async (_req: Request, res: Response) => {
  res.json({ success: true, cart: {} });
});

apiRoutes.post('/storefront/:storeSlug/checkout/initiate', async (_req: Request, res: Response) => {
  res.json({ success: true, checkoutUrl: '', orderId: '' });
});

/* ================================================================== */
/* CARRIERS                                                             */
/* ================================================================== */
apiRoutes.get('/carriers', tenantContextMiddleware, (_req: Request, res: Response) => {
  const { storeId } = (_req as any).tenant || {};
  const carriers = db.carriers.filter((c: any) => c.store_id === storeId);
  res.json({ success: true, carriers, total: carriers.length });
});

apiRoutes.post('/carriers', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const { name, service_name, api_key, api_secret, webhook_url, is_active } = req.body;
  const carrierId = `carrier_${Date.now().toString(36)}`;
  const carrier: any = {
    id: carrierId,
    store_id: storeId,
    name: name || '',
    service_name: service_name || '',
    api_key: api_key || '',
    api_secret: api_secret || '',
    webhook_url: webhook_url || '',
    is_active: is_active !== false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  db.carriers.push(carrier);
  db.save();
  res.status(201).json({ success: true, carrier });
});

apiRoutes.get('/carriers/:carrierId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const carrier = db.carriers.find((c: any) => c.id === req.params.carrierId && c.store_id === storeId);
  if (!carrier) return res.status(404).json({ success: false, error: 'Carrier not found' });
  res.json({ success: true, carrier });
});

apiRoutes.patch('/carriers/:carrierId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const carrier = db.carriers.find((c: any) => c.id === req.params.carrierId && c.store_id === storeId);
  if (!carrier) return res.status(404).json({ success: false, error: 'Carrier not found' });
  Object.assign(carrier, req.body, { updated_at: new Date().toISOString() });
  db.save();
  res.json({ success: true, carrier });
});

apiRoutes.delete('/carriers/:carrierId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const idx = db.carriers.findIndex((c: any) => c.id === req.params.carrierId && c.store_id === storeId);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Carrier not found' });
  db.carriers.splice(idx, 1);
  db.save();
  res.json({ success: true, deleted: true });
});

/* ================================================================== */
/* SHIPPING ZONES                                                       */
/* ================================================================== */
apiRoutes.get('/shipping-zones', tenantContextMiddleware, (_req: Request, res: Response) => {
  const { storeId } = (_req as any).tenant || {};
  const zones = db.shippingZones.filter((z: any) => z.store_id === storeId);
  res.json({ success: true, zones, total: zones.length });
});

apiRoutes.post('/shipping-zones', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const { name, pincode_start, pincode_end, rate, delivery_days, is_active } = req.body;
  const zoneId = `zone_${Date.now().toString(36)}`;
  const zone: any = {
    id: zoneId,
    store_id: storeId,
    name: name || '',
    slug: zoneId,
    pincode_start: pincode_start || '',
    pincode_end: pincode_end || '',
    rate: rate || 0,
    delivery_days: delivery_days || '',
    is_active: is_active !== false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  db.shippingZones.push(zone);
  db.save();
  res.status(201).json({ success: true, zone });
});

apiRoutes.get('/shipping-zones/:zoneId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const zone = db.shippingZones.find((z: any) => z.id === req.params.zoneId && z.store_id === storeId);
  if (!zone) return res.status(404).json({ success: false, error: 'Shipping zone not found' });
  res.json({ success: true, zone });
});

apiRoutes.patch('/shipping-zones/:zoneId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const zone = db.shippingZones.find((z: any) => z.id === req.params.zoneId && z.store_id === storeId);
  if (!zone) return res.status(404).json({ success: false, error: 'Shipping zone not found' });
  Object.assign(zone, req.body, { updated_at: new Date().toISOString() });
  db.save();
  res.json({ success: true, zone });
});

apiRoutes.delete('/shipping-zones/:zoneId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const idx = db.shippingZones.findIndex((z: any) => z.id === req.params.zoneId && z.store_id === storeId);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Shipping zone not found' });
  db.shippingZones.splice(idx, 1);
  db.save();
  res.json({ success: true, deleted: true });
});

/* ================================================================== */
/* FULFILLMENT EXCEPTIONS                                               */
/* ================================================================== */
apiRoutes.get('/fulfillment-exceptions', tenantContextMiddleware, (_req: Request, res: Response) => {
  const { storeId } = (_req as any).tenant || {};
  const exceptions = db.fulfillmentExceptions.filter((e: any) => e.store_id === storeId);
  res.json({ success: true, exceptions, total: exceptions.length });
});

apiRoutes.post('/fulfillment-exceptions', tenantContextMiddleware, async (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const { shipment_id, order_id, exception_type, reason, resolved_at } = req.body;
  const exceptionId = `exc_${Date.now().toString(36)}`;
  const exception: any = {
    id: exceptionId,
    store_id: storeId,
    shipment_id: shipment_id || '',
    order_id: order_id || '',
    exception_type: exception_type || 'delivery_failure',
    reason: reason || '',
    resolved_at: resolved_at || null,
    status: 'open',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  db.fulfillmentExceptions.push(exception);
  db.save();
  res.status(201).json({ success: true, exception });
});

apiRoutes.patch('/fulfillment-exceptions/:exceptionId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const exception = db.fulfillmentExceptions.find((e: any) => e.id === req.params.exceptionId && e.store_id === storeId);
  if (!exception) return res.status(404).json({ success: false, error: 'Exception not found' });
  Object.assign(exception, req.body, { updated_at: new Date().toISOString() });
  db.save();
  res.json({ success: true, exception });
});

apiRoutes.delete('/fulfillment-exceptions/:exceptionId', tenantContextMiddleware, (req: Request, res: Response) => {
  const { storeId } = (req as any).tenant || {};
  const idx = db.fulfillmentExceptions.findIndex((e: any) => e.id === req.params.exceptionId && e.store_id === storeId);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Exception not found' });
  db.fulfillmentExceptions.splice(idx, 1);
  db.save();
  res.json({ success: true, deleted: true });
});

/* ================================================================== */
/* WEBHOOKS                                                             */
/* ================================================================== */
apiRoutes.post('/webhooks/stripe', async (_req: Request, res: Response) => {
  res.json({ success: true, status: 'received' });
});

apiRoutes.post('/webhooks/carrier', async (_req: Request, res: Response) => {
  const result = await processTrackingUpdate(_req.body);
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json({ success: true, status: 'processed', shipment: result.shipment, trackingEvent: result.trackingEvent });
});

apiRoutes.post('/webhooks/external', async (_req: Request, res: Response) => {
  res.json({ success: true, status: 'received' });
});

apiRoutes.post('/webhooks/flow', tenantContextMiddleware, async (_req: Request, res: Response) => {
  res.json({ success: true, executed: true });
});

/* ------------------------------------------------------------------ */
/* Helper                                                               */
/* ------------------------------------------------------------------ */
function validateObject(schema: any, obj: any): { ok: boolean; error?: string } {
  try {
    schema.parse(obj);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.errors?.map((err: any) => err.message).join(', ') };
  }
}

export {};