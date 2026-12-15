/**
 * Flow 17: Content Model / DB Schema Builder
 *
 * Comprehensive Automated Test Suite
 *
 * Covers:
 * 1. Schema Validation (Identifier rules, uniqueness, reserved words, field type checks)
 * 2. All 8 Supported Field Types:
 *    - text, number, date, boolean, image, reference, enum, JSON
 * 3. Server-Side Content Entry Validation:
 *    - Required enforcement, bounds checks, enum whitelist, date validation, json parsing
 * 4. Implementation of All 7 Real-World Examples:
 *    - blogs, FAQs, warranty claims, testimonials, size guides, store locations, custom forms
 * 5. Auto-Generated Admin UI:
 *    - Form widgets, table columns, formatters, searchable & filterable configs
 * 6. Advanced Mode: SQL Migration Generator:
 *    - Clean PostgreSQL DDL, check constraints, indexes, RLS policies, up/down scripts
 * 7. Content Entry CRUD & Storage Parity:
 *    - JSONB-driven storage in custom_records / content_entries
 */

import "./setupTestEnv.js";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { db } from "../db/database.js";
import { CustomSchemaService } from "../services/customSchemaService.js";
import type { CustomFieldDefinition } from "../db/schema.js";

const STORE_ID = "store_test_content_model";

describe("Flow 17: Content Model & DB Schema Builder", () => {
  before(() => {
    // Seed store if missing
    if (!db.stores.some((s) => s.id === STORE_ID)) {
      db.stores.push({
        id: STORE_ID,
        name: "Schema Builder Test Store",
        slug: "schema-builder-test-store",
        owner_email: "merchant@contentmodel.test",
        created_at: new Date().toISOString(),
      } as any);
    }
  });

  // ---------------------------------------------------------------------------
  // 1. Schema Validation Rules
  // ---------------------------------------------------------------------------
  it("Validation 1: Rejects schemas with invalid names, slugs, or missing fields", () => {
    // Missing name
    const invalidName = CustomSchemaService.validateSchema({
      name: "",
      slug: "valid-slug",
      fields: [{ name: "title", type: "text" }],
    });
    assert.equal(invalidName.valid, false);
    assert.ok(invalidName.errors.some((e) => e.includes("Schema name is required")));

    // Invalid slug with spaces or illegal characters
    const invalidSlug = CustomSchemaService.validateSchema({
      name: "Valid Name",
      slug: "invalid slug with spaces!",
      fields: [{ name: "title", type: "text" }],
    });
    assert.equal(invalidSlug.valid, false);
    assert.ok(invalidSlug.errors.some((e) => e.includes("alphanumeric characters")));

    // Empty fields array
    const emptyFields = CustomSchemaService.validateSchema({
      name: "Empty Model",
      slug: "empty-model",
      fields: [],
    });
    assert.equal(emptyFields.valid, false);
    assert.ok(emptyFields.errors.some((e) => e.includes("At least one field definition")));
  });

  it("Validation 2: Rejects duplicate field names and reserved system property collisions", () => {
    // Duplicate field names
    const duplicateFields = CustomSchemaService.validateSchema({
      name: "Duplicate Test",
      slug: "dup-test",
      fields: [
        { name: "title", type: "text" },
        { name: "Title", type: "text" },
      ],
    });
    assert.equal(duplicateFields.valid, false);
    assert.ok(duplicateFields.errors.some((e) => e.includes("Duplicate field name")));

    // Reserved attribute collision ('id', 'created_at', etc.)
    const reservedCollision = CustomSchemaService.validateSchema({
      name: "Reserved Test",
      slug: "res-test",
      fields: [{ name: "id", type: "text" }],
    });
    assert.equal(reservedCollision.valid, false);
    assert.ok(reservedCollision.errors.some((e) => e.includes("reserved system attribute")));
  });

  it("Validation 3: Enforces options for enum fields and referenceTarget for reference fields", () => {
    // Enum without options
    const missingEnumOpts = CustomSchemaService.validateSchema({
      name: "Enum Test",
      slug: "enum-test",
      fields: [{ name: "status", type: "enum" }],
    });
    assert.equal(missingEnumOpts.valid, false);
    assert.ok(missingEnumOpts.errors.some((e) => e.includes("Enum field \"status\" must specify a non-empty array")));

    // Reference without referenceTarget
    const missingRefTarget = CustomSchemaService.validateSchema({
      name: "Ref Test",
      slug: "ref-test",
      fields: [{ name: "productId", type: "reference" }],
    });
    assert.equal(missingRefTarget.valid, false);
    assert.ok(missingRefTarget.errors.some((e) => e.includes("referenceTarget")));
  });

  // ---------------------------------------------------------------------------
  // 2. All 8 Field Types & Server-Side Record Validation
  // ---------------------------------------------------------------------------
  it("Field Types: Validates all 8 field types (text, number, date, boolean, image, reference, enum, JSON)", async () => {
    const multiTypeFields: CustomFieldDefinition[] = [
      { name: "title", type: "text", required: true, validation: { min: 3, max: 100 } },
      { name: "price", type: "number", required: true, validation: { min: 0 } },
      { name: "releaseDate", type: "date", required: true },
      { name: "inStock", type: "boolean", defaultValue: true },
      { name: "photoUrl", type: "image", required: true },
      { name: "categoryRef", type: "reference", referenceTarget: "categories" },
      { name: "badge", type: "enum", options: ["NEW", "SALE", "FEATURED"] },
      { name: "metadata", type: "json" },
    ];

    const schema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Multi Type Showcase",
      slug: "multi-types",
      fields: multiTypeFields,
    });

    assert.ok(schema.id);
    assert.equal(schema.fields.length, 8);

    // Valid entry payload
    const validEntry = await CustomSchemaService.createRecord(STORE_ID, schema.id, {
      title: "Handmade Kashmiri Shawl",
      price: 4999.5,
      releaseDate: "2026-11-04T12:00:00Z",
      inStock: true,
      photoUrl: "https://cdn.example.com/shawl.jpg",
      categoryRef: "cat_textiles_01",
      badge: "FEATURED",
      metadata: { weave: "Pashmina", artisanId: "art_991" },
    });

    assert.ok(validEntry.id);
    assert.equal(validEntry.data.title, "Handmade Kashmiri Shawl");
    assert.equal(validEntry.data.price, 4999.5);
    assert.equal(validEntry.data.badge, "FEATURED");

    // Invalid entry tests
    // 1. Missing required field
    await assert.rejects(
      async () => {
        await CustomSchemaService.createRecord(STORE_ID, schema.id, {
          price: 100,
          releaseDate: "2026-11-04",
          photoUrl: "https://example.com/p.jpg",
        });
      },
      /Field "title" is required/
    );

    // 2. Invalid number
    await assert.rejects(
      async () => {
        await CustomSchemaService.createRecord(STORE_ID, schema.id, {
          title: "Valid Title",
          price: "not-a-number",
          releaseDate: "2026-11-04",
          photoUrl: "https://example.com/p.jpg",
        });
      },
      /must be a valid number/
    );

    // 3. Invalid date
    await assert.rejects(
      async () => {
        await CustomSchemaService.createRecord(STORE_ID, schema.id, {
          title: "Valid Title",
          price: 100,
          releaseDate: "yesterday-or-tomorrow",
          photoUrl: "https://example.com/p.jpg",
        });
      },
      /must be a valid date/
    );

    // 4. Invalid enum option
    await assert.rejects(
      async () => {
        await CustomSchemaService.createRecord(STORE_ID, schema.id, {
          title: "Valid Title",
          price: 100,
          releaseDate: "2026-11-04",
          photoUrl: "https://example.com/p.jpg",
          badge: "DISCONTINUED", // Not in ['NEW', 'SALE', 'FEATURED']
        });
      },
      /must be one of: NEW, SALE, FEATURED/
    );

    // 5. Invalid image URL
    await assert.rejects(
      async () => {
        await CustomSchemaService.createRecord(STORE_ID, schema.id, {
          title: "Valid Title",
          price: 100,
          releaseDate: "2026-11-04",
          photoUrl: "random string that is not a url",
        });
      },
      /must be a valid image URL/
    );
  });

  // ---------------------------------------------------------------------------
  // 3. Prompt Examples Implementation & Testing
  // ---------------------------------------------------------------------------

  it("Example 1: Blogs content model", async () => {
    const blogSchema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Store Blog Articles",
      slug: "store-blogs",
      fields: [
        { name: "title", type: "text", required: true },
        { name: "slug", type: "text", required: true },
        { name: "excerpt", type: "text" },
        { name: "content", type: "richtext" },
        { name: "coverImage", type: "image" },
        { name: "category", type: "enum", options: ["Fashion", "Lifestyle", "BehindTheScenes"] },
        { name: "publishedDate", type: "date" },
        { name: "isFeatured", type: "boolean" },
      ],
    });

    const entry = await CustomSchemaService.createRecord(STORE_ID, blogSchema.id, {
      title: "Sustainable Indigo Dyeing in Rural Rajasthan",
      slug: "sustainable-indigo-dyeing",
      excerpt: "Exploring natural fermentation vats and heritage block printing.",
      content: "<p>The tradition of natural indigo dyeing has been practiced for over 400 years...</p>",
      coverImage: "https://cdn.sellerhub.test/blogs/indigo.jpg",
      category: "BehindTheScenes",
      publishedDate: "2026-10-15T09:00:00Z",
      isFeatured: true,
    });

    assert.equal(entry.data.category, "BehindTheScenes");
    assert.equal(entry.data.isFeatured, true);
  });

  it("Example 2: FAQs content model", async () => {
    const faqSchema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Frequently Asked Questions",
      slug: "store-faqs",
      fields: [
        { name: "question", type: "text", required: true },
        { name: "answer", type: "text", required: true },
        { name: "category", type: "enum", options: ["Shipping", "Returns", "Payments", "Products"] },
        { name: "sortOrder", type: "number" },
      ],
    });

    const entry = await CustomSchemaService.createRecord(STORE_ID, faqSchema.id, {
      question: "Do you ship internationally?",
      answer: "Yes, we ship to over 50 countries via DHL Express.",
      category: "Shipping",
      sortOrder: 1,
    });

    assert.equal(entry.data.category, "Shipping");
    assert.equal(entry.data.sortOrder, 1);
  });

  it("Example 3: Warranty Claims content model", async () => {
    const warrantySchema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Warranty Claims",
      slug: "warranty-claims",
      fields: [
        { name: "customerName", type: "text", required: true },
        { name: "orderId", type: "reference", referenceTarget: "orders", required: true },
        { name: "productId", type: "reference", referenceTarget: "products", required: true },
        { name: "issueDescription", type: "text", required: true },
        { name: "photoProof", type: "image" },
        { name: "status", type: "enum", options: ["submitted", "in_review", "approved", "rejected"] },
        { name: "claimDate", type: "date" },
      ],
    });

    const entry = await CustomSchemaService.createRecord(STORE_ID, warrantySchema.id, {
      customerName: "Rahul Sharma",
      orderId: "ord_2026_9941",
      productId: "prod_leather_briefcase",
      issueDescription: "Zipper slider decoupled after 2 weeks of use.",
      photoProof: "https://cdn.sellerhub.test/claims/photo_01.jpg",
      status: "submitted",
      claimDate: "2026-11-01T10:30:00Z",
    });

    assert.equal(entry.data.customerName, "Rahul Sharma");
    assert.equal(entry.data.status, "submitted");
  });

  it("Example 4: Testimonials content model", async () => {
    const testimonialSchema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Buyer Testimonials",
      slug: "testimonials",
      fields: [
        { name: "authorName", type: "text", required: true },
        { name: "rating", type: "number", required: true, validation: { min: 1, max: 5 } },
        { name: "feedback", type: "text", required: true },
        { name: "avatarUrl", type: "image" },
        { name: "verifiedBuyer", type: "boolean" },
      ],
    });

    const entry = await CustomSchemaService.createRecord(STORE_ID, testimonialSchema.id, {
      authorName: "Ananya Iyer",
      rating: 5,
      feedback: "Exceptional brass craftsmanship. Looks magnificent on our mantelpiece.",
      avatarUrl: "https://cdn.sellerhub.test/avatars/ananya.jpg",
      verifiedBuyer: true,
    });

    assert.equal(entry.data.rating, 5);
    assert.equal(entry.data.verifiedBuyer, true);
  });

  it("Example 5: Size Guides content model", async () => {
    const sizeGuideSchema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Apparel Size Guides",
      slug: "size-guides",
      fields: [
        { name: "productType", type: "text", required: true },
        { name: "measurementUnit", type: "enum", options: ["cm", "inches"], required: true },
        { name: "chartData", type: "json", required: true },
      ],
    });

    const entry = await CustomSchemaService.createRecord(STORE_ID, sizeGuideSchema.id, {
      productType: "Men's Linen Kurta",
      measurementUnit: "inches",
      chartData: {
        headers: ["Size", "Chest", "Waist", "Length"],
        rows: [
          ["S", 38, 36, 40],
          ["M", 40, 38, 41],
          ["L", 42, 40, 42],
          ["XL", 44, 42, 43],
        ],
      },
    });

    assert.equal(entry.data.productType, "Men's Linen Kurta");
    assert.equal(entry.data.chartData.rows.length, 4);
  });

  it("Example 6: Store Locations content model", async () => {
    const locationSchema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Store Locations & Retail Outlets",
      slug: "store-locations",
      fields: [
        { name: "name", type: "text", required: true },
        { name: "address", type: "text", required: true },
        { name: "city", type: "text", required: true },
        { name: "latitude", type: "number" },
        { name: "longitude", type: "number" },
        { name: "openingHours", type: "json" },
        { name: "isActive", type: "boolean" },
      ],
    });

    const entry = await CustomSchemaService.createRecord(STORE_ID, locationSchema.id, {
      name: "Flagship Kala Ghoda Studio",
      address: "14 Ropewalk Lane, Kala Ghoda, Fort",
      city: "Mumbai",
      latitude: 18.9284,
      longitude: 72.8329,
      openingHours: { mon_sat: "11:00 AM - 8:00 PM", sun: "12:00 PM - 6:00 PM" },
      isActive: true,
    });

    assert.equal(entry.data.city, "Mumbai");
    assert.equal(entry.data.latitude, 18.9284);
  });

  it("Example 7: Custom Forms content model", async () => {
    const formSchema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Custom Inquiries & Leads",
      slug: "custom-forms",
      fields: [
        { name: "formTitle", type: "text", required: true },
        { name: "recipientEmail", type: "text", required: true },
        { name: "fieldsConfig", type: "json", required: true },
      ],
    });

    const entry = await CustomSchemaService.createRecord(STORE_ID, formSchema.id, {
      formTitle: "Bespoke Bridal Inquiry Form",
      recipientEmail: "concierge@handcrafts.com",
      fieldsConfig: [
        { name: "eventDate", type: "date", label: "Wedding Date", required: true },
        { name: "budgetRange", type: "select", options: ["₹1L - ₹2.5L", "₹2.5L - ₹5L", "₹5L+"] },
      ],
    });

    assert.equal(entry.data.formTitle, "Bespoke Bridal Inquiry Form");
    assert.equal(entry.data.fieldsConfig.length, 2);
  });

  // ---------------------------------------------------------------------------
  // 4. Auto-Generated Admin UI Configuration
  // ---------------------------------------------------------------------------
  it("Admin UI: Generates form widgets, table columns, formatters, and search configs", async () => {
    const schema = await CustomSchemaService.getSchema(STORE_ID, "warranty-claims");
    assert.ok(schema);

    const adminUi = CustomSchemaService.generateAdminUi(schema);

    assert.equal(adminUi.title, "Warranty Claims");
    assert.equal(adminUi.slug, "warranty-claims");

    // Form Schema checks
    assert.ok(adminUi.formSchema.length >= 7);
    const customerField = adminUi.formSchema.find((f) => f.name === "customerName")!;
    assert.equal(customerField.widget, "text_input");
    assert.equal(customerField.required, true);

    const statusField = adminUi.formSchema.find((f) => f.name === "status")!;
    assert.equal(statusField.widget, "select");
    assert.ok(statusField.options?.some((o) => o.value === "submitted"));

    const photoField = adminUi.formSchema.find((f) => f.name === "photoProof")!;
    assert.equal(photoField.widget, "image_uploader");

    const claimDateField = adminUi.formSchema.find((f) => f.name === "claimDate")!;
    assert.equal(claimDateField.widget, "date_picker");

    // Table Column checks
    assert.ok(adminUi.tableColumns.some((c) => c.key === "status" && c.formatter === "badge"));
    assert.ok(adminUi.tableColumns.some((c) => c.key === "photoProof" && c.formatter === "image_thumbnail"));
    assert.ok(adminUi.tableColumns.some((c) => c.key === "published" && c.formatter === "boolean_pill"));

    // Search and Filter configs
    assert.ok(adminUi.searchConfig.searchableFields.includes("customerName"));
    assert.ok(adminUi.filterConfig.filterableFields.includes("status"));
  });

  // ---------------------------------------------------------------------------
  // 5. Advanced Mode: SQL Migration Generator
  // ---------------------------------------------------------------------------
  it("SQL Generator: Generates DDL, check constraints, indexes, and RLS policies", async () => {
    const schema = await CustomSchemaService.getSchema(STORE_ID, "store-faqs");
    assert.ok(schema);

    const migration = CustomSchemaService.generateSqlMigration(STORE_ID, schema);

    assert.equal(migration.tableName, "store_content_store_faqs");
    assert.ok(migration.upSql.includes("CREATE TABLE IF NOT EXISTS public.store_content_store_faqs"));
    assert.ok(migration.upSql.includes("store_id TEXT NOT NULL REFERENCES public.stores(id)"));
    assert.ok(migration.upSql.includes("question TEXT NOT NULL"));
    assert.ok(migration.upSql.includes("category TEXT CHECK (category IN ('Shipping', 'Returns', 'Payments', 'Products'))"));
    assert.ok(migration.upSql.includes("raw_data JSONB NOT NULL DEFAULT '{}'::jsonb"));
    assert.ok(migration.upSql.includes("idx_store_content_store_faqs_store"));
    assert.ok(migration.upSql.includes("ALTER TABLE public.store_content_store_faqs ENABLE ROW LEVEL SECURITY;"));
    assert.ok(migration.upSql.includes("CREATE POLICY \"Public read published store_content_store_faqs\""));
    assert.ok(migration.downSql.includes("DROP TABLE IF EXISTS public.store_content_store_faqs CASCADE;"));
  });

  // ---------------------------------------------------------------------------
  // 6. Record Updates, Deletions & Content Entry Aliases
  // ---------------------------------------------------------------------------
  it("CRUD & Aliases: Updates and deletes records with validation, verifying entry aliases", async () => {
    const schema = await CustomSchemaService.getSchema(STORE_ID, "testimonials");
    assert.ok(schema);

    const entries = await CustomSchemaService.listEntries(STORE_ID, schema.id);
    assert.ok(entries.length >= 1);
    const firstEntry = entries[0];

    // Update with valid data
    const updated = await CustomSchemaService.updateEntry(STORE_ID, schema.id, firstEntry.id, {
      data: { rating: 4 },
      published: false,
    });
    assert.equal(updated.data.rating, 4);
    assert.equal(updated.published, false);

    // Update with invalid data should be rejected
    await assert.rejects(
      async () => {
        await CustomSchemaService.updateEntry(STORE_ID, schema.id, firstEntry.id, {
          data: { rating: 10 }, // max is 5
        });
      },
      /must be at most 5/
    );

    // Get single entry
    const fetched = await CustomSchemaService.getEntry(STORE_ID, schema.id, firstEntry.id);
    assert.ok(fetched);
    assert.equal(fetched.data.rating, 4);

    // Delete entry
    await CustomSchemaService.deleteEntry(STORE_ID, firstEntry.id);
    const afterDelete = await CustomSchemaService.getEntry(STORE_ID, schema.id, firstEntry.id);
    assert.equal(afterDelete, null);
  });
});

