/**
 * Flow 11: Customer / User Management Test Suite
 *
 * Tests:
 *   - Customer creation: storefront checkout, manual entry, external ingestion
 *   - Customer profile: contact info, addresses, order count, lifetime value, notes, marketing consent
 *   - Logic: unique customer per (storeId, email), dynamic LTV recalculation on order/refund
 *   - Seller operations: view orders, add note, issue refund, export data (GDPR), delete/GDPR erasure
 *   - Hooks: customer.created, customer.updated, customer.deleted
 */

import "./setupTestEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CustomerService } from "../services/customerService.js";
import { db } from "../db/database.js";
import { on, HookEvent } from "../hooks/registry.js";
import { createOrder } from "../services/orderLifecycle.js";

const STORE_ID = "store_test_customer_flow";

describe("Flow 11: Customer / User Management", () => {
  // Capture emitted hooks for assertions
  const emittedHooks: Array<{ event: HookEvent; payload: any }> = [];

  on("customer.created", (payload) => {
    emittedHooks.push({ event: "customer.created", payload });
  });
  on("customer.updated", (payload) => {
    emittedHooks.push({ event: "customer.updated", payload });
  });
  on("customer.deleted", (payload) => {
    emittedHooks.push({ event: "customer.deleted", payload });
  });

  // Ensure test store exists in db
  if (!db.stores.some((s) => s.id === STORE_ID)) {
    db.stores.push({
      id: STORE_ID,
      name: "Customer Flow Test Store",
      slug: "cust-test-store",
      owner_email: "seller@test.com",
      created_at: new Date().toISOString(),
    } as any);
  }

  it("Step 1a: Manual entry creates a customer profile with contact info, addresses, notes & marketing consent", async () => {
    const email = `ananya.${Date.now()}@example.com`;
    const customer = await CustomerService.createCustomer(STORE_ID, {
      name: "Ananya Sharma",
      email,
      phone: "+91 98200 44551",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400050",
      address: "Flat 402, Sea View Apartments, Bandra West",
      tags: ["VIP Buyer", "Handicrafts Enthusiast"],
      marketingConsent: true,
      analyticsConsent: true,
      notes: "Preferred delivery time is evening after 6 PM.",
    });

    assert.ok(customer.id);
    assert.equal(customer.name, "Ananya Sharma");
    assert.equal(customer.email, email.toLowerCase());
    assert.equal(customer.storeId, STORE_ID);
    assert.equal(customer.marketingConsent, true);
    assert.equal(customer.primaryAddress.city, "Mumbai");
    assert.equal(customer.notes?.length, 1);
    assert.match(customer.notes![0].content, /evening after 6 PM/);

    // Verify hook emitted
    const createdHook = emittedHooks.find(
      (h) => h.event === "customer.created" && h.payload.customerId === customer.id
    );
    assert.ok(createdHook, "customer.created hook must be emitted on manual creation");
  });

  it("Step 1b: Uniqueness constraint - duplicate customer per store/email is strictly rejected", async () => {
    const email = `unique.customer.${Date.now()}@example.com`;

    // First creation
    await CustomerService.createCustomer(STORE_ID, {
      name: "Rohan Varma",
      email,
      phone: "+91 98111 22334",
    });

    // Duplicate creation attempt must fail
    await assert.rejects(
      async () => {
        await CustomerService.createCustomer(STORE_ID, {
          name: "Rohan Varma Duplicate",
          email,
          phone: "+91 98111 22334",
        });
      },
      /already exists in this store/
    );
  });

  it("Step 2: Storefront checkout creates customer on first order and updates LTV on repeat order", async () => {
    const email = `buyer.checkout.${Date.now()}@example.com`;

    // 1st checkout (first-time buyer)
    const firstCheckout = await CustomerService.getOrCreateCustomerOnCheckout(
      STORE_ID,
      {
        name: "Vikram Malhotra",
        email,
        phone: "+91 99887 76655",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560001",
        address: "12, 100 Feet Road, Indiranagar",
        marketingConsent: true,
      },
      3500 // Order amount
    );

    assert.ok(firstCheckout.id);
    assert.equal(firstCheckout.totalSpent, 3500);
    assert.equal(firstCheckout.totalOrders, 1);
    assert.equal(firstCheckout.segment, "FIRST_TIME");
    assert.equal(firstCheckout.loyaltyTier, "BRONZE");

    // 2nd checkout (repeat buyer)
    const repeatCheckout = await CustomerService.getOrCreateCustomerOnCheckout(
      STORE_ID,
      {
        name: "Vikram Malhotra",
        email,
        phone: "+91 99887 76655",
      },
      7500 // 2nd Order amount
    );

    assert.equal(repeatCheckout.id, firstCheckout.id);
    assert.equal(repeatCheckout.totalSpent, 11000); // 3500 + 7500
    assert.equal(repeatCheckout.totalOrders, 2);
    assert.equal(repeatCheckout.segment, "REPEAT_CHAMPION");
    assert.equal(repeatCheckout.loyaltyTier, "SILVER"); // >= 10,000 INR
  });

  it("Step 3: External ingestion creates or upserts customer profile", async () => {
    const email = `shopify.imported.${Date.now()}@example.com`;

    const { customer, isNew } = await CustomerService.upsertIngestedCustomer(STORE_ID, {
      name: "Pooja Hegde",
      email,
      phone: "+91 98450 12345",
      city: "Hyderabad",
      totalSpent: 22000,
      totalOrders: 4,
      marketingConsent: true,
    });

    assert.equal(isNew, true);
    assert.equal(customer.name, "Pooja Hegde");
    assert.equal(customer.totalSpent, 22000);
    assert.equal(customer.loyaltyTier, "GOLD"); // >= 20,000 INR

    // Re-ingest with updated spend
    const updated = await CustomerService.upsertIngestedCustomer(STORE_ID, {
      email,
      totalSpent: 45000,
      totalOrders: 6,
    });

    assert.equal(updated.isNew, false);
    assert.equal(updated.customer.totalSpent, 45000);
    assert.equal(updated.customer.loyaltyTier, "PLATINUM_ROYAL"); // >= 40,000 INR
  });

  it("Step 4: Seller can add notes and query customer notes history", async () => {
    const customer = await CustomerService.createCustomer(STORE_ID, {
      name: "Meera Nair",
      email: `meera.${Date.now()}@example.com`,
      phone: "+91 94470 11223",
    });

    const note1 = await CustomerService.addCustomerNote(
      STORE_ID,
      customer.id,
      "Customer requested extra gift wrapping with silver ribbon.",
      { id: "staff_01", name: "Priya Staff" }
    );

    const note2 = await CustomerService.addCustomerNote(
      STORE_ID,
      customer.id,
      "Confirmed delivery via WhatsApp message.",
      { id: "staff_02", name: "Aman Coordinator" }
    );

    assert.ok(note1.id);
    assert.ok(note2.id);

    const updatedCustomer = CustomerService.getCustomer(STORE_ID, customer.id);
    assert.equal(updatedCustomer?.notes?.length, 2);
    assert.equal(updatedCustomer?.notes![0].content, "Confirmed delivery via WhatsApp message.");
  });

  it("Step 5: Seller can add and view multiple customer addresses", async () => {
    const customer = await CustomerService.createCustomer(STORE_ID, {
      name: "Karan Johar",
      email: `karan.${Date.now()}@example.com`,
      phone: "+91 98200 99887",
    });

    const workAddress = await CustomerService.addCustomerAddress(STORE_ID, customer.id, {
      label: "Studio Office",
      recipientName: "Karan Johar (Production)",
      phone: "+91 98200 99887",
      addressLine1: "Plot 45, Film City, Goregaon East",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400065",
      isDefault: false,
    });

    assert.ok(workAddress.id);
    assert.equal(workAddress.label, "Studio Office");

    const allAddresses = CustomerService.getCustomerAddresses(STORE_ID, customer.id);
    assert.ok(allAddresses.some((a) => a.addressLine1.includes("Film City")));
  });

  it("Step 6: Dynamic LTV recalculation on orders and refunds", async () => {
    const email = `ltv.buyer.${Date.now()}@example.com`;
    const customer = await CustomerService.createCustomer(STORE_ID, {
      name: "Deepak Chopra",
      email,
      phone: "+91 98100 55443",
    });

    // Create 2 orders for this customer
    const order1Res = await createOrder({
      storeId: STORE_ID,
      customerId: customer.id,
      customer: { name: customer.name, email: customer.email, phone: customer.phone },
      items: [{ title: "Brass Diya", quantity: 2, unitPrice: 1500 }],
      subtotal: 3000,
      tax: 0,
      shipping: 0,
      discount: 0,
    });
    assert.ok(order1Res.success);

    const order2Res = await createOrder({
      storeId: STORE_ID,
      customerId: customer.id,
      customer: { name: customer.name, email: customer.email, phone: customer.phone },
      items: [{ title: "Silk Shawl", quantity: 1, unitPrice: 5000 }],
      subtotal: 5000,
      tax: 0,
      shipping: 0,
      discount: 0,
    });
    assert.ok(order2Res.success);

    // Recalculate customer LTV
    const recalced = await CustomerService.recalculateCustomerLTV(STORE_ID, customer.id);
    assert.ok(recalced);
    assert.equal(recalced.totalSpent, 8000); // 3000 + 5000
    assert.equal(recalced.totalOrders, 2);

    // Seller issues a refund of 1500 on order 1
    const refundResult = await CustomerService.issueCustomerRefund(
      STORE_ID,
      customer.id,
      order1Res.order.id,
      1500,
      "Partial defect on 1 item"
    );
    assert.ok(refundResult.success);

    // Verify LTV was automatically decremented by the refund
    const afterRefundCustomer = CustomerService.getCustomer(STORE_ID, customer.id);
    assert.equal(afterRefundCustomer?.totalSpent, 6500); // 8000 - 1500
  });

  it("Step 7: GDPR Export bundle returns complete customer dossier", async () => {
    const customer = await CustomerService.createCustomer(STORE_ID, {
      name: "Sanjay Singhania",
      email: `sanjay.${Date.now()}@example.com`,
      phone: "+91 98210 33221",
      city: "Delhi",
    });

    const exportBundle = CustomerService.exportCustomerData(STORE_ID, customer.id);
    assert.equal(exportBundle.customer.id, customer.id);
    assert.equal(exportBundle.customer.email, customer.email);
    assert.ok(Array.isArray(exportBundle.orders));
    assert.ok(Array.isArray(exportBundle.addresses));
    assert.ok(exportBundle.exportDate);
  });

  it("Step 8: GDPR Deletion / Erasure request redacts PII and emits customer.deleted hook", async () => {
    const customer = await CustomerService.createCustomer(STORE_ID, {
      name: "Geeta Kapoor",
      email: `geeta.${Date.now()}@example.com`,
      phone: "+91 98400 77889",
      address: "14, MG Road, Chennai",
      notes: "Private client note",
    });

    // GDPR Right to be Forgotten (Anonymization)
    const erasureResult = await CustomerService.deleteCustomerGDPR(STORE_ID, customer.id, {
      anonymizeOnly: true,
      reason: "User requested erasure via GDPR form",
    });

    assert.equal(erasureResult.success, true);
    assert.equal(erasureResult.anonymized, true);

    const anonymized = CustomerService.getCustomer(STORE_ID, customer.id);
    assert.equal(anonymized?.name, "Anonymized Customer");
    assert.equal(anonymized?.phone, "+91 00000 00000");
    assert.ok(anonymized?.anonymizedAt);
    assert.equal(anonymized?.notes?.length, 0);

    // Verify customer.deleted hook was emitted
    const deletedHook = emittedHooks.find(
      (h) => h.event === "customer.deleted" && h.payload.customerId === customer.id
    );
    assert.ok(deletedHook, "customer.deleted hook must be emitted on GDPR erasure");
  });
});

