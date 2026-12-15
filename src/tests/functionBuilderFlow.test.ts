/**
 * Flow 18: Function Builder
 *
 * Comprehensive Automated Test Suite
 *
 * Covers:
 * 1. Function Types:
 *    - api_endpoint, webhook_handler, background_action, loader, hook_action
 * 2. Core Fields:
 *    - name, slug, routePath, method, inputSchema, outputSchema, codeDraft, permissions, secrets, version
 * 3. Safety Rules:
 *    - Rule 1: Generated/created code starts in 'draft' status by default
 *    - Rule 2: Code must pass lint/validation (syntax checks + security scanner)
 *    - Rule 3: Deploy only after approval (promotes draft, bumps version, records immutable snapshot)
 *    - Rule 4: No unsafe eval by default (strictly disallows eval() in scanner and sandbox)
 * 4. Secrets Injection:
 *    - Merchant secrets safely injected into VM context without exposing process.env
 * 5. Permissions Enforcement:
 *    - Public endpoints vs admin-restricted endpoints
 * 6. Versioning & Rollback:
 *    - Immutable snapshot creation on deploy and successful rollback to target version
 */

import "./setupTestEnv.js";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { db } from "../db/database.js";
import { StoreFunctionService } from "../services/storeFunctionService.js";

const STORE_ID = "store_test_function_builder";

describe("Flow 18: Function Builder & Sandboxed Execution", () => {
  before(() => {
    // Seed store if missing
    if (!db.stores.some((s) => s.id === STORE_ID)) {
      db.stores.push({
        id: STORE_ID,
        name: "Function Builder Test Store",
        slug: "fn-builder-store",
        owner_email: "merchant@functions.test",
        created_at: new Date().toISOString(),
      } as any);
    }
  });

  // ---------------------------------------------------------------------------
  // 1. Function Types & Core Field Creation
  // ---------------------------------------------------------------------------
  it("Types & Fields: Creates functions with all 5 function types and required metadata fields", async () => {
    // 1. API Endpoint
    const apiFn = await StoreFunctionService.createFunction(STORE_ID, {
      name: "Calculate Loyalty Points",
      slug: "calculate-loyalty",
      functionType: "api_endpoint",
      routePath: "/api/custom/loyalty-points",
      method: "POST",
      inputSchema: { type: "object", required: ["cartTotal"] },
      outputSchema: { type: "object", properties: { points: { type: "number" } } },
      codeDraft: `
        const total = payload.cartTotal || 0;
        const multiplier = secrets.TIER_MULTIPLIER ? Number(secrets.TIER_MULTIPLIER) : 2;
        return { points: Math.floor(total * multiplier), tier: "GOLD" };
      `,
      permissions: ["public"],
      secrets: { TIER_MULTIPLIER: "3" },
    });

    assert.ok(apiFn.id);
    assert.equal(apiFn.functionType, "api_endpoint");
    assert.equal(apiFn.routePath, "/api/custom/loyalty-points");
    assert.equal(apiFn.method, "POST");
    assert.equal(apiFn.version, 1);
    assert.equal(apiFn.status, "draft", "Safety Rule 1: Function starts in draft status");
    assert.equal(apiFn.secrets.TIER_MULTIPLIER, "3");

    // 2. Webhook Handler
    const webhookFn = await StoreFunctionService.createFunction(STORE_ID, {
      name: "Razorpay Webhook Handler",
      slug: "razorpay-webhook",
      functionType: "webhook_handler",
      routePath: "/api/webhooks/razorpay",
      method: "POST",
      codeDraft: `
        console.log("Processing Razorpay event:", payload.event);
        return { received: true, eventId: payload.id };
      `,
      permissions: ["public"],
    });
    assert.equal(webhookFn.functionType, "webhook_handler");

    // 3. Background Action
    const bgFn = await StoreFunctionService.createFunction(STORE_ID, {
      name: "Nightly Inventory Reconciliation",
      slug: "nightly-inventory-sync",
      functionType: "background_action",
      method: "POST",
      codeDraft: `
        console.log("Nightly sync starting for store");
        return { reconciled: 142, discrepancies: 0 };
      `,
      permissions: ["admin"],
    });
    assert.equal(bgFn.functionType, "background_action");

    // 4. Loader
    const loaderFn = await StoreFunctionService.createFunction(STORE_ID, {
      name: "Trending Products Loader",
      slug: "trending-products-loader",
      functionType: "loader",
      method: "GET",
      codeDraft: `
        return {
          featuredIds: ["prod_1", "prod_2"],
          bannerText: "Handpicked Artisanal Textiles"
        };
      `,
      permissions: ["public"],
    });
    assert.equal(loaderFn.functionType, "loader");
    assert.equal(loaderFn.method, "GET");

    // 5. Hook Action
    const hookFn = await StoreFunctionService.createFunction(STORE_ID, {
      name: "On Order Created Hook",
      slug: "on-order-created-hook",
      functionType: "hook_action",
      codeDraft: `
        console.log("Order hook received for order:", payload.orderId);
        return { tag: "VIP_CUSTOMER_FLAGGED" };
      `,
    });
    assert.equal(hookFn.functionType, "hook_action");
  });

  // ---------------------------------------------------------------------------
  // 2. Safety Rule 2: Linting & Security Static Scanner
  // ---------------------------------------------------------------------------
  it("Safety 2: Linter passes clean code and reports syntax errors", () => {
    // Valid code
    const cleanResult = StoreFunctionService.lintAndValidateCode(`
      const tax = payload.amount * 0.18;
      return { tax, total: payload.amount + tax };
    `);
    assert.equal(cleanResult.valid, true);
    assert.equal(cleanResult.errors.length, 0);
    assert.equal(cleanResult.securityViolations.length, 0);

    // Broken syntax
    const brokenResult = StoreFunctionService.lintAndValidateCode(`
      const x = ; // syntax error
    `);
    assert.equal(brokenResult.valid, false);
    assert.ok(brokenResult.errors.some((e) => e.includes("Syntax error")));
  });

  it("Safety 2 & 4: Scanner strictly blocks unsafe eval, Function constructor, and process tampering", () => {
    // 1. eval()
    const evalResult = StoreFunctionService.lintAndValidateCode(`
      const res = eval("2 + 2");
      return res;
    `);
    assert.equal(evalResult.valid, false);
    assert.ok(evalResult.securityViolations.some((v) => v.includes("eval() is strictly forbidden")));

    // 2. Function constructor
    const functionResult = StoreFunctionService.lintAndValidateCode(`
      const dynamicFn = new Function("return 42");
      return dynamicFn();
    `);
    assert.equal(functionResult.valid, false);
    assert.ok(functionResult.securityViolations.some((v) => v.includes("Dynamic Function constructor is strictly forbidden")));

    // 3. process.exit & process.env
    const processResult = StoreFunctionService.lintAndValidateCode(`
      process.exit(1);
    `);
    assert.equal(processResult.valid, false);
    assert.ok(processResult.securityViolations.some((v) => v.includes("Process manipulation")));

    const envResult = StoreFunctionService.lintAndValidateCode(`
      const secret = process.env.DATABASE_URL;
      return secret;
    `);
    assert.equal(envResult.valid, false);
    assert.ok(envResult.securityViolations.some((v) => v.includes("process.env is forbidden")));

    // 4. require() & child_process
    const requireResult = StoreFunctionService.lintAndValidateCode(`
      const cp = require("child_process");
    `);
    assert.equal(requireResult.valid, false);
    assert.ok(requireResult.securityViolations.some((v) => v.includes("require() is forbidden")));
  });

  it("Safety 2: Rejects creating or updating a function with security violations", async () => {
    await assert.rejects(
      async () => {
        await StoreFunctionService.createFunction(STORE_ID, {
          name: "Malicious Function",
          codeDraft: `eval("console.log('pwned')");`,
        });
      },
      /Unsafe eval\(\) is strictly forbidden/
    );
  });

  // ---------------------------------------------------------------------------
  // 3. Safety Rule 3: Deploy Only After Approval
  // ---------------------------------------------------------------------------
  it("Safety 3: Requires approver identity to deploy and increments version snapshot", async () => {
    const fn = await StoreFunctionService.getFunction(STORE_ID, "calculate-loyalty");
    assert.ok(fn);
    assert.equal(fn.status, "draft");
    assert.equal(fn.version, 1);

    // Attempting deployment without approver must fail
    await assert.rejects(
      async () => {
        await StoreFunctionService.deployFunction(STORE_ID, fn.id, { approvedBy: "" });
      },
      /approver identity is required/
    );

    // Deploy with valid approval
    const deployed = await StoreFunctionService.deployFunction(STORE_ID, fn.id, {
      approvedBy: "admin@sellerhub.test",
      notes: "Reviewed and verified gold tier multiplier",
    });

    assert.equal(deployed.function.status, "deployed");
    assert.equal(deployed.function.version, 2);
    assert.equal(deployed.function.deployedBy, "admin@sellerhub.test");
    assert.ok(deployed.function.deployedAt);
    assert.equal(deployed.version.version, 2);
    assert.equal(deployed.version.approvedBy, "admin@sellerhub.test");

    // Version history check
    const versions = await StoreFunctionService.listVersions(STORE_ID, fn.id);
    assert.ok(versions.length >= 1);
    assert.equal(versions[0].version, 2);
  });

  // ---------------------------------------------------------------------------
  // 4. Sandbox Execution with Secrets & Context
  // ---------------------------------------------------------------------------
  it("Execution: Executes deployed function, injecting secrets and parameters into the sandbox", async () => {
    const fn = await StoreFunctionService.getFunction(STORE_ID, "calculate-loyalty");
    assert.ok(fn);

    const result = await StoreFunctionService.executeFunction(STORE_ID, fn.id, { cartTotal: 1000 });

    assert.equal(result.success, true);
    assert.ok(result.output);
    assert.equal(result.output.tier, "GOLD");
    assert.equal(result.output.points, 3000, "1000 * TIER_MULTIPLIER (3) = 3000 points");
    assert.ok(result.executionTimeMs >= 0);
  });

  it("Execution: Enforces requireDeployed flag for production endpoints", async () => {
    // Create an undeployed draft function
    const draftFn = await StoreFunctionService.createFunction(STORE_ID, {
      name: "Draft Only Logic",
      slug: "draft-only",
      codeDraft: `return { status: "testing" };`,
    });

    // Normal invocation (testing in draft mode) succeeds
    const draftTest = await StoreFunctionService.executeFunction(STORE_ID, draftFn.id, {});
    assert.equal(draftTest.success, true);
    assert.equal(draftTest.output.status, "testing");

    // Production invocation with requireDeployed flag is blocked
    const prodCall = await StoreFunctionService.executeFunction(
      STORE_ID,
      draftFn.id,
      {},
      { requireDeployed: true }
    );
    assert.equal(prodCall.success, false);
    assert.ok(prodCall.error?.includes("in draft status and has not been approved"));
  });

  it("Permissions: Blocks non-admin callers when function specifies admin permissions", async () => {
    const bgFn = await StoreFunctionService.getFunction(STORE_ID, "nightly-inventory-sync");
    assert.ok(bgFn);
    assert.deepEqual(bgFn.permissions, ["admin"]);

    // Unauthenticated caller
    const guestCall = await StoreFunctionService.executeFunction(STORE_ID, bgFn.id, {});
    assert.equal(guestCall.success, false);
    assert.ok(guestCall.error?.includes("Permission denied"));

    // Admin caller
    const adminCall = await StoreFunctionService.executeFunction(
      STORE_ID,
      bgFn.id,
      {},
      { user: { isAdmin: true } }
    );
    assert.equal(adminCall.success, true);
    assert.equal(adminCall.output.reconciled, 142);
  });

  // ---------------------------------------------------------------------------
  // 5. Version Snapshot Rollback
  // ---------------------------------------------------------------------------
  it("Rollback: Modifying code reverts status to draft, and rollback restores previous version", async () => {
    const fn = await StoreFunctionService.getFunction(STORE_ID, "calculate-loyalty");
    assert.ok(fn);
    assert.equal(fn.status, "deployed");

    // 1. Merchant edits code draft
    const edited = await StoreFunctionService.updateFunction(STORE_ID, fn.id, {
      codeDraft: `
        // In-progress experimental 5x multiplier
        return { points: payload.cartTotal * 5, tier: "PLATINUM_EXPERIMENT" };
      `,
    });
    assert.equal(edited.status, "draft", "Editing code draft resets status to draft");

    // 2. Deploy version 3
    const v3 = await StoreFunctionService.deployFunction(STORE_ID, fn.id, {
      approvedBy: "lead_dev@sellerhub.test",
      notes: "Deployed platinum experiment",
    });
    assert.equal(v3.function.version, 3);

    const execV3 = await StoreFunctionService.executeFunction(STORE_ID, fn.id, { cartTotal: 100 });
    assert.equal(execV3.output.tier, "PLATINUM_EXPERIMENT");

    // 3. Rollback to version 2
    const rolledBack = await StoreFunctionService.rollbackFunction(STORE_ID, fn.id, 2);
    assert.equal(rolledBack.version, 2);

    const execRollback = await StoreFunctionService.executeFunction(STORE_ID, fn.id, { cartTotal: 100 });
    assert.equal(execRollback.output.tier, "GOLD");
  });

  // ---------------------------------------------------------------------------
  // 6. Inline Code Testing
  // ---------------------------------------------------------------------------
  it("runCode: Executes inline scratch code with captured console logs and timeout protection", async () => {
    const inlineResult = await StoreFunctionService.runCode(
      `
        console.log("Computing coupon discount...");
        const discount = Math.min(payload.subtotal * 0.2, 500);
        return { discount };
      `,
      { subtotal: 2000 }
    );

    assert.equal(inlineResult.success, true);
    assert.equal(inlineResult.output.discount, 400);
    assert.ok(inlineResult.logs.some((l) => l.includes("Computing coupon discount")));
  });
});

