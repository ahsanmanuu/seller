/**
 * Flow 16: Route Editor
 *
 * Comprehensive Automated Test Suite
 *
 * Covers:
 * 1. Route CRUD & Dual-naming compatibility (Flow 16 + Step 10)
 * 2. URL Pattern Matching (Exact, Dynamic :param and [param], Wildcard /*)
 * 3. Specificity & Priority Conflict Resolution (Higher priority wins, exact segment > param > wildcard)
 * 4. Authentication enforcement (authRequired = true blocks unauthenticated with 401)
 * 5. Flow 16 Core Target Dispatches:
 *    - Example 1: /about -> page (renders EditorPage)
 *    - Example 2: /support -> page (renders EditorPage, handles 404 for missing page)
 *    - Example 3: /custom-endpoint -> function (executes sandboxed StoreFunction with params/body)
 *    - Example 4: /old-page -> redirect to /new-page (HTTP 301/302 with dynamic parameter interpolation)
 *    - Example 5: /blogs/[slug] -> content_type (resolves CustomRecord from CustomSchema)
 */

import "./setupTestEnv.js";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { db } from "../db/database.js";
import { CustomRouteService } from "../services/customRouteService.js";
import { StorePageEditorService } from "../services/storePageEditorService.js";
import { StoreFunctionService } from "../services/storeFunctionService.js";
import { CustomSchemaService } from "../services/customSchemaService.js";

const STORE_ID = "store_test_route_editor";

describe("Flow 16: Route Editor & Dynamic Target Dispatch", () => {
  before(async () => {
    // 1. Seed test store if missing
    if (!db.stores.some((s) => s.id === STORE_ID)) {
      db.stores.push({
        id: STORE_ID,
        name: "Route Editor Test Store",
        slug: "route-editor-test-store",
        owner_email: "merchant@routes.test",
        created_at: new Date().toISOString(),
      } as any);
    }

    // 2. Seed pages for page targets
    StorePageEditorService.createPage(STORE_ID, {
      title: "About Us",
      slug: "about",
      path: "/about",
      blocks: [
        {
          id: "blk_about_heading",
          type: "heading",
          props: { text: "About Our Brand", level: 1 },
          styles: {},
        },
      ],
    });

    // 3. Seed a function for function targets
    await StoreFunctionService.createFunction(STORE_ID, {
      name: "customEndpointHandler",
      description: "Custom endpoint handler for order tax calculation",
      runtime: "javascript",
      code: `
        const amount = context.amount || 100;
        const rate = context.rate || 0.18;
        return {
          tax: amount * rate,
          total: amount * (1 + rate),
          caller: context.user ? context.user.email : 'guest'
        };
      `,
    });

    // 4. Seed a custom schema and records for content_type targets
    const blogSchema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Blog Posts",
      slug: "blogs",
      description: "Editorial blog articles",
      fields: [
        { name: "title", type: "text", required: true },
        { name: "excerpt", type: "text" },
        { name: "content", type: "richtext" },
      ],
    });

    await CustomSchemaService.createRecord(
      STORE_ID,
      blogSchema.id,
      {
        title: "Welcome to Our Store",
        excerpt: "We are excited to share our handcraft story.",
        content: "<p>Read full craft story here.</p>",
      },
      "welcome-to-our-store",
      true
    );
  });

  // ---------------------------------------------------------------------------
  // 1. CRUD & Dual Naming Compatibility
  // ---------------------------------------------------------------------------
  it("CRUD 1: Creates a custom route using modern Flow 16 fields", async () => {
    const route = await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/about",
      targetType: "page",
      target: "about",
      statusCode: 200,
      authRequired: false,
      priority: 10,
    });

    assert.ok(route.id, "Route must have an ID");
    assert.equal(route.pattern, "/about");
    assert.equal(route.fromPath, "/about", "fromPath backwards compatibility");
    assert.equal(route.target, "about");
    assert.equal(route.toTarget, "about", "toTarget backwards compatibility");
    assert.equal(route.targetType, "page");
    assert.equal(route.type, "page", "type backwards compatibility");
    assert.equal(route.statusCode, 200);
    assert.equal(route.authRequired, false);
    assert.equal(route.priority, 10);
  });

  it("CRUD 2: Creates a route using legacy Step 10 fields and normalizes paths", async () => {
    const route = await CustomRouteService.createRoute(STORE_ID, {
      fromPath: "contact-us/",
      toTarget: "support",
      type: "page",
      priority: 5,
    });

    assert.equal(route.pattern, "/contact-us", "Path should be normalized with leading slash and trimmed trailing slash");
    assert.equal(route.target, "support");
    assert.equal(route.targetType, "page");
  });

  it("CRUD 3: Prevents duplicate route patterns within the same store", async () => {
    await assert.rejects(
      async () => {
        await CustomRouteService.createRoute(STORE_ID, {
          pattern: "/about",
          targetType: "page",
          target: "about-duplicate",
        });
      },
      /already exists|already taken/i
    );
  });

  it("CRUD 4: Updates route priority, statusCode, and auth requirements", async () => {
    const routes = await CustomRouteService.listRoutes(STORE_ID);
    const aboutRoute = routes.find((r) => r.pattern === "/about")!;
    assert.ok(aboutRoute, "About route should exist");

    const updated = await CustomRouteService.updateRoute(STORE_ID, aboutRoute.id, {
      priority: 25,
      authRequired: true,
      statusCode: 200,
    });

    assert.equal(updated.priority, 25);
    assert.equal(updated.authRequired, true);

    // Re-fetch to ensure persistence
    const fetched = await CustomRouteService.getRoute(STORE_ID, aboutRoute.id);
    assert.equal(fetched?.priority, 25);
    assert.equal(fetched?.authRequired, true);

    // Reset authRequired to false for subsequent tests
    await CustomRouteService.updateRoute(STORE_ID, aboutRoute.id, {
      authRequired: false,
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Pattern Matching: Exact, Dynamic (:param, [param]), and Wildcards
  // ---------------------------------------------------------------------------
  it("Pattern 1: Matches exact static URL path", () => {
    const match = CustomRouteService.matchPattern("/about", "/about");
    assert.equal(match.matches, true);
    assert.deepEqual(match.params, {});
    assert.equal(match.specificity, 100);

    const nonMatch = CustomRouteService.matchPattern("/about", "/about/team");
    assert.equal(nonMatch.matches, false);
  });

  it("Pattern 2: Matches Next.js bracket style dynamic parameter [slug]", () => {
    const match = CustomRouteService.matchPattern("/blogs/[slug]", "/blogs/artisan-handicrafts");
    assert.equal(match.matches, true);
    assert.equal(match.params.slug, "artisan-handicrafts");

    const matchMulti = CustomRouteService.matchPattern(
      "/catalog/[category]/[productId]",
      "/catalog/textiles/prod_991"
    );
    assert.equal(matchMulti.matches, true);
    assert.equal(matchMulti.params.category, "textiles");
    assert.equal(matchMulti.params.productId, "prod_991");
  });

  it("Pattern 3: Matches Express colon style dynamic parameter :param", () => {
    const match = CustomRouteService.matchPattern("/users/:userId/orders", "/users/usr_456/orders");
    assert.equal(match.matches, true);
    assert.equal(match.params.userId, "usr_456");
  });

  it("Pattern 4: Matches wildcard /* path with trailing rest parameter", () => {
    const match = CustomRouteService.matchPattern("/docs/*", "/docs/getting-started/quickstart");
    assert.equal(match.matches, true);
    assert.equal(match.params.wildcard, "getting-started/quickstart");
  });

  // ---------------------------------------------------------------------------
  // 3. Specificity & Priority Conflict Resolution
  // ---------------------------------------------------------------------------
  it("Priority: Route with higher priority wins over lower priority", async () => {
    // Register generic dynamic route with low priority
    await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/items/[slug]",
      targetType: "redirect",
      target: "/general-item/[slug]",
      priority: 0,
    });

    // Register high priority VIP route for specific item
    await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/items/special",
      targetType: "redirect",
      target: "/vip-offer",
      priority: 50,
    });

    const resolution = await CustomRouteService.resolveRoute(STORE_ID, "/items/special");
    assert.ok(resolution, "Should resolve a route");
    assert.equal(resolution.pattern, "/items/special");
    assert.equal(resolution.target, "/vip-offer");
    assert.equal(resolution.priority, 50);
  });

  // ---------------------------------------------------------------------------
  // 4. Authentication Enforcement
  // ---------------------------------------------------------------------------
  it("Auth: Blocks unauthenticated request with 401 when authRequired is true", async () => {
    await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/members-only",
      targetType: "page",
      target: "about",
      authRequired: true,
      priority: 10,
    });

    // Execution without authentication
    const guestResult = await CustomRouteService.executeRoute(STORE_ID, "/members-only", {
      isAuthenticated: false,
    });

    assert.equal(guestResult.matched, true);
    assert.equal(guestResult.statusCode, 401);
    assert.equal(guestResult.requiresAuth, true);
    assert.ok(guestResult.error?.includes("Authentication required"));

    // Execution with authenticated user
    const memberResult = await CustomRouteService.executeRoute(STORE_ID, "/members-only", {
      isAuthenticated: true,
      user: { id: "user_123", email: "member@example.com" },
    });

    assert.equal(memberResult.matched, true);
    assert.equal(memberResult.statusCode, 200);
    assert.equal(memberResult.requiresAuth, undefined);
    assert.ok(memberResult.page);
  });

  // ---------------------------------------------------------------------------
  // 5. Flow 16 Examples Implementation Verification
  // ---------------------------------------------------------------------------

  it("Example 1: /about -> page (renders EditorPage)", async () => {
    const result = await CustomRouteService.executeRoute(STORE_ID, "/about");

    assert.equal(result.matched, true);
    assert.equal(result.statusCode, 200);
    assert.equal(result.targetType, "page");
    assert.ok(result.page, "Page should be returned");
    assert.equal(result.page.slug, "about");
    assert.equal(result.page.title, "About Us");
    assert.ok(result.page.blocks.length >= 1);
  });

  it("Example 2: /support -> page (renders EditorPage, handles 404 for missing target)", async () => {
    // Route points to 'support-page' which does not exist yet
    await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/support",
      targetType: "page",
      target: "support-page",
      statusCode: 200,
    });

    const notFoundResult = await CustomRouteService.executeRoute(STORE_ID, "/support");
    assert.equal(notFoundResult.matched, true);
    assert.equal(notFoundResult.statusCode, 404);
    assert.ok(notFoundResult.error?.includes("support-page"));

    // Now create the missing page and re-execute
    StorePageEditorService.createPage(STORE_ID, {
      title: "Customer Support & FAQ",
      slug: "support-page",
      blocks: [
        {
          id: "blk_support_faq",
          type: "FAQ",
          props: { items: [{ q: "What is delivery time?", a: "2-4 business days" }] },
          styles: {},
        },
      ],
    });

    const foundResult = await CustomRouteService.executeRoute(STORE_ID, "/support");
    assert.equal(foundResult.matched, true);
    assert.equal(foundResult.statusCode, 200);
    assert.ok(foundResult.page);
    assert.equal(foundResult.page.title, "Customer Support & FAQ");
  });

  it("Example 3: /custom-endpoint -> function (executes sandboxed function)", async () => {
    await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/custom-endpoint",
      targetType: "function",
      target: "customEndpointHandler",
      statusCode: 200,
    });

    const result = await CustomRouteService.executeRoute(STORE_ID, "/custom-endpoint", {
      body: { amount: 500, rate: 0.18 },
      user: { email: "buyer@checkout.com" },
    });

    assert.equal(result.matched, true);
    assert.equal(result.statusCode, 200);
    assert.equal(result.targetType, "function");
    assert.ok(result.output, "Function should produce output");
    assert.equal(result.output.tax, 90);
    assert.equal(result.output.total, 590);
    assert.equal(result.output.caller, "buyer@checkout.com");
  });

  it("Example 4: /old-page -> redirect to /new-page (HTTP 301/302 + param interpolation)", async () => {
    // Simple redirect
    await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/old-about",
      targetType: "redirect",
      target: "/about",
      statusCode: 301,
    });

    const redirectSimple = await CustomRouteService.executeRoute(STORE_ID, "/old-about");
    assert.equal(redirectSimple.matched, true);
    assert.equal(redirectSimple.statusCode, 301);
    assert.equal(redirectSimple.targetType, "redirect");
    assert.equal(redirectSimple.redirectUrl, "/about");

    // Dynamic redirect with parameter interpolation
    await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/legacy-product/[productId]",
      targetType: "redirect",
      target: "/products/[productId]",
      statusCode: 308,
    });

    const redirectDynamic = await CustomRouteService.executeRoute(
      STORE_ID,
      "/legacy-product/sku_silk_saree_01"
    );
    assert.equal(redirectDynamic.matched, true);
    assert.equal(redirectDynamic.statusCode, 308);
    assert.equal(redirectDynamic.redirectUrl, "/products/sku_silk_saree_01");
    assert.equal(redirectDynamic.params?.productId, "sku_silk_saree_01");
  });

  it("Example 5: /blogs/[slug] -> content_type page (resolves CustomRecord from CustomSchema)", async () => {
    await CustomRouteService.createRoute(STORE_ID, {
      pattern: "/blogs/[slug]",
      targetType: "content_type",
      target: "blogs",
      statusCode: 200,
    });

    // 1. Existing published article
    const successResult = await CustomRouteService.executeRoute(
      STORE_ID,
      "/blogs/welcome-to-our-store"
    );
    assert.equal(successResult.matched, true);
    assert.equal(successResult.statusCode, 200);
    assert.equal(successResult.targetType, "content_type");
    assert.ok(successResult.schema, "Schema should be attached");
    assert.equal(successResult.schema.slug, "blogs");
    assert.ok(successResult.entry, "Custom record entry should be resolved");
    assert.equal(successResult.entry.slug, "welcome-to-our-store");
    assert.equal(successResult.entry.data.title, "Welcome to Our Store");

    // 2. Non-existent article slug should return 404
    const notFoundResult = await CustomRouteService.executeRoute(
      STORE_ID,
      "/blogs/non-existent-article"
    );
    assert.equal(notFoundResult.matched, true);
    assert.equal(notFoundResult.statusCode, 404);
    assert.equal(notFoundResult.entry, null);
  });

  it("Cleanup: Deletes created route and verifies it no longer resolves", async () => {
    const routes = await CustomRouteService.listRoutes(STORE_ID);
    const oldAboutRoute = routes.find((r) => r.pattern === "/old-about")!;
    assert.ok(oldAboutRoute, "Route should exist before delete");

    await CustomRouteService.deleteRoute(STORE_ID, oldAboutRoute.id);

    const recheck = await CustomRouteService.getRoute(STORE_ID, oldAboutRoute.id);
    assert.equal(recheck, null);

    const resolution = await CustomRouteService.resolveRoute(STORE_ID, "/old-about");
    assert.equal(resolution, null);
  });
});
