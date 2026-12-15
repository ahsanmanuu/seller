/**
 * Step 10 — Flow 20: Flow / Automation Builder Test Suite
 *
 * Verifies:
 *   1. Flow CRUD & Visual Node Graph Schema (nodes, edges, versioning)
 *   2. All 5 Trigger Types:
 *        - event (commerce events)
 *        - schedule (scheduled timer / cron)
 *        - webhook (inbound webhook trigger)
 *        - form_submission (form submit trigger)
 *        - manual (on demand execution)
 *   3. All 14 Node Types:
 *        1. trigger
 *        2. if_condition
 *        3. switch
 *        4. delay
 *        5. loop
 *        6. database_action
 *        7. send_email
 *        8. send_sms
 *        9. call_webhook
 *       10. call_function
 *       11. generate_ai
 *       12. update_inventory
 *       13. create_shipment
 *       14. create_refund
 *   4. Execution Telemetry:
 *        - create flow_runs
 *        - create flow_run_steps
 *   5. Retry Engine:
 *        - retry failed steps (status 'retried' -> resumed execution -> 'completed')
 *   6. History & Multi-Tenant Store Scoping:
 *        - show run history (listRuns, getRun with full steps array)
 *        - cross-store isolation
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { StoreFlowService } from '../services/storeFlowService.js';
import { StoreFunctionService } from '../services/storeFunctionService.js';
import { CustomSchemaService } from '../services/customSchemaService.js';
import { db } from '../db/database.js';
import type { FlowNode, FlowEdge } from '../db/schema.js';

describe('Flow 20: Flow / Automation Builder', () => {
  const storeId = `store_flow20_${Date.now()}`;
  const otherStoreId = `store_other_${Date.now()}`;

  beforeEach(() => {
    if (!db.flows) db.flows = [];
    if (!db.flowRuns) db.flowRuns = [];
    if (!db.flowRunSteps) db.flowRunSteps = [];
    if (!db.products) db.products = [];
    if (!db.shipments) db.shipments = [];
    if (!db.refunds) db.refunds = [];
    if (!db.transactions) db.transactions = [];
    StoreFlowService.clearLocalFlows();
    StoreFunctionService.clearLocalFunctions();
  });

  it('CRUD & Visual Schema: Creates visual flow with nodes, edges, and increments version on update', async () => {
    const nodes: FlowNode[] = [
      {
        id: 'node_1',
        type: 'trigger',
        name: 'Manual Order Trigger',
        config: { triggerType: 'manual' },
        next: 'node_2',
      },
      {
        id: 'node_2',
        type: 'send_email',
        name: 'Email Staff',
        config: { to: 'staff@example.com', subject: 'New Order', body: 'Order arrived' },
      },
    ];

    const edges: FlowEdge[] = [
      { id: 'edge_1', source: 'node_1', target: 'node_2' },
    ];

    const flow = await StoreFlowService.createFlow(storeId, {
      name: 'Order Notification Flow',
      description: 'Notifies staff when orders are placed',
      triggerType: 'manual',
      nodes,
      edges,
    });

    assert.ok(flow.id);
    assert.equal(flow.storeId, storeId);
    assert.equal(flow.version, 1);
    assert.equal(flow.nodes?.length, 2);
    assert.equal(flow.edges?.length, 1);

    // Update nodes -> version increments to 2
    const updated = await StoreFlowService.updateFlow(storeId, flow.id, {
      name: 'Updated Order Notification Flow',
      nodes: [
        ...nodes,
        {
          id: 'node_3',
          type: 'send_sms',
          name: 'SMS Seller',
          config: { phone: '+1234567890', message: 'Urgent order' },
        },
      ],
    });

    assert.equal(updated.name, 'Updated Order Notification Flow');
    assert.equal(updated.version, 2);
    assert.equal(updated.nodes?.length, 3);

    // Store isolation check
    const otherStoreFlows = await StoreFlowService.listFlows(otherStoreId);
    assert.equal(otherStoreFlows.length, 0);

    // Delete flow
    await StoreFlowService.deleteFlow(storeId, flow.id);
    const deleted = await StoreFlowService.getFlow(storeId, flow.id);
    assert.equal(deleted, null);
  });

  it('Trigger Types: Supports all 5 trigger types (event, schedule, webhook, form_submission, manual)', async () => {
    const triggers = ['event', 'schedule', 'webhook', 'form_submission', 'manual'] as const;

    for (const t of triggers) {
      const flow = await StoreFlowService.createFlow(storeId, {
        name: `Flow for ${t}`,
        triggerType: t,
        nodes: [
          { id: 'trig', type: 'trigger', name: 'Start', config: {}, next: 'finish' },
          { id: 'finish', type: 'send_email', name: 'Alert', config: { to: 'admin@test.com' } },
        ],
      });

      assert.equal(flow.triggerType, t);

      // Execute flow specifying the trigger
      const result = await StoreFlowService.executeFlow(flow.id, storeId, { sample: true }, t);
      assert.equal(result.ok, true);
      assert.ok(result.run);
      assert.equal(result.run.triggerType, t);
      assert.equal(result.run.status, 'completed');
    }
  });

  it('Node Types 1-5: trigger, if_condition, switch, delay, and loop execution', async () => {
    const nodes: FlowNode[] = [
      { id: 'n1', type: 'trigger', name: 'Start', config: {}, next: 'n2' },
      {
        id: 'n2',
        type: 'if_condition',
        name: 'Is VIP Customer?',
        config: { field: 'customer.tier', operator: 'eq', value: 'VIP' },
        branches: {
          true: 'n3',
          false: 'n_std',
        },
      },
      {
        id: 'n3',
        type: 'switch',
        name: 'Route by Region',
        config: { field: 'shipping.region' },
        branches: {
          APAC: 'n4_delay',
          EMEA: 'n4_delay',
          default: 'n4_delay',
        },
      },
      {
        id: 'n4_delay',
        type: 'delay',
        name: 'Brief Pause',
        config: { durationMs: 20 },
        next: 'n5_loop',
      },
      {
        id: 'n5_loop',
        type: 'loop',
        name: 'Iterate Order Items',
        config: { itemsPath: 'order.items', outputKey: 'processedItems' },
      },
      {
        id: 'n_std',
        type: 'delay',
        name: 'Standard Customer Delay',
        config: { durationMs: 10 },
      },
    ];

    const flow = await StoreFlowService.createFlow(storeId, {
      name: 'Logic Flow (Condition, Switch, Delay, Loop)',
      triggerType: 'manual',
      nodes,
    });

    // Execute with VIP customer & APAC region
    const result = await StoreFlowService.executeFlow(flow.id, storeId, {
      customer: { tier: 'VIP' },
      shipping: { region: 'APAC' },
      order: {
        items: [
          { sku: 'ITEM-1', qty: 2 },
          { sku: 'ITEM-2', qty: 5 },
          { sku: 'ITEM-3', qty: 1 },
        ],
      },
    });

    assert.equal(result.ok, true);
    const run = result.run!;
    assert.equal(run.status, 'completed');

    // Fetch step history for this run
    const steps = await StoreFlowService.listRunSteps(storeId, run.id);
    assert.equal(steps.length, 5); // n1 (trigger) -> n2 (if) -> n3 (switch) -> n4 (delay) -> n5 (loop)

    // Verify condition step
    const condStep = steps.find((s) => s.nodeId === 'n2');
    assert.equal(condStep?.output?.conditionMet, true);

    // Verify switch step
    const switchStep = steps.find((s) => s.nodeId === 'n3');
    assert.equal(switchStep?.output?.matchedValue, 'APAC');

    // Verify delay step
    const delayStep = steps.find((s) => s.nodeId === 'n4_delay');
    assert.equal(delayStep?.status, 'completed');

    // Verify loop step
    const loopStep = steps.find((s) => s.nodeId === 'n5_loop');
    assert.equal(loopStep?.output?.processedCount, 3);
    assert.equal(run.context.processedItems?.length, 3);
  });

  it('Node Types 6-10: database_action, send_email, send_sms, call_webhook, call_function', async () => {
    // 1. Prepare Custom Schema for database_action
    const schema = await CustomSchemaService.createSchema(storeId, {
      name: 'Support Tickets',
      slug: 'support-tickets',
      fields: [
        { name: 'ticketTitle', type: 'text', required: true },
        { name: 'priority', type: 'text', required: false },
      ],
    });

    // 2. Prepare sandboxed function for call_function
    const fn = await StoreFunctionService.createFunction(storeId, {
      name: 'Ticket Priority Assigner',
      slug: 'assign-priority',
      functionType: 'background_action',
      code: `
        return {
          assignedAgent: 'Agent Smith',
          assignedPriority: 'URGENT',
          timestamp: Date.now()
        };
      `,
    });
    await StoreFunctionService.deployFunction(storeId, fn.id, { approvedBy: 'admin' });

    // 3. Mock global fetch for call_webhook
    let webhookPayloadReceived: any = null;
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url: any, opts: any) => {
      webhookPayloadReceived = JSON.parse(opts.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({ webhookAck: true, url: String(url) }),
      } as any;
    };

    try {
      const nodes: FlowNode[] = [
        { id: 't1', type: 'trigger', name: 'Start', config: {}, next: 'n_db' },
        {
          id: 'n_db',
          type: 'database_action',
          name: 'Create Ticket in DB',
          config: {
            action: 'create_record',
            schemaId: schema.id,
            data: { ticketTitle: 'Cannot login to storefront', priority: 'high' },
            outputKey: 'newTicket',
          },
          next: 'n_fn',
        },
        {
          id: 'n_fn',
          type: 'call_function',
          name: 'Execute Priority Assigner',
          config: {
            functionId: fn.id,
            outputKey: 'assignmentResult',
          },
          next: 'n_hook',
        },
        {
          id: 'n_hook',
          type: 'call_webhook',
          name: 'Notify External Ops CRM',
          config: {
            url: 'https://ops-crm.internal.net/tickets',
            outputKey: 'crmResponse',
          },
          next: 'n_email',
        },
        {
          id: 'n_email',
          type: 'send_email',
          name: 'Email Confirmation',
          config: {
            to: 'customer@buyer.com',
            subject: 'Ticket Created #{{newTicket.id}}',
            body: 'Your ticket has been assigned to {{assignmentResult.assignedAgent}}',
          },
          next: 'n_sms',
        },
        {
          id: 'n_sms',
          type: 'send_sms',
          name: 'SMS Notification',
          config: {
            phone: '+919876543210',
            message: 'Ticket received. Priority: {{assignmentResult.assignedPriority}}',
          },
        },
      ];

      const flow = await StoreFlowService.createFlow(storeId, {
        name: 'Omnichannel Ticket Handling Flow',
        triggerType: 'manual',
        nodes,
      });

      const result = await StoreFlowService.executeFlow(flow.id, storeId, {
        customerEmail: 'customer@buyer.com',
      });

      assert.equal(result.ok, true);
      const run = result.run!;
      assert.equal(run.status, 'completed');

      // Verify DB action created record
      assert.ok(run.context.newTicket?.id);
      assert.equal(run.context.newTicket.data.ticketTitle, 'Cannot login to storefront');

      // Verify function execution returned output
      assert.equal(run.context.assignmentResult?.assignedAgent, 'Agent Smith');
      assert.equal(run.context.assignmentResult?.assignedPriority, 'URGENT');

      // Verify webhook called
      assert.ok(webhookPayloadReceived);

      // Verify email template interpolation
      const steps = await StoreFlowService.listRunSteps(storeId, run.id);
      const emailStep = steps.find((s) => s.nodeId === 'n_email');
      assert.ok(emailStep?.output?.body.includes('assigned to Agent Smith'));

      // Verify SMS step output
      const smsStep = steps.find((s) => s.nodeId === 'n_sms');
      assert.equal(smsStep?.output?.phone, '+919876543210');
      assert.ok(smsStep?.output?.message.includes('Priority: URGENT'));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('Node Types 11-14: generate_ai, update_inventory, create_shipment, create_refund', async () => {
    // Seed product in database for update_inventory
    const product = {
      id: `prod_flow_${Date.now()}`,
      storeId,
      name: 'Organic Silk Scarf',
      stockQuantity: 25,
      price: 1500,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.products.push(product as any);

    const nodes: FlowNode[] = [
      { id: 't1', type: 'trigger', name: 'Start', config: {}, next: 'n_ai' },
      {
        id: 'n_ai',
        type: 'generate_ai',
        name: 'Generate Return Apology',
        config: {
          prompt: 'Write polite message for {{customer.name}} regarding return',
          mockResponse: 'Dear valued customer, your refund is approved.',
          outputKey: 'apologyLetter',
        },
        next: 'n_inv',
      },
      {
        id: 'n_inv',
        type: 'update_inventory',
        name: 'Restock Returned SKU',
        config: {
          productId: product.id,
          quantityDelta: 1, // Return 1 back into stock
          outputKey: 'stockResult',
        },
        next: 'n_ship',
      },
      {
        id: 'n_ship',
        type: 'create_shipment',
        name: 'Return Label Shipment',
        config: {
          carrier: 'BlueDart Return Express',
          trackingNumber: 'BD-RETURN-9911',
          outputKey: 'returnShipment',
        },
        next: 'n_ref',
      },
      {
        id: 'n_ref',
        type: 'create_refund',
        name: 'Issue Refund',
        config: {
          amount: 1500,
          reason: 'Defective item replaced',
          outputKey: 'refundResult',
        },
      },
    ];

    const flow = await StoreFlowService.createFlow(storeId, {
      name: 'Return & Refund Automation Flow',
      triggerType: 'event',
      nodes,
    });

    const result = await StoreFlowService.executeFlow(flow.id, storeId, {
      orderId: 'ord_return_77',
      customer: { name: 'Priya Sharma' },
    });

    assert.equal(result.ok, true);
    const run = result.run!;
    assert.equal(run.status, 'completed');

    // 1. AI Generation output verified
    assert.equal(run.context.apologyLetter, 'Dear valued customer, your refund is approved.');

    // 2. Inventory updated from 25 to 26
    const updatedProd = db.products.find((p) => p.id === product.id);
    assert.equal(updatedProd?.stockQuantity, 26);

    // 3. Shipment created with tracking number
    assert.equal(run.context.returnShipment?.carrier, 'BlueDart Return Express');
    assert.equal(run.context.returnShipment?.trackingNumber, 'BD-RETURN-9911');

    // 4. Refund record and transaction created
    assert.equal(run.context.refundResult?.amount, 1500);
    assert.equal(run.context.refundResult?.status, 'succeeded');
    const txn = db.transactions.find((t) => t.type === 'refund' && t.orderId === 'ord_return_77');
    assert.ok(txn);
    assert.equal(txn.amount, -1500);
  });

  it('Execution Telemetry: Generates flow_runs and flow_run_steps with timing and context', async () => {
    const flow = await StoreFlowService.createFlow(storeId, {
      name: 'Telemetry Verification Flow',
      triggerType: 'manual',
      nodes: [
        { id: 'step_1', type: 'trigger', name: 'Start', config: {}, next: 'step_2' },
        { id: 'step_2', type: 'delay', name: 'Small Delay', config: { durationMs: 15 }, next: 'step_3' },
        { id: 'step_3', type: 'send_sms', name: 'Send Alert', config: { phone: '123', message: 'Hello' } },
      ],
    });

    const exec = await StoreFlowService.executeFlow(flow.id, storeId, { initVal: 42 });
    assert.equal(exec.ok, true);
    const runId = exec.run!.id;

    // Verify run record
    const run = await StoreFlowService.getRun(storeId, runId);
    assert.ok(run);
    assert.equal(run.storeId, storeId);
    assert.equal(run.status, 'completed');
    assert.equal(run.triggerPayload.initVal, 42);
    assert.ok(run.durationMs >= 15);

    // Verify steps records
    assert.ok(run.steps);
    assert.equal(run.steps.length, 3);
    assert.equal(run.steps[0].nodeId, 'step_1');
    assert.equal(run.steps[0].status, 'completed');
    assert.equal(run.steps[1].nodeId, 'step_2');
    assert.equal(run.steps[1].status, 'completed');
    assert.equal(run.steps[2].nodeId, 'step_3');
    assert.equal(run.steps[2].status, 'completed');
  });

  it('Retry Failed Steps: Retries from failed step node and recovers to completed status', async () => {
    let callAttempt = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      callAttempt++;
      if (callAttempt === 1) {
        // Fail on initial attempt
        return { ok: false, status: 503 } as any;
      }
      // Succeed on retry attempt
      return { ok: true, status: 200, json: async () => ({ synced: true }) } as any;
    };

    try {
      const flow = await StoreFlowService.createFlow(storeId, {
        name: 'Retryable Webhook Flow',
        triggerType: 'manual',
        nodes: [
          { id: 'init', type: 'trigger', name: 'Start', config: {}, next: 'webhook_step' },
          {
            id: 'webhook_step',
            type: 'call_webhook',
            name: 'External Sync',
            config: { url: 'https://flaky-partner.com/api' },
            next: 'final_step',
          },
          {
            id: 'final_step',
            type: 'send_email',
            name: 'Final Email',
            config: { to: 'ops@test.com', subject: 'Sync Completed' },
          },
        ],
      });

      // 1. First execution should fail at webhook_step
      const firstRun = await StoreFlowService.executeFlow(flow.id, storeId, { orderId: 'ord_retry_01' });
      assert.equal(firstRun.ok, false);
      assert.equal(firstRun.run!.status, 'failed');
      assert.equal(firstRun.run!.failedStepId, 'webhook_step');

      // Verify failed step status
      let steps = await StoreFlowService.listRunSteps(storeId, firstRun.run!.id);
      const failedStep = steps.find((s) => s.nodeId === 'webhook_step');
      assert.equal(failedStep?.status, 'failed');

      // 2. Retry the run from the failed step
      const retryResult = await StoreFlowService.retryRun(storeId, firstRun.run!.id);
      assert.equal(retryResult.ok, true);
      assert.equal(retryResult.run.status, 'completed');

      // Verify retry history: previous failed step marked retried, subsequent steps completed
      steps = await StoreFlowService.listRunSteps(storeId, firstRun.run!.id);
      const retriedStep = steps.find((s) => s.status === 'retried');
      assert.ok(retriedStep, 'Expected step to be marked retried');
      assert.equal(retriedStep.attempts, 2);

      const finalEmailStep = steps.find((s) => s.nodeId === 'final_step');
      assert.equal(finalEmailStep?.status, 'completed');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('Run History: Lists execution history with pagination and step details', async () => {
    const flow = await StoreFlowService.createFlow(storeId, {
      name: 'History Test Flow',
      triggerType: 'manual',
      nodes: [
        { id: 't', type: 'trigger', name: 'T', config: {}, next: 'd' },
        { id: 'd', type: 'delay', name: 'D', config: { durationMs: 5 } },
      ],
    });

    // Run 3 times
    await StoreFlowService.executeFlow(flow.id, storeId, { runIndex: 1 });
    await StoreFlowService.executeFlow(flow.id, storeId, { runIndex: 2 });
    await StoreFlowService.executeFlow(flow.id, storeId, { runIndex: 3 });

    const runs = await StoreFlowService.listRuns(storeId, flow.id, 10);
    assert.equal(runs.length, 3);
    assert.equal(runs[0].triggerPayload.runIndex, 3); // Most recent first
    assert.equal(runs[1].triggerPayload.runIndex, 2);
    assert.equal(runs[2].triggerPayload.runIndex, 1);

    // Get details for one run
    const detail = await StoreFlowService.getRun(storeId, runs[0].id);
    assert.ok(detail);
    assert.equal(detail.steps?.length, 2);
    assert.equal(detail.steps[0].nodeId, 't');
    assert.equal(detail.steps[1].nodeId, 'd');
  });
});

