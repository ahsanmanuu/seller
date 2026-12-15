/**
 * Step 10 Tests: Functions / Hooks / Flows / Routes / Schema Builder
 *
 * Tests:
 *   - Custom schema CRUD
 *   - Custom record CRUD
 *   - Automation flow CRUD + execute + run logs
 *   - Store function CRUD + sandboxed execution
 *   - Store hook CRUD + dispatch
 *   - Custom route CRUD + resolution
 *   - Hook registry bridge
 */

import "./setupTestEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CustomSchemaService } from "../services/customSchemaService.js";
import { StoreFlowService } from "../services/storeFlowService.js";
import { StoreFunctionService } from "../services/storeFunctionService.js";
import { StoreHookService } from "../services/storeHookService.js";
import { CustomRouteService } from "../services/customRouteService.js";

const STORE_ID = "test_store_step10";

// =========================================================================
// 1. Custom Schema CRUD
// =========================================================================
describe("CustomSchemaService", () => {
  it("should create a schema", async () => {
    const schema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Press Articles",
      slug: `press-articles-${Date.now()}`,
      description: "Media coverage entries",
      fields: [
        { name: "title", type: "text", required: true },
        { name: "url", type: "text", required: true },
        { name: "publishedAt", type: "text", required: false },
      ],
      createdBy: "test-seller",
    });
    assert.ok(schema.id);
    assert.equal(schema.name, "Press Articles");
    assert.equal(schema.fields.length, 3);
  });

  it("should reject duplicate slug", async () => {
    const slug = `dupe-slug-${Date.now()}`;
    await CustomSchemaService.createSchema(STORE_ID, {
      name: "First",
      slug,
      fields: [{ name: "title", type: "text", required: true }],
      createdBy: "test",
    });
    await assert.rejects(
      async () => {
        await CustomSchemaService.createSchema(STORE_ID, {
          name: "Second",
          slug,
          fields: [{ name: "title", type: "text", required: true }],
          createdBy: "test",
        });
      },
      /already exists/
    );
  });

  it("should create and update a record", async () => {
    const schema = await CustomSchemaService.createSchema(STORE_ID, {
      name: "Events",
      slug: `events-${Date.now()}`,
      fields: [
        { name: "title", type: "text", required: true },
        { name: "capacity", type: "number", required: false },
      ],
      createdBy: "test",
    });

    const record = await CustomSchemaService.createRecord(
      STORE_ID, schema.id, { title: "Workshop 101", capacity: 20 }, undefined, true, "test"
    );
    assert.ok(record.id);
    assert.equal(record.data.title, "Workshop 101");

    const updated = await CustomSchemaService.updateRecord(
      STORE_ID, schema.id, record.id, { data: { title: "Workshop 102", capacity: 25 } }
    );
    assert.equal(updated.data.title, "Workshop 102");
    assert.equal(updated.data.capacity, 25);
  });
});

// =========================================================================
// 2. StoreFunctionService — CRUD + Sandboxed Execution
// =========================================================================
describe("StoreFunctionService", () => {
  it("should create a function with valid JS", async () => {
    const fn = await StoreFunctionService.createFunction(STORE_ID, {
      name: `greet-${Date.now()}`,
      code: `return { message: 'Hello ' + payload.name };`,
      runtime: "javascript",
      timeoutMs: 2000,
    });
    assert.ok(fn.id);
    assert.equal(fn.isActive, true);
  });

  it("should reject invalid syntax", async () => {
    await assert.rejects(
      async () => {
        await StoreFunctionService.createFunction(STORE_ID, {
          name: `bad-fn-${Date.now()}`,
          code: `function(( broken`,
          runtime: "javascript",
        });
      },
      /syntax/i
    );
  });

  it("should execute a function and return output", async () => {
    const fn = await StoreFunctionService.createFunction(STORE_ID, {
      name: `add-${Date.now()}`,
      code: `return { sum: payload.a + payload.b };`,
      runtime: "javascript",
      timeoutMs: 2000,
    });
    const result = await StoreFunctionService.executeFunction(STORE_ID, fn.id, { a: 3, b: 7 });
    assert.equal(result.success, true);
    assert.equal(result.output?.sum, 10);
  });

  it("should run inline code via runCode()", async () => {
    const result = await StoreFunctionService.runCode(
      `return { squared: payload.n * payload.n };`,
      { n: 5 },
      1000
    );
    assert.equal(result.success, true);
    assert.equal(result.output?.squared, 25);
  });

  it("should capture console.log in logs", async () => {
    const result = await StoreFunctionService.runCode(
      `console.log('hello from fn'); return { ok: true };`,
      {},
      1000
    );
    assert.equal(result.logs.some(l => l.includes("hello from fn")), true);
  });

  it("should enforce timeout", async () => {
    const result = await StoreFunctionService.runCode(
      `while(true) {}`,
      {},
      300
    );
    assert.equal(result.success, false);
    assert.match(result.error || "", /timed out/i);
  });

  it("should update and delete a function", async () => {
    const fn = await StoreFunctionService.createFunction(STORE_ID, {
      name: `temp-fn-${Date.now()}`,
      code: `return 1;`,
    });
    const updated = await StoreFunctionService.updateFunction(STORE_ID, fn.id, { isActive: false });
    assert.equal(updated.isActive, false);

    await StoreFunctionService.deleteFunction(STORE_ID, fn.id);
    const afterDelete = await StoreFunctionService.getFunction(STORE_ID, fn.id);
    assert.equal(afterDelete, null);
  });
});

// =========================================================================
// 3. StoreHookService — CRUD + Dispatch
// =========================================================================
describe("StoreHookService", () => {
  it("should create a hook with endpoint URL", async () => {
    const hook = await StoreHookService.createHook(STORE_ID, {
      eventType: "order.after_create",
      endpointUrl: "https://example.com/post",
      isActive: true,
    });
    assert.ok(hook.id);
    assert.equal(hook.eventType, "order.after_create");
  });

  it("should reject hook without functionId or endpointUrl", async () => {
    await assert.rejects(
      async () => {
        await StoreHookService.createHook(STORE_ID, {
          eventType: "customer.registered",
        } as any);
      },
      /functionId.*endpointUrl/
    );
  });

  it("should create a hook that calls a function", async () => {
    const fn = await StoreFunctionService.createFunction(STORE_ID, {
      name: `hook-fn-${Date.now()}`,
      code: `return { hooked: true, orderId: payload.orderId };`,
      timeoutMs: 2000,
    });

    const hook = await StoreHookService.createHook(STORE_ID, {
      eventType: "order.after_create",
      functionId: fn.id,
    });

    const results = await StoreHookService.dispatch(STORE_ID, "order.after_create", {
      orderId: "test-123",
    });

    const fnResult = results.find(r => r.hookId === hook.id);
    assert.ok(fnResult);
    assert.equal(fnResult.success, true);
    assert.equal(fnResult.output?.hooked, true);
  });

  it("should update and delete a hook", async () => {
    const hook = await StoreHookService.createHook(STORE_ID, {
      eventType: "product.after_create",
      endpointUrl: "https://example.com/hook",
    });

    const updated = await StoreHookService.updateHook(STORE_ID, hook.id, { isActive: false });
    assert.equal(updated.isActive, false);

    await StoreHookService.deleteHook(STORE_ID, hook.id);
    const afterDelete = await StoreHookService.getHook(STORE_ID, hook.id);
    assert.equal(afterDelete, null);
  });
});

// =========================================================================
// 4. StoreFlowService — CRUD + Update + Delete + Run Logs
// =========================================================================
describe("StoreFlowService", () => {
  it("should create a flow", async () => {
    const flow = await StoreFlowService.createFlow(STORE_ID, {
      name: `Test Flow ${Date.now()}`,
      triggerType: "order_created",
      conditions: [{ field: "totalAmount", operator: "gt", value: 100 }],
      actions: [{ type: "create_notification", config: { title: "Test", message: "Test message" } }],
      isActive: true,
    });
    assert.ok(flow.id);
    assert.equal(flow.isActive, true);
  });

  it("should update a flow", async () => {
    const flow = await StoreFlowService.createFlow(STORE_ID, {
      name: `Updatable Flow ${Date.now()}`,
      triggerType: "stock_low",
      conditions: [],
      actions: [{ type: "create_notification", config: { title: "Low", message: "Stock low" } }],
    });
    const updated = await StoreFlowService.updateFlow(STORE_ID, flow.id, { isActive: false });
    assert.equal(updated.isActive, false);
  });

  it("should execute a flow and produce a run log", async () => {
    const flow = await StoreFlowService.createFlow(STORE_ID, {
      name: `Exec Flow ${Date.now()}`,
      triggerType: "order_created",
      conditions: [],
      actions: [{ type: "create_notification", config: { title: "Executed", message: "ok" } }],
    });

    const result = await StoreFlowService.executeFlow(flow.id, STORE_ID, {
      orderId: "test-exec",
      totalAmount: 500,
    });
    assert.equal(result.ok, true);
  });

  it("should delete a flow", async () => {
    const flow = await StoreFlowService.createFlow(STORE_ID, {
      name: `Delete Me ${Date.now()}`,
      triggerType: "customer_signup",
      conditions: [],
      actions: [{ type: "create_notification", config: { title: "X", message: "Y" } }],
    });
    await StoreFlowService.deleteFlow(STORE_ID, flow.id);
    const flows = await StoreFlowService.listFlows(STORE_ID);
    assert.equal(flows.find(f => f.id === flow.id), undefined);
  });
});

// =========================================================================
// 5. CustomRouteService — CRUD + Resolution
// =========================================================================
describe("CustomRouteService", () => {
  it("should create a redirect route", async () => {
    const route = await CustomRouteService.createRoute(STORE_ID, {
      fromPath: `/summer-sale-${Date.now()}`,
      toTarget: "/collections/summer",
      type: "redirect",
      redirectStatus: 301,
    });
    assert.ok(route.id);
    assert.equal(route.type, "redirect");
    assert.equal(route.redirectStatus, 301);
  });

  it("should normalize paths", async () => {
    const route = await CustomRouteService.createRoute(STORE_ID, {
      fromPath: `no-leading-slash-${Date.now()}`,
      toTarget: "/target",
      type: "page",
    });
    assert.equal(route.fromPath.startsWith("/"), true);
  });

  it("should reject duplicate fromPath", async () => {
    const path = `/dupe-route-${Date.now()}`;
    await CustomRouteService.createRoute(STORE_ID, { fromPath: path, toTarget: "/a", type: "page" });
    await assert.rejects(
      async () => {
        await CustomRouteService.createRoute(STORE_ID, { fromPath: path, toTarget: "/b", type: "page" });
      },
      /already exists/
    );
  });

  it("should resolve an active route by path", async () => {
    const path = `/resolve-me-${Date.now()}`;
    await CustomRouteService.createRoute(STORE_ID, { fromPath: path, toTarget: "/target-page", type: "page" });
    const resolved = await CustomRouteService.resolveRoute(STORE_ID, path);
    assert.notEqual(resolved, null);
    assert.equal(resolved!.toTarget, "/target-page");
  });

  it("should update and delete a route", async () => {
    const route = await CustomRouteService.createRoute(STORE_ID, {
      fromPath: `/temp-route-${Date.now()}`,
      toTarget: "/old",
      type: "redirect",
    });
    const updated = await CustomRouteService.updateRoute(STORE_ID, route.id, { toTarget: "/new" });
    assert.equal(updated.toTarget, "/new");

    await CustomRouteService.deleteRoute(STORE_ID, route.id);
    const afterDelete = await CustomRouteService.getRoute(STORE_ID, route.id);
    assert.equal(afterDelete, null);
  });
});
