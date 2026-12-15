/**
 * Step 10 — Flow 19: Hook Builder Test Suite
 *
 * Verifies:
 *   1. Hook CRUD & Multi-Tenant Store Scoping
 *   2. Filter Condition Evaluation (operators: eq, neq, gt, gte, lt, lte, contains, in, exists, nested dot notation)
 *   3. Retry Policy Engine (exponential backoff & maxRetries tracking)
 *   4. Active Flag bypass
 *   5. Flow 19 Example 1: order.paid -> send email (function target)
 *   6. Flow 19 Example 2: product.updated -> revalidate storefront (function target + filter)
 *   7. Flow 19 Example 3: shipment.exception -> notify seller (webhook target + fetch mock)
 *   8. Flow 19 Example 4: customer.created -> add tag (registry.emit pub/sub bridge)
 *   9. Flow 19 Example 5: form.submitted -> create CRM entry (flow target)
 *  10. Execution Audit Logs (hookRunLogs querying & payload capture)
 */

import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { StoreHookService } from '../services/storeHookService.js';
import { StoreFunctionService } from '../services/storeFunctionService.js';
import { StoreFlowService } from '../services/storeFlowService.js';
import { emit } from '../hooks/registry.js';
import { db } from '../db/database.js';
import type { HookFilterCondition } from '../db/schema.js';

describe('Flow 19: Hook Builder & Commerce Lifecycle Hooks', () => {
  const storeId = `store_hook_test_${Date.now()}`;
  const otherStoreId = `store_other_${Date.now()}`;

  beforeEach(() => {
    // Ensure clean in-memory state
    if (!db.storeHooks) db.storeHooks = [];
    if (!db.hookRunLogs) db.hookRunLogs = [];
    if (!db.storeFunctions) db.storeFunctions = [];
    if (!db.flowRunLogs) db.flowRunLogs = [];
    StoreHookService.clearLocalHooks();
    StoreFunctionService.clearLocalFunctions();
  });

  it('CRUD 1: Creates a modern hook with targetType, retryPolicy, and filterCondition', async () => {
    const hook = await StoreHookService.createHook(storeId, {
      name: 'Order Paid Emailer',
      eventType: 'order.paid',
      targetType: 'function',
      target: 'send-email-fn',
      filterCondition: {
        field: 'total',
        operator: 'gt',
        value: 50,
      },
      retryPolicy: {
        maxRetries: 3,
        backoffMs: 20,
      },
      isActive: true,
    });

    assert.ok(hook.id);
    assert.equal(hook.storeId, storeId);
    assert.equal(hook.name, 'Order Paid Emailer');
    assert.equal(hook.eventType, 'order.paid');
    assert.equal(hook.targetType, 'function');
    assert.equal(hook.target, 'send-email-fn');
    assert.equal(hook.functionId, 'send-email-fn');
    assert.equal(hook.retryPolicy?.maxRetries, 3);
    assert.equal(hook.isActive, true);
  });

  it('CRUD 2: Supports legacy parameters (functionId, endpointUrl) and enforces store isolation', async () => {
    // Legacy function hook in storeId
    const legacyFnHook = await StoreHookService.createHook(storeId, {
      eventType: 'product.after_create',
      functionId: 'legacy-sync-fn',
    });
    assert.equal(legacyFnHook.targetType, 'function');
    assert.equal(legacyFnHook.target, 'legacy-sync-fn');

    // Legacy webhook hook in otherStoreId
    const otherHook = await StoreHookService.createHook(otherStoreId, {
      eventType: 'order.after_create',
      endpointUrl: 'https://api.external.com/webhook',
    });
    assert.equal(otherHook.targetType, 'webhook');
    assert.equal(otherHook.target, 'https://api.external.com/webhook');

    // List hooks per store
    const storeHooks = await StoreHookService.listHooks(storeId);
    const otherHooks = await StoreHookService.listHooks(otherStoreId);

    assert.ok(storeHooks.some((h) => h.id === legacyFnHook.id));
    assert.ok(!storeHooks.some((h) => h.id === otherHook.id));
    assert.ok(otherHooks.some((h) => h.id === otherHook.id));
  });

  it('CRUD 3: Updates hook properties, toggles active flag, and deletes hook', async () => {
    const hook = await StoreHookService.createHook(storeId, {
      name: 'Temporary Hook',
      eventType: 'cart.abandoned',
      targetType: 'webhook',
      target: 'https://analytics.test.com/cart',
      isActive: true,
    });

    const updated = await StoreHookService.updateHook(storeId, hook.id, {
      name: 'Renamed Cart Hook',
      isActive: false,
      retryPolicy: { maxRetries: 5, backoffMs: 100 },
    });

    assert.equal(updated.name, 'Renamed Cart Hook');
    assert.equal(updated.isActive, false);
    assert.equal(updated.retryPolicy?.maxRetries, 5);

    // Delete
    await StoreHookService.deleteHook(storeId, hook.id);
    const deleted = await StoreHookService.getHook(storeId, hook.id);
    assert.equal(deleted, null);
  });

  it('Filter Conditions: Evaluates eq, neq, gt, gte, lt, lte, contains, in, exists, and nested dot notation', async () => {
    // Helper function in StoreHookService evaluates conditions directly
    const payload = {
      order: {
        id: 'ord_100',
        total: 250,
        currency: 'USD',
        tags: ['vip', 'express', 'fragile'],
        customer: {
          tier: 'platinum',
          verified: true,
        },
      },
      itemCount: 4,
    };

    // eq
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.currency', operator: 'eq', value: 'USD' },
        payload
      ),
      true
    );
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.currency', operator: 'eq', value: 'EUR' },
        payload
      ),
      false
    );

    // neq
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.customer.tier', operator: 'neq', value: 'bronze' },
        payload
      ),
      true
    );

    // gt / gte
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.total', operator: 'gt', value: 200 },
        payload
      ),
      true
    );
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.total', operator: 'gte', value: 250 },
        payload
      ),
      true
    );
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.total', operator: 'gt', value: 250 },
        payload
      ),
      false
    );

    // lt / lte
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'itemCount', operator: 'lt', value: 5 },
        payload
      ),
      true
    );
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'itemCount', operator: 'lte', value: 4 },
        payload
      ),
      true
    );

    // contains (string & array)
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.tags', operator: 'contains', value: 'express' },
        payload
      ),
      true
    );
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.tags', operator: 'contains', value: 'wholesale' },
        payload
      ),
      false
    );
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.customer.tier', operator: 'contains', value: 'latin' },
        payload
      ),
      true
    );

    // in
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.currency', operator: 'in', value: ['USD', 'EUR', 'GBP'] },
        payload
      ),
      true
    );
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.currency', operator: 'in', value: ['CAD', 'JPY'] },
        payload
      ),
      false
    );

    // exists
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.customer.verified', operator: 'exists', value: true },
        payload
      ),
      true
    );
    assert.equal(
      StoreHookService.evaluateFilter(
        { field: 'order.customer.nonExistentKey', operator: 'exists', value: true },
        payload
      ),
      false
    );

    // Array of conditions (AND logic)
    const andConditions: HookFilterCondition[] = [
      { field: 'order.total', operator: 'gt', value: 100 },
      { field: 'order.customer.tier', operator: 'eq', value: 'platinum' },
      { field: 'order.tags', operator: 'contains', value: 'vip' },
    ];
    assert.equal(StoreHookService.evaluateFilter(andConditions, payload), true);

    const failingAnd: HookFilterCondition[] = [
      { field: 'order.total', operator: 'gt', value: 100 },
      { field: 'order.currency', operator: 'eq', value: 'EUR' }, // fails
    ];
    assert.equal(StoreHookService.evaluateFilter(failingAnd, payload), false);
  });

  it('Example 1: order.paid -> send email (function target)', async () => {
    const ex1StoreId = `store_ex1_${Date.now()}`;

    // 1. Create emailer function
    const fn = await StoreFunctionService.createFunction(ex1StoreId, {
      name: 'Send Order Paid Email',
      slug: 'send-order-paid-email',
      functionType: 'hook_action',
      code: `
        const { orderId, amount, customerEmail } = payload;
        return {
          emailSent: true,
          to: customerEmail,
          subject: 'Payment confirmed for order ' + orderId,
          amount,
        };
      `,
    });
    // Deploy function
    await StoreFunctionService.deployFunction(ex1StoreId, fn.id, 'admin-tester');

    // 2. Create hook
    const hook = await StoreHookService.createHook(ex1StoreId, {
      name: 'Order Paid to Email',
      eventType: 'order.paid',
      targetType: 'function',
      target: fn.slug, // Can reference by slug
      isActive: true,
    });

    // 3. Dispatch hook
    const results = await StoreHookService.dispatch(ex1StoreId, 'order.paid', {
      orderId: 'ord_9901',
      amount: 149.99,
      customerEmail: 'customer@test.com',
    });

    assert.equal(results.length, 1);
    assert.equal(results[0].success, true);
    assert.equal(results[0].output?.emailSent, true);
    assert.equal(results[0].output?.to, 'customer@test.com');
    assert.equal(results[0].output?.subject, 'Payment confirmed for order ord_9901');

    // Check execution log
    const logs = await StoreHookService.listLogs(ex1StoreId, hook.id);
    assert.ok(logs.length >= 1);
    assert.equal(logs[0].status, 'success');
    assert.equal(logs[0].output?.amount, 149.99);
  });

  it('Example 2: product.updated -> revalidate storefront (function target + filter)', async () => {
    // 1. Create revalidation function
    const revalFn = await StoreFunctionService.createFunction(storeId, {
      name: 'Revalidate Storefront Cache',
      slug: 'revalidate-storefront',
      functionType: 'hook_action',
      code: `
        const { productId, handle } = payload;
        return { revalidated: true, path: '/products/' + handle, timestamp: Date.now() };
      `,
    });
    await StoreFunctionService.deployFunction(storeId, revalFn.id, 'admin-tester');

    // 2. Create hook that only triggers when product is published
    const hook = await StoreHookService.createHook(storeId, {
      name: 'Product Updated Cache Revalidation',
      eventType: 'product.updated',
      targetType: 'function',
      target: revalFn.id,
      filterCondition: {
        field: 'status',
        operator: 'eq',
        value: 'published',
      },
      isActive: true,
    });

    // 3. Dispatch with draft status -> should be skipped by filter
    const draftResults = await StoreHookService.dispatch(storeId, 'product.updated', {
      productId: 'prod_1',
      handle: 'summer-tshirt',
      status: 'draft',
    });
    assert.equal(draftResults[0].skipped, true);
    assert.equal(draftResults[0].skipReason, 'Filter condition not met');

    // 4. Dispatch with published status -> should execute
    const publishedResults = await StoreHookService.dispatch(storeId, 'product.updated', {
      productId: 'prod_1',
      handle: 'summer-tshirt',
      status: 'published',
    });
    assert.equal(publishedResults[0].success, true);
    assert.equal(publishedResults[0].output?.revalidated, true);
    assert.equal(publishedResults[0].output?.path, '/products/summer-tshirt');
  });

  it('Example 3: shipment.exception -> notify seller (webhook target)', async () => {
    // Mock global fetch
    const fetchCalls: Array<{ url: string; body: any }> = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url: any, opts: any) => {
      fetchCalls.push({ url: String(url), body: JSON.parse(opts.body) });
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'received' }),
      } as any;
    };

    try {
      const webhookUrl = 'https://seller-ops.partner.io/alerts/exception';
      const hook = await StoreHookService.createHook(storeId, {
        name: 'Shipment Exception Webhook',
        eventType: 'shipment.exception',
        targetType: 'webhook',
        target: webhookUrl,
        isActive: true,
      });

      const results = await StoreHookService.dispatch(storeId, 'shipment.exception', {
        trackingNumber: 'TRK-882199',
        carrier: 'FedEx',
        reason: 'Severe weather delay',
        severity: 'high',
      });

      assert.equal(results[0].success, true);
      assert.equal(results[0].targetType, 'webhook');
      assert.equal(fetchCalls.length, 1);
      assert.equal(fetchCalls[0].url, webhookUrl);
      assert.equal(fetchCalls[0].body.event, 'shipment.exception');
      assert.equal(fetchCalls[0].body.payload.carrier, 'FedEx');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('Example 4: customer.created -> add tag (registry.emit pub/sub bridge)', async () => {
    // Create tagger function
    const tagFn = await StoreFunctionService.createFunction(storeId, {
      name: 'Tag New Customer',
      slug: 'tag-new-customer',
      functionType: 'hook_action',
      code: `
        const { customerId, email } = payload;
        return { tagged: true, tag: 'New-Customer', customerId, email };
      `,
    });
    await StoreFunctionService.deployFunction(storeId, tagFn.id, 'admin-tester');

    // Create hook
    await StoreHookService.createHook(storeId, {
      name: 'Customer Created Tagging',
      eventType: 'customer.created',
      targetType: 'function',
      target: tagFn.id,
      isActive: true,
    });

    // Emit event through global pub/sub bridge
    await emit('customer.created', {
      storeId,
      customerId: 'cust_7781',
      email: 'alex@example.com',
    });

    // Verify hook executed and created execution log
    const logs = await StoreHookService.listLogs(storeId);
    const tagLog = logs.find((l) => l.payload?.customerId === 'cust_7781');
    assert.ok(tagLog, 'Expected execution log for customer.created hook');
    assert.equal(tagLog.status, 'success');
    assert.equal(tagLog.output?.tagged, true);
    assert.equal(tagLog.output?.tag, 'New-Customer');
  });

  it('Example 5: form.submitted -> create CRM entry (flow target)', async () => {
    // Create automation flow for form submission
    const crmFlow = await StoreFlowService.createFlow(storeId, {
      name: 'Lead Capture Flow',
      triggerType: 'abandoned_cart' as any,
      triggerConfig: {},
      actions: [
        {
          type: 'send_email' as any,
          config: { message: 'New form lead received' },
        },
      ],
      isActive: true,
    });

    // Create hook targeting flow
    const hook = await StoreHookService.createHook(storeId, {
      name: 'Form Submitted to CRM Flow',
      eventType: 'form.submitted',
      targetType: 'flow',
      target: crmFlow.id,
      isActive: true,
    });

    // Dispatch form.submitted
    const results = await StoreHookService.dispatch(storeId, 'form.submitted', {
      formId: 'contact-us-modal',
      senderName: 'Jane Smith',
      company: 'Acme Corp',
      message: 'Interested in enterprise plan',
    });

    assert.equal(results[0].success, true);
    assert.equal(results[0].targetType, 'flow');

    // Verify flow execution log
    const flowLogs = await StoreFlowService.getRunLogs(storeId, crmFlow.id);
    assert.ok(flowLogs.length >= 1);
  });

  it('Retry Policy: Retries up to maxRetries on failure with backoff', async () => {
    let callCount = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      callCount++;
      if (callCount < 3) {
        throw new Error('Connection reset by peer');
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      } as any;
    };

    try {
      const hook = await StoreHookService.createHook(storeId, {
        name: 'Retry Test Hook',
        eventType: 'payment.failed',
        targetType: 'webhook',
        target: 'https://recovery.test.io/alert',
        retryPolicy: {
          maxRetries: 3,
          backoffMs: 10,
        },
        isActive: true,
      });

      const results = await StoreHookService.dispatch(storeId, 'payment.failed', {
        invoiceId: 'inv_101',
      });

      assert.equal(results[0].success, true);
      assert.equal(results[0].attempts, 3);
      assert.equal(callCount, 3);

      const logs = await StoreHookService.listLogs(storeId, hook.id);
      assert.equal(logs[0].attempts, 3);
      assert.equal(logs[0].status, 'success');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('Active Flag: Inactive hook is not dispatched', async () => {
    let called = false;
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      called = true;
      return { ok: true, status: 200 } as any;
    };

    try {
      await StoreHookService.createHook(storeId, {
        name: 'Disabled Webhook',
        eventType: 'order.cancelled',
        targetType: 'webhook',
        target: 'https://disabled.test.io',
        isActive: false, // inactive
      });

      const results = await StoreHookService.dispatch(storeId, 'order.cancelled', {
        orderId: 'ord_cancelled',
      });

      assert.equal(results.length, 0);
      assert.equal(called, false);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
