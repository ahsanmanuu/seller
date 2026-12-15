/**
 * Flow 13: External Data Sync & Ingestion Test Suite
 *
 * Tests:
 *   1. All 8 supported resources:
 *      - store details
 *      - products
 *      - categories
 *      - collections
 *      - customers
 *      - orders
 *      - transactions
 *      - shipments
 *   2. Core sync algorithm:
 *      - Schema validation
 *      - External source resolution
 *      - External ID mapping
 *      - Canonical payload hashing (SHA-256)
 *      - Change detection: skip unchanged records
 *      - Upsert internal tables
 *      - Update mapping records
 *      - Sync run summary logging
 *   3. Sync modes:
 *      - Push (API/webhook with HMAC & idempotency)
 *      - Pull (Remote API fetching)
 *      - File import (CSV & JSON parsing)
 *   4. Conflict handling:
 *      - Last-write-wins (default)
 *      - Manual conflict review (stored in sync_conflicts)
 *      - Conflict resolution (LWW / keep / custom merge)
 *   5. Event emissions (sync.started, sync.completed, sync.conflict_detected, sync.conflict_resolved)
 */

import "./setupTestEnv.js";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { ExternalSyncService } from "../services/externalSyncService.js";
import { db } from "../db/database.js";
import { on, HookEvent } from "../hooks/registry.js";

const STORE_ID = "store_test_sync_flow";

describe("Flow 13: External Data Sync from Other Pages", () => {
  const emittedHooks: Array<{ event: HookEvent; payload: any }> = [];

  // Register hook listeners
  const eventsToTrack: HookEvent[] = [
    "sync.started",
    "sync.completed",
    "sync.failed",
    "sync.conflict_detected",
    "sync.conflict_resolved",
    "product.imported",
    "product.updated",
    "customer.created",
    "customer.updated",
  ];

  for (const ev of eventsToTrack) {
    on(ev, (payload) => {
      emittedHooks.push({ event: ev, payload });
    });
  }

  before(() => {
    // Ensure test store exists
    if (!db.stores.some((s) => s.id === STORE_ID)) {
      db.stores.push({
        id: STORE_ID,
        name: "Sync Flow Test Store",
        slug: "sync-test-store",
        owner_email: "seller@test.com",
        created_at: new Date().toISOString(),
      } as any);
    }
  });

  // =========================================================================
  // 1. ALL 8 SUPPORTED RESOURCES INGESTION
  // =========================================================================
  describe("Resource Ingestion (8 Supported Resources)", () => {
    it("ingests 1. store-details correctly", async () => {
      const extStore = {
        external_id: "ext_store_99",
        name: "Artisan Heritage Jaipur",
        slug: `artisan-jaipur-${Date.now()}`,
        category: "Handicrafts",
        categorySlug: "handicrafts",
        description: "Finest brass and blue pottery from Jaipur",
        customDomain: "jaipurheritage.com",
        gstin: "08AAAAA0000A1Z5",
        status: "ACTIVE",
      };

      const run = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "shopify_store",
        resource: "store-details",
        records: [extStore],
      });

      assert.equal(run.imported, 1);
      assert.equal(run.errors.length, 0);

      // Verify mapping
      const mapping = db.externalRecords.find(
        (m: any) => m.storeId === STORE_ID && m.resource === "store-details" && m.externalId === "ext_store_99"
      );
      assert.ok(mapping);
      assert.ok(mapping.checksum);

      // Verify store updated/created
      const store = db.stores.find((s: any) => s.id === mapping.internalId);
      assert.ok(store);
      assert.equal(store.name, "Artisan Heritage Jaipur");
      assert.equal(store.gstin, "08AAAAA0000A1Z5");
    });

    it("ingests 2. products with variants, media, pricing, and SEO", async () => {
      const extProduct = {
        external_id: "ext_prod_diya_404",
        title: "Carved Brass Akhand Diya",
        description: "Handcrafted pure brass diya with floral carving.",
        category: "Pooja Essentials",
        collections: ["Diwali Specials", "Best Sellers"],
        pricing: { base_price: 1800, sale_price: 1499 },
        variants: [
          { external_id: "v1", sku: "DIYA-SM", name: "Small (5 inch)", price: 1499, stock_quantity: 25 },
          { external_id: "v2", sku: "DIYA-LG", name: "Large (8 inch)", price: 2199, stock_quantity: 15 },
        ],
        images: [
          { url: "https://images.unsplash.com/photo-brass-diya.jpg", alt: "Brass Diya Front", position: 0 },
        ],
        inventory: 40,
        seo: { title: "Handcrafted Brass Diya Online", description: "Buy authentic brass diya for pooja." },
        status: "ACTIVE",
      };

      const run = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "amazon_inbound",
        resource: "products",
        records: [extProduct],
      });

      assert.equal(run.imported, 1);
      assert.equal(run.errors.length, 0);

      const mapping = db.externalRecords.find(
        (m: any) => m.resource === "products" && m.externalId === "ext_prod_diya_404"
      );
      assert.ok(mapping);

      const product = db.products.find((p: any) => p.id === mapping.internalId) as any;
      assert.ok(product);
      assert.equal(product.title, "Carved Brass Akhand Diya");
      assert.equal(product.pricing.basePrice, 1800);
      assert.equal(product.pricing.salePrice, 1499);
      assert.equal(product.variants.length, 2);
      assert.equal(product.media.length, 1);
    });

    it("ingests 3. categories and 4. collections", async () => {
      // 3. Category
      const catRun = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "catalog_sync",
        resource: "categories",
        records: [
          {
            external_id: "ext_cat_01",
            name: "Blue Pottery",
            slug: `blue-pottery-${Date.now()}`,
            description: "Traditional Rajasthani Blue Pottery",
          },
        ],
      });
      assert.equal(catRun.imported, 1);

      // 4. Collection
      const colRun = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "catalog_sync",
        resource: "collections",
        records: [
          {
            external_id: "ext_col_01",
            name: "Festive Collection 2026",
            slug: `festive-2026-${Date.now()}`,
            description: "Curated festive catalog items",
          },
        ],
      });
      assert.equal(colRun.imported, 1);
    });

    it("ingests 5. customers with addresses, tags, marketing consent & LTV", async () => {
      const email = `sync.cust.${Date.now()}@example.com`;
      const extCustomer = {
        external_id: "ext_cust_77",
        name: "Rajeshwar Rao",
        email,
        phone: "+91 98490 12345",
        city: "Hyderabad",
        state: "Telangana",
        pincode: "500034",
        address: "Banjara Hills, Road No 12",
        tags: ["High Net Worth", "Heritage Collector"],
        marketingConsent: true,
        lifetimeValue: 18500,
      };

      const run = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "crm_hub",
        resource: "customers",
        records: [extCustomer],
      });

      assert.equal(run.imported, 1);

      const mapping = db.externalRecords.find(
        (m: any) => m.resource === "customers" && m.externalId === "ext_cust_77"
      );
      assert.ok(mapping);

      const customer = db.customers.find((c: any) => c.id === mapping.internalId);
      assert.ok(customer);
      assert.equal(customer.name, "Rajeshwar Rao");
      assert.equal(customer.email, email.toLowerCase());
      assert.equal(customer.marketingConsent, true);
      assert.equal(customer.totalSpent, 18500);
    });

    it("ingests 6. orders with items, tax, shipping, and payment status", async () => {
      const extOrder = {
        external_id: "ext_ord_8899",
        order_number: `ORD-EXT-${Date.now()}`,
        customer: {
          name: "Sunil Gavaskar",
          email: "sunil.g@cricket.in",
          phone: "+91 98220 99881",
          city: "Mumbai",
          state: "Maharashtra",
          pincode: "400001",
        },
        items: [
          { sku: "POT-01", title: "Handpainted Blue Vase", quantity: 2, unit_price: 2500 },
          { sku: "COAST-04", title: "Pottery Coasters Set", quantity: 1, unit_price: 800 },
        ],
        subtotal: 5800,
        tax: 290,
        shipping: 150,
        discount: 240,
        total: 6000,
        payment_method: "UPI",
        payment_status: "paid",
        order_status: "CONFIRMED",
      };

      const run = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "shopify_orders",
        resource: "orders",
        records: [extOrder],
      });

      assert.equal(run.imported, 1);

      const mapping = db.externalRecords.find(
        (m: any) => m.resource === "orders" && m.externalId === "ext_ord_8899"
      );
      assert.ok(mapping);

      const order = db.orders.find((o: any) => o.id === mapping.internalId);
      assert.ok(order);
      assert.equal(order.total, 6000);
      assert.equal(order.items.length, 2);
    });

    it("ingests 7. transactions and 8. shipments", async () => {
      // 7. Transactions
      const txnRun = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "razorpay_gateway",
        resource: "transactions",
        records: [
          {
            external_id: "pay_rzp_ext_991",
            amount: 6000,
            currency: "INR",
            type: "payment",
            status: "completed",
            description: "Razorpay payment receipt for external order",
          },
        ],
      });
      assert.equal(txnRun.imported, 1);

      // 8. Shipments
      const shipRun = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "delhivery_api",
        resource: "shipments",
        records: [
          {
            external_id: "waybill_delh_1122",
            order_id: "ord_sample_01",
            carrier: "DELHIVERY",
            tracking_number: `DLH${Date.now()}`,
            tracking_url: "https://delhivery.com/track",
            status: "IN_TRANSIT",
            events: [
              { status: "PICKED_UP", location: "Jaipur Hub", timestamp: new Date().toISOString() },
            ],
          },
        ],
      });
      assert.equal(shipRun.imported, 1);
    });
  });

  // =========================================================================
  // 2. CHANGE DETECTION & HASH SKIPPING
  // =========================================================================
  describe("Change Detection & Hashing Algorithm", () => {
    it("skips identical incoming records without database mutation", async () => {
      const extProduct = {
        external_id: "ext_hash_test_01",
        title: "Jaipur Kundan Choker",
        pricing: { base_price: 12000, sale_price: 9999 },
        status: "ACTIVE",
      };

      // First run: imports record
      const run1 = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "supplier_erp",
        resource: "products",
        records: [extProduct],
      });
      assert.equal(run1.imported, 1);
      assert.equal(run1.skipped, 0);

      // Second run with EXACT same payload: MUST SKIP
      const run2 = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "supplier_erp",
        resource: "products",
        records: [extProduct],
      });
      assert.equal(run2.imported, 0);
      assert.equal(run2.updated, 0);
      assert.equal(run2.skipped, 1);
      assert.equal(run2.results[0].action, "skipped");

      // Third run with MODIFIED price: MUST UPDATE
      const modifiedProduct = {
        ...extProduct,
        pricing: { base_price: 12000, sale_price: 8999 }, // price changed
      };
      const run3 = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "supplier_erp",
        resource: "products",
        records: [modifiedProduct],
      });
      assert.equal(run3.imported, 0);
      assert.equal(run3.updated, 1);
      assert.equal(run3.skipped, 0);
      assert.equal(run3.results[0].action, "updated");
    });
  });

  // =========================================================================
  // 3. SYNC MODES (PUSH, PULL, FILE IMPORT)
  // =========================================================================
  describe("Sync Modes: Push, Pull & File Import", () => {
    it("Push: enforces HMAC verification when secret is configured on source", async () => {
      const sourceName = "secure_webhook_partner";
      const hmacSecret = "super-secret-hmac-key-2026";

      // Register external source with secret
      await ExternalSyncService.resolveExternalSource(STORE_ID, sourceName, {
        hmacSecret,
        type: "push",
      });

      const records = [
        { external_id: "sec_prod_01", title: "Secret Gemstone Ring", status: "ACTIVE" },
      ];
      const rawBody = JSON.stringify({ records });

      // Valid HMAC
      const validSignature = crypto.createHmac("sha256", hmacSecret).update(rawBody).digest("hex");

      const successRun = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName,
        resource: "products",
        records,
        hmacSignature: validSignature,
        rawBody,
      });
      assert.equal(successRun.imported, 1);

      // Forged HMAC must reject
      await assert.rejects(
        async () => {
          await ExternalSyncService.syncPush({
            storeId: STORE_ID,
            sourceName,
            resource: "products",
            records,
            hmacSignature: "forged_hex_signature_12345",
            rawBody,
          });
        },
        /invalid hmac signature/i
      );
    });

    it("Push: guarantees idempotency via idempotencyKey", async () => {
      const idempotencyKey = `idem_${Date.now()}`;
      const records = [{ external_id: "idem_prod_01", title: "Idempotent Silk Scarf" }];

      const run1 = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "pos_system",
        resource: "products",
        records,
        idempotencyKey,
      });
      assert.equal(run1.imported, 1);

      // Replay with exact same idempotency key returns the prior result
      const run2 = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "pos_system",
        resource: "products",
        records,
        idempotencyKey,
      });
      assert.equal(run2.id, run1.id);
      assert.equal(run2.imported, run1.imported);
    });

    it("File Import: parses and ingests CSV file content", async () => {
      const csvContent = `external_id,name,email,phone,city,lifetimeValue
ext_csv_01,Amitabh Bachchan,amitabh@legend.in,+91 98200 11111,Mumbai,50000
ext_csv_02,"Ratan, Tata",ratan@tata.com,+91 98200 22222,Mumbai,150000`;

      const run = await ExternalSyncService.syncFileImport({
        storeId: STORE_ID,
        sourceName: "csv_customer_upload",
        resource: "customers",
        fileContent: csvContent,
        fileFormat: "csv",
      });

      assert.equal(run.imported, 2);
      assert.equal(run.errors.length, 0);

      // Verify quoted name was parsed accurately
      const tataCustomer = db.customers.find((c: any) => c.email === "ratan@tata.com");
      assert.ok(tataCustomer);
      assert.equal(tataCustomer.name, "Ratan, Tata");
      assert.equal(tataCustomer.totalSpent, 150000);
    });

    it("File Import: parses and ingests JSON file content", async () => {
      const jsonContent = JSON.stringify([
        { external_id: "ext_json_cat_1", name: "Marble Handicrafts", slug: `marble-${Date.now()}` },
        { external_id: "ext_json_cat_2", name: "Wooden Carvings", slug: `wood-${Date.now()}` },
      ]);

      const run = await ExternalSyncService.syncFileImport({
        storeId: STORE_ID,
        sourceName: "json_bulk_import",
        resource: "categories",
        fileContent: jsonContent,
        fileFormat: "json",
      });

      assert.equal(run.imported, 2);
    });

    it("Pull: fetches external endpoint array and runs sync algorithm", async () => {
      // Mock global fetch for pull sync test
      const originalFetch = globalThis.fetch;
      try {
        globalThis.fetch = (async (url: any) => {
          return {
            ok: true,
            status: 200,
            json: async () => [
              {
                external_id: "ext_pull_prod_1",
                title: "Remote API Pulled Rug",
                pricing: { base_price: 8500 },
                status: "ACTIVE",
              },
            ],
          } as any;
        }) as any;

        const source = await ExternalSyncService.resolveExternalSource(STORE_ID, "shopify_pull_api", {
          type: "pull",
          endpointUrl: "https://mock.external-store.com/api/products",
        });

        const run = await ExternalSyncService.syncPull({
          storeId: STORE_ID,
          sourceId: source.id,
          resource: "products",
        });

        assert.equal(run.imported, 1);
        assert.equal(run.mode, "pull");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  // =========================================================================
  // 4. CONFLICT HANDLING & RESOLUTION
  // =========================================================================
  describe("Conflict Handling: Last-Write-Wins vs Manual Review", () => {
    it("Default Last-Write-Wins: overwrites existing record with incoming update", async () => {
      const extProd = {
        external_id: "ext_lww_prod_1",
        title: "Initial Title",
        pricing: { base_price: 1000 },
      };

      await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "lww_source",
        resource: "products",
        records: [extProd],
        conflictStrategy: "last_write_wins",
      });

      // Update with new incoming title
      const updateProd = {
        external_id: "ext_lww_prod_1",
        title: "Overwritten Title via LWW",
        pricing: { base_price: 1200 },
      };

      const run = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "lww_source",
        resource: "products",
        records: [updateProd],
        conflictStrategy: "last_write_wins",
      });

      assert.equal(run.updated, 1);
      assert.equal(run.conflicts, 0);

      const mapping = db.externalRecords.find(
        (m: any) => m.resource === "products" && m.externalId === "ext_lww_prod_1"
      );
      const product = db.products.find((p: any) => p.id === mapping.internalId) as any;
      assert.ok(product);
      assert.equal(product.title, "Overwritten Title via LWW");
      assert.equal(product.pricing.basePrice, 1200);
    });

    it("Manual Conflict Strategy: flags conflict, preserves internal data, and resolves via manual review", async () => {
      const extProd = {
        external_id: "ext_manual_conflict_1",
        title: "Synchronized Original Diya",
        pricing: { base_price: 3000 },
      };

      // 1. Initial sync establishes baseline mapping
      await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "manual_source",
        resource: "products",
        records: [extProd],
      });

      const mapping = db.externalRecords.find(
        (m: any) => m.resource === "products" && m.externalId === "ext_manual_conflict_1"
      );
      const internalProduct = db.products.find((p: any) => p.id === mapping.internalId) as any;
      assert.ok(internalProduct);

      // 2. Merchant edits the product locally in Seller Hub (causing conflict with external baseline)
      internalProduct.title = "Merchant Renamed Locally in Store Editor";
      internalProduct.pricing.basePrice = 3500;
      db.save();

      // 3. External source now attempts to push a different change with manual strategy
      const incomingConflicting = {
        external_id: "ext_manual_conflict_1",
        title: "External System Alternative Title",
        pricing: { base_price: 2800 },
      };

      const conflictRun = await ExternalSyncService.syncPush({
        storeId: STORE_ID,
        sourceName: "manual_source",
        resource: "products",
        records: [incomingConflicting],
        conflictStrategy: "manual",
      });

      // Assert that conflict was detected and NOT blindly overwritten
      assert.equal(conflictRun.conflicts, 1);
      assert.equal(conflictRun.updated, 0);
      assert.equal(conflictRun.results[0].action, "conflict");

      // Verify internal product still has local edits
      assert.equal(internalProduct.title, "Merchant Renamed Locally in Store Editor");

      // Verify conflict recorded in sync_conflicts
      const pendingConflicts = ExternalSyncService.listConflicts(STORE_ID, { status: "pending" });
      const conflictRecord = pendingConflicts.find((c: any) => c.externalId === "ext_manual_conflict_1");
      assert.ok(conflictRecord, "Conflict record must be stored in sync_conflicts");
      assert.equal(conflictRecord.incomingPayload.title, "External System Alternative Title");

      // Verify sync.conflict_detected hook emitted
      const confHook = emittedHooks.find(
        (h) => h.event === "sync.conflict_detected" && h.payload.conflictId === conflictRecord.id
      );
      assert.ok(confHook, "sync.conflict_detected hook should be emitted");

      // 4. Resolve conflict with custom_merge
      const resolved = await ExternalSyncService.resolveConflict({
        conflictId: conflictRecord.id,
        storeId: STORE_ID,
        resolution: "custom_merge",
        mergedPayload: {
          external_id: "ext_manual_conflict_1",
          title: "Merged Title (Approved by Merchant)",
          pricing: { base_price: 3200 },
        },
        resolvedBy: "seller_master",
      });

      assert.equal(resolved.status, "resolved");
      assert.equal(resolved.resolutionStrategy, "custom_merge");

      // Verify product now has merged content
      const finalProduct = db.products.find((p: any) => p.id === mapping.internalId) as any;
      assert.ok(finalProduct);
      assert.equal(finalProduct.title, "Merged Title (Approved by Merchant)");
      assert.equal(finalProduct.pricing.basePrice, 3200);

      // Verify sync.conflict_resolved hook emitted
      const resolvedHook = emittedHooks.find(
        (h) => h.event === "sync.conflict_resolved" && h.payload.conflictId === conflictRecord.id
      );
      assert.ok(resolvedHook, "sync.conflict_resolved hook should be emitted");
    });
  });

  // =========================================================================
  // 5. TELEMETRY & RUN SUMMARY
  // =========================================================================
  describe("Telemetry, Audit & History", () => {
    it("listSyncRuns and listMappings return complete audit records", () => {
      const history = ExternalSyncService.listSyncRuns(STORE_ID);
      assert.ok(history.length > 0);
      assert.ok(history[0].id);
      assert.ok(typeof history[0].durationMs === "number");

      const mappings = ExternalSyncService.listMappings(STORE_ID);
      assert.ok(mappings.length > 0);
      assert.ok(mappings.every((m: any) => m.storeId === STORE_ID));
    });
  });
});
