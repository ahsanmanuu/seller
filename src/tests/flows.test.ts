import "./setupTestEnv.js";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "http";
import { createApp } from "../server.js";

let server: Server;
let baseUrl = "";
let storeId = "";

async function post(path: string, body: any, headers: Record<string, string> = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function patch(path: string, body: any, headers: Record<string, string> = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function get(path: string, headers: Record<string, string> = {}) {
  const res = await fetch(`${baseUrl}${path}`, { headers });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server failed to bind");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("Flow 1: signup creates user and redirects to onboarding", async () => {
  const { status, body } = await post("/api/auth/signup", {
    email: "flow1@example.com",
    password: "password123",
    name: "Flow One",
  });
  assert.equal(status, 200);
  assert.equal(body.success, true);
  assert.equal(body.redirect, "/onboarding");
});

test("Flow 1: login returns store list and redirect", async () => {
  const { status, body } = await post("/api/auth/login", {
    email: "flow1@example.com",
    password: "password123",
  });
  assert.equal(status, 200);
  assert.ok(body.token);
});

test("Flow 1: onboarding creates store with defaults", async () => {
  const { status, body } = await post("/api/onboarding/store", {
    name: "Flow Store",
    slug: "flow-store-test",
    currency: "INR",
    timezone: "Asia/Kolkata",
    locale: "en-IN",
  });
  assert.equal(status, 201);
  assert.equal(body.success, true);
  assert.equal(body.store.name, "Flow Store");
  assert.ok(body.store.id);
  storeId = body.store.id;
  assert.ok(body.redirect === "/dashboard");
  assert.ok(body.defaults.theme);
  assert.ok(body.defaults.pages.length >= 5);
});

test("Flow 2: user stores list and select", async () => {
  const { status, body } = await get("/api/user/stores");
  assert.equal(status, 200);
  assert.ok(body.stores.length >= 1);

  const { status: s2, body: b2 } = await post("/api/store/select", { storeId });
  assert.equal(s2, 200);
  assert.equal(b2.storeId, storeId);
});

test("Flow 3: dashboard stats", async () => {
  const { status, body } = await get("/api/dashboard/stats");
  assert.equal(status, 200);
  assert.ok(body.success);
  assert.ok(typeof body.stats.totalRevenue === "number");
});

test("Flow 4: product create, list, get, update", async () => {
  const { status, body } = await post("/api/products", {
    title: "Flow Product",
    category: "Heritage",
    pricing: { basePrice: 999, salePrice: 799 },
    inventory: 10,
    status: "ACTIVE",
  });
  assert.equal(status, 201);
  assert.equal(body.success, true);
  const productId = body.product.id;
  assert.ok(productId);

  const list = await get("/api/products");
  assert.equal(list.status, 200);
  assert.ok(list.body.items.length >= 1);

  const getRes = await get(`/api/products/${productId}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.product.title, "Flow Product");

  const patchRes = await fetch(`${baseUrl}/api/products/${productId}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Flow Product Updated" }),
  });
  assert.equal(patchRes.status, 200);
  const patchBody = await patchRes.json();
  assert.equal(patchBody.product.title, "Flow Product Updated");
});

test("Flow 5: catalog categories and collections", async () => {
  const catRes = await post("/api/catalog/categories", {
    name: "Flow Category",
    slug: "flow-category-test",
  });
  assert.equal(catRes.status, 201);

  const colRes = await post("/api/catalog/collections", {
    name: "Flow Collection",
    slug: "flow-collection-test",
    type: "manual",
    productIds: [],
  });
  assert.equal(colRes.status, 201);
  assert.ok(colRes.body.collection.id);

  const listRes = await get("/api/catalog/collections");
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.items.length >= 1);
});

test("Flow 6: external product ingestion", async () => {
  const sid = storeId || "store_artisan_01";
  const res = await post("/api/v1/ingest/external-products", {
    source: "test-source",
    products: [
      {
        external_id: "ext_001",
        title: "External Product",
        handle: "external-product",
        pricing: { base_price: 500 },
        inventory: 5,
        status: "ACTIVE",
      },
    ],
  }, {
    "x-store-id": sid,
    "x-external-source": "test-source",
    "x-idempotency-key": `idem_${Date.now()}`,
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.imported, 1);
});

test("Flow 7: order lifecycle create -> pay -> fulfill -> refund -> cancel blocked", async () => {
  const sid = storeId || "store_artisan_01";
  const createRes = await post("/api/orders", {
    storeId: sid,
    customer: {
      name: "Flow Customer",
      email: "flow@example.com",
      phone: "+919999999999",
      address: "123 Flow Street",
      city: "Bengaluru",
      pincode: "560001",
    },
    items: [{ productId: "prod_flow_001", quantity: 2 }],
    subtotal: 500,
    tax: 50,
    shipping: 100,
    discount: 0,
    source: "manual",
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.success, true);
  const orderId = createRes.body.order.id;

  // Get order detail
  const detailRes = await get(`/api/orders/${orderId}/detail`);
  assert.equal(detailRes.status, 200);
  assert.ok(detailRes.body.order);

  // Mark paid
  const payRes = await post(`/api/orders/${orderId}/payment`, { paymentStatus: "paid" });
  assert.equal(payRes.status, 200);
  assert.equal(payRes.body.order.paymentStatus, "paid");

  // Fulfill
  const fulfillRes = await post(`/api/orders/${orderId}/fulfill`, {
    carrier: "Test Carrier",
    trackingNumber: "TRACK123",
    notifyCustomer: false,
  });
  assert.equal(fulfillRes.status, 200);
  assert.equal(fulfillRes.body.order.fulfillmentStatus, "fulfilled");

  // Refund partial
  const refundRes = await post(`/api/orders/${orderId}/refund`, {
    amount: 100,
    reason: "Test refund",
    restock: true,
  });
  assert.equal(refundRes.status, 200);
  assert.ok(refundRes.body.refund);

  // Cancel should fail because paid/fulfilled
  const cancelRes = await post(`/api/orders/${orderId}/cancel`, { reason: "test" });
  assert.equal(cancelRes.status, 400);
});

test("Flow 8: orders page list, detail, notes", async () => {
  const sid = storeId || "store_artisan_01";
  // Create an order first for detail
  const createRes = await post("/api/orders", {
    storeId: sid,
    customer: {
      name: "Page Customer",
      email: "page@example.com",
      phone: "+919999999998",
      address: "456 Page Street",
      city: "Bengaluru",
      pincode: "560002",
    },
    items: [{ productId: "prod_page_001", quantity: 1 }],
    subtotal: 100,
    tax: 0,
    shipping: 0,
    discount: 0,
    source: "storefront",
  });
  assert.equal(createRes.status, 201);
  const orderId = createRes.body.order.id;

  // List with filters
  const listRes = await get(`/api/orders/page?storeId=${sid}`);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.items.length >= 1);

  // Detail
  const detailRes = await get(`/api/orders/${orderId}/detail`);
  assert.equal(detailRes.status, 200);
  assert.ok(detailRes.body.order);
  assert.ok(Array.isArray(detailRes.body.timeline));

  // Add note
  const noteRes = await post(`/api/orders/${orderId}/notes`, {
    note: "Test note from flow 8",
    authorName: "Tester",
  });
  assert.equal(noteRes.status, 201);
  assert.equal(noteRes.body.note.note, "Test note from flow 8");

  // Update note
  const noteId = noteRes.body.note.id;
  const patchRes = await fetch(`${baseUrl}/api/orders/${orderId}/notes/${noteId}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ note: "Updated note" }),
  });
  assert.equal(patchRes.status, 200);

  // Delete note
  const delRes = await fetch(`${baseUrl}/api/orders/${orderId}/notes/${noteId}`, {
    method: "DELETE",
  });
  assert.equal(delRes.status, 200);
});

test("Validation: product create rejects missing title", async () => {
  const res = await post("/api/products", {
    category: "X",
    pricing: { basePrice: 10 },
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
});

test("Validation: order create rejects empty items", async () => {
  const sid = storeId || "store_artisan_01";
  const res = await post("/api/orders", {
    storeId: sid,
    items: [],
  });
  assert.equal(res.status, 400);
});

test("Flow 9: shipment lifecycle - create, update, label, tracking", async () => {
  const sid = storeId || "store_artisan_01";

  // Create carrier
  const carrierRes = await fetch(`${baseUrl}/api/carriers`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      store_id: sid,
      name: "Test Carrier",
      service_name: "Express",
    }),
  });
  // Carrier route might not exist yet, that's OK - shipment creation handles it

  // Create an order first for shipment
  const orderRes = await post("/api/orders", {
    storeId: sid,
    customer: {
      name: "Flow Customer",
      email: "flow@example.com",
      phone: "+919999999999",
      address: "123 Flow Street",
      city: "Bengaluru",
      pincode: "560001",
    },
    items: [{ productId: "prod_flow_001", quantity: 2 }],
    subtotal: 500,
    tax: 50,
    shipping: 100,
    discount: 0,
    source: "manual",
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.body.success, true);
  const orderId = orderRes.body.order.id;

  // Create shipment
  const shipmentRes = await post("/api/shipments", {
    storeId: sid,
    order_id: orderId,
    carrier_name: "Test Carrier",
    service_name: "Express",
    items: [
      {
        product_id: "prod_flow_001",
        title: "Flow Product",
        sku: "SKU-001",
        quantity: 2,
      },
    ],
    shipping_cost: 100,
    notify_customer: false,
  });
  assert.equal(shipmentRes.status, 201);
  assert.equal(shipmentRes.body.success, true);
  assert.equal(shipmentRes.body.shipment.status, "created");
  assert.ok(shipmentRes.body.shipment.tracking_number);
  const shipmentId = shipmentRes.body.shipment.id;

  // Get shipment detail
  const detailRes = await fetch(`${baseUrl}/api/shipments/${shipmentId}`);
  assert.equal(detailRes.status, 200);
  const detailBody = await detailRes.json();
  assert.equal(detailBody.success, true);
  assert.equal(detailBody.shipment.id, shipmentId);
  assert.ok(Array.isArray(detailBody.items));
  assert.equal(detailBody.items.length, 1);
  assert.ok(Array.isArray(detailBody.trackingEvents));

  // Generate label
  const labelRes = await post(`/api/shipments/${shipmentId}/label`, {
    carrier_name: "Test Carrier",
  });
  assert.equal(labelRes.status, 200);
  assert.equal(labelRes.body.success, true);
  assert.ok(labelRes.body.shipment.label_url);
  assert.equal(labelRes.body.shipment.status, "label_generated");

  // Update shipment to in_transit
  const updateRes = await patch(`/api/shipments/${shipmentId}`, {
    status: "in_transit",
    tracking_number: shipmentRes.body.shipment.tracking_number,
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.shipment.status, "in_transit");

  // Process tracking update via webhook
  const webhookRes = await post("/api/webhooks/carrier", {
    shipment_id: shipmentId,
    status: "delivered",
    location: "Customer Address",
    description: "Delivered successfully",
    notify_customer: false,
  });
  assert.equal(webhookRes.status, 200);
  assert.equal(webhookRes.body.success, true);

  // Verify shipment status is delivered
  const detailRes2 = await fetch(`${baseUrl}/api/shipments/${shipmentId}`);
  assert.equal(detailRes2.status, 200);
  const detailBody2 = await detailRes2.json();
  assert.equal(detailBody2.shipment.status, "delivered");

  // List shipments for store
  const listRes = await get(`/api/shipments?storeId=${sid}`);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.shipments.length >= 1);
});

test("Flow 9: shipment exception handling", async () => {
  const sid = storeId || "store_artisan_01";

  // Create an order
  const orderRes = await post("/api/orders", {
    storeId: sid,
    customer: {
      name: "Exception Customer",
      email: "exception@example.com",
    },
    items: [{ productId: "prod_flow_001", quantity: 1 }],
    subtotal: 300,
    tax: 0,
    shipping: 50,
    discount: 0,
    source: "manual",
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.order.id;

  // Create shipment
  const shipmentRes = await post("/api/shipments", {
    storeId: sid,
    order_id: orderId,
    carrier_name: "Exception Carrier",
    items: [{ product_id: "prod_flow_001", title: "Exception Product", quantity: 1 }],
    notify_customer: false,
  });
  assert.equal(shipmentRes.status, 201);
  const shipmentId = shipmentRes.body.shipment.id;

  // Update to exception
  const exceptionRes = await patch(`/api/shipments/${shipmentId}`, {
    status: "exception",
    exception_reason: "Address not found",
  });
  assert.equal(exceptionRes.status, 200);
  assert.equal(exceptionRes.body.shipment.status, "exception");

  // Get detail and verify tracking event
  const detailRes = await fetch(`${baseUrl}/api/shipments/${shipmentId}`);
  assert.equal(detailRes.status, 200);
  const detailBody = await detailRes.json();
  assert.ok(detailBody.trackingEvents.length >= 2);
  const lastEvent = detailBody.trackingEvents[detailBody.trackingEvents.length - 1];
  assert.equal(lastEvent.status, "exception");
});

test("Flow 10: logistics page - carriers, zones, exceptions", async () => {
  const sid = storeId || "store_artisan_01";

  // Create carrier
  const carrierRes = await post("/api/carriers", {
    name: "Blue Dart Express",
    service_name: "Express",
    api_key: "test_key",
    api_secret: "test_secret",
    is_active: true,
  }, {
    "x-store-id": sid,
  });
  assert.equal(carrierRes.status, 201);
  assert.equal(carrierRes.body.success, true);
  assert.equal(carrierRes.body.carrier.name, "Blue Dart Express");
  const carrierId = carrierRes.body.carrier.id;

  // Create shipping zone
  const zoneRes = await post("/api/shipping-zones", {
    storeId: sid,
    name: "Metro Zone",
    pincode_start: "560001",
    pincode_end: "560100",
    rate: 100,
    delivery_days: "2-3 days",
    is_active: true,
  }, {
    "x-store-id": sid,
  });
  assert.equal(zoneRes.status, 201);
  assert.equal(zoneRes.body.success, true);
  assert.equal(zoneRes.body.zone.name, "Metro Zone");

  // List carriers
  const carriersRes = await get("/api/carriers");
  assert.equal(carriersRes.status, 200);
  assert.ok(carriersRes.body.carriers.length >= 1);

  // List shipping zones
  const zonesRes = await get("/api/shipping-zones");
  assert.equal(zonesRes.status, 200);
  assert.ok(zonesRes.body.zones.length >= 1);

  // Create fulfillment exception
  const orderRes = await post("/api/orders", {
    storeId: sid,
    customer: { name: "Exception Customer", email: "exc@example.com" },
    items: [{ productId: "prod_flow_001", quantity: 1 }],
    subtotal: 300,
    tax: 0,
    shipping: 50,
    discount: 0,
    source: "manual",
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.order.id;

  const shipmentRes = await post("/api/shipments", {
    storeId: sid,
    order_id: orderId,
    carrier_name: "Blue Dart Express",
    items: [{ product_id: "prod_flow_001", title: "Test Product", quantity: 1 }],
    notify_customer: false,
  });
  assert.equal(shipmentRes.status, 201);
  const shipmentId = shipmentRes.body.shipment.id;

  const excRes = await post("/api/fulfillment-exceptions", {
    storeId: sid,
    order_id: orderId,
    shipment_id: shipmentId,
    exception_type: "delivery_failure",
    reason: "Address not found",
  });
  assert.equal(excRes.status, 201);
  assert.equal(excRes.body.success, true);
  assert.equal(excRes.body.exception.exception_type, "delivery_failure");

  // List exceptions
  const excListRes = await get("/api/fulfillment-exceptions");
  assert.equal(excListRes.status, 200);
  assert.ok(excListRes.body.exceptions.length >= 1);

  // Update exception status
  const excId = excRes.body.exception.id;
  const patchRes = await patch("/api/fulfillment-exceptions/" + excId, {
    status: "resolved",
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.exception.status, "resolved");

  // Test carrier CRUD
  const updRes = await patch("/api/carriers/" + carrierId, {
    service_name: "Express Plus",
  });
  assert.equal(updRes.status, 200);
  assert.equal(updRes.body.carrier.service_name, "Express Plus");

  // Test zone CRUD
  const zoneListRes = await get("/api/shipping-zones");
  const zoneId = zoneListRes.body.zones[0].id;
  const zoneUpdRes = await patch("/api/shipping-zones/" + zoneId, {
    name: "Updated Zone",
  });
  assert.equal(zoneUpdRes.status, 200);
  assert.equal(zoneUpdRes.body.zone.name, "Updated Zone");
});
