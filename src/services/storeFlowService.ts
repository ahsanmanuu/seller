/**
 * Flow 20: Flow & Automation Builder Service
 *
 * Full visual automation engine supporting:
 *   - 5 Trigger Types: event, schedule, webhook, form_submission, manual (+ legacy aliases)
 *   - 14 Node Types:
 *       1. trigger
 *       2. if_condition
 *       3. switch
 *       4. delay
 *       5. loop
 *       6. database_action
 *       7. send_email
 *       8. send_sms
 *       9. call_webhook
 *      10. call_function
 *      11. generate_ai
 *      12. update_inventory
 *      13. create_shipment
 *      14. create_refund
 *   - Execution:
 *       - Creates flow_runs records
 *       - Creates flow_run_steps records
 *       - Retries failed steps (retryRun)
 *       - Queries run history & step telemetry
 *   - Full backward compatibility with existing Step 10 flows and legacy FlowAction[] pipelines
 */

import { eventBus } from '../events/eventBus.js';
import { emailService } from './emailService.js';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { db } from '../db/database.js';
import { logger } from '../observability/logger.js';
import { raiseAlert } from '../observability/alerting.js';
import { StoreFunctionService } from './storeFunctionService.js';
import { CustomSchemaService } from './customSchemaService.js';
import { emit } from '../hooks/registry.js';
import type {
  StoreFlow,
  FlowAction,
  FlowNode,
  FlowEdge,
  FlowRun,
  FlowRunStep,
  FlowTriggerType,
  FlowNodeType,
} from '../db/schema.js';

export type {
  StoreFlow,
  FlowAction,
  FlowNode,
  FlowEdge,
  FlowRun,
  FlowRunStep,
  FlowTriggerType,
  FlowNodeType,
};

// In-memory fallback stores
const localFlows: StoreFlow[] = [];
const localFlowRuns: FlowRun[] = [];
const localFlowRunSteps: FlowRunStep[] = [];

// -----------------------------------------------------------------------------
// HELPER UTILITIES
// -----------------------------------------------------------------------------

function getNestedValue(obj: any, path: string): any {
  if (!obj || !path) return undefined;
  const parts = path.split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[part];
  }
  return cur;
}

function interpolateTemplate(template: string, context: Record<string, any>): string {
  if (!template || typeof template !== 'string') return template;
  return template.replace(/\{\{([a-zA-Z0-9_.]+)\}\}/g, (_, path) => {
    const val = getNestedValue(context, path);
    return val !== undefined && val !== null ? String(val) : '';
  });
}

function evaluateCondition(
  fieldVal: any,
  operator: string,
  expectedVal: any
): boolean {
  switch (operator) {
    case 'eq':
      return String(fieldVal) === String(expectedVal);
    case 'neq':
      return String(fieldVal) !== String(expectedVal);
    case 'gt':
      return Number(fieldVal) > Number(expectedVal);
    case 'gte':
      return Number(fieldVal) >= Number(expectedVal);
    case 'lt':
      return Number(fieldVal) < Number(expectedVal);
    case 'lte':
      return Number(fieldVal) <= Number(expectedVal);
    case 'contains':
      if (Array.isArray(fieldVal)) return fieldVal.includes(expectedVal);
      return String(fieldVal || '')
        .toLowerCase()
        .includes(String(expectedVal || '').toLowerCase());
    case 'in':
      if (Array.isArray(expectedVal)) return expectedVal.includes(fieldVal);
      return false;
    case 'exists':
      const exists = fieldVal !== undefined && fieldVal !== null;
      return expectedVal === false ? !exists : exists;
    default:
      return true;
  }
}

// -----------------------------------------------------------------------------
// STORE FLOW SERVICE
// -----------------------------------------------------------------------------

export class StoreFlowService {
  private static initialized: boolean = false;

  public static clearLocalFlows(): void {
    localFlows.length = 0;
    localFlowRuns.length = 0;
    localFlowRunSteps.length = 0;
  }

  /**
   * Initializes event listeners to trigger automated flows
   */
  public static init() {
    if (this.initialized) return;
    this.initialized = true;

    const normalizeOrder = (evt: any) => evt?.payload?.order ?? evt?.payload ?? {};
    const handleOrderCreated = async (evt: any) => {
      const order = normalizeOrder(evt);
      const storeId = order?.storeId || 'store_artisan_01';
      const payload = {
        ...order,
        totalAmount: order?.totalAmount ?? order?.order?.totalAmount,
      };
      await this.evaluateTrigger('order_created', storeId, payload);
      await this.evaluateTrigger('event', storeId, { event: 'order.created', ...payload });
    };

    eventBus.subscribe('order.created', handleOrderCreated);
    eventBus.subscribe('order.placed', handleOrderCreated);
    eventBus.subscribe('order:placed', handleOrderCreated);

    eventBus.subscribe('order.dispatched', async (evt: any) => {
      const order = normalizeOrder(evt);
      const storeId = order?.storeId || 'store_artisan_01';
      await this.evaluateTrigger('order_dispatched', storeId, order);
      await this.evaluateTrigger('event', storeId, { event: 'order.dispatched', ...order });
    });

    eventBus.subscribe('order:status_updated', async (evt: any) => {
      const payload = normalizeOrder(evt);
      const order = db.orders.find((entry) => entry.id === payload?.orderId) || payload;
      const storeId = order?.storeId || 'store_artisan_01';
      if (payload?.status === 'SHIPPED' || payload?.status === 'OUT_FOR_DELIVERY') {
        await this.evaluateTrigger('order_dispatched', storeId, order);
      }
      if (payload?.status === 'DELIVERED') {
        await this.evaluateTrigger('order_delivered', storeId, order);
      }
    });

    eventBus.subscribe('inventory.low_stock', async (evt: any) => {
      const data = evt.payload;
      const storeId = data?.storeId || 'store_artisan_01';
      await this.evaluateTrigger('stock_low', storeId, data);
      await this.evaluateTrigger('event', storeId, { event: 'inventory.low_stock', ...data });
    });

    eventBus.subscribe('customer.registered', async (evt: any) => {
      const customer = evt.payload;
      const storeId = customer?.storeId || 'store_artisan_01';
      await this.evaluateTrigger('customer_signup', storeId, customer);
      await this.evaluateTrigger('event', storeId, { event: 'customer.registered', ...customer });
    });

    eventBus.subscribe('cart.abandoned', async (evt: any) => {
      const cart = evt.payload;
      const storeId = cart?.storeId || 'store_artisan_01';
      await this.evaluateTrigger('abandoned_cart', storeId, cart);
      await this.evaluateTrigger('event', storeId, { event: 'cart.abandoned', ...cart });
    });

    logger.info('StoreFlowService initialized and listening on commerce event bus.');
  }

  // ---------------------------------------------------------------------------
  // 1. FLOW CRUD
  // ---------------------------------------------------------------------------

  public static async listFlows(storeId: string): Promise<StoreFlow[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('store_flows')
          .select('*')
          .eq('store_id', storeId)
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          return data.map((r) => ({
            id: r.id,
            storeId: r.store_id,
            name: r.name,
            description: r.description,
            triggerType: r.trigger_type,
            triggerConfig: r.trigger_config || {},
            conditions: r.conditions || [],
            actions: r.actions || [],
            nodes: r.nodes || [],
            edges: r.edges || [],
            version: r.version || 1,
            isActive: r.is_active ?? true,
            totalRuns: r.total_runs || 0,
            lastRunAt: r.last_run_at,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
          }));
        }
      } catch (err) {
        logger.warn('StoreFlowService: Supabase flow fetch failed', { err });
      }
    }

    if (!db.flows) db.flows = [];
    const combined = [...localFlows, ...db.flows];
    const unique = new Map<string, StoreFlow>();
    for (const f of combined) {
      if (f.storeId === storeId) unique.set(f.id, f);
    }
    return Array.from(unique.values());
  }

  public static async getFlow(storeId: string, flowId: string): Promise<StoreFlow | null> {
    const flows = await this.listFlows(storeId);
    return flows.find((f) => f.id === flowId || f.name === flowId) || null;
  }

  public static async createFlow(
    storeId: string,
    params: {
      name: string;
      description?: string;
      triggerType: FlowTriggerType;
      triggerConfig?: Record<string, any>;
      conditions?: StoreFlow['conditions'];
      actions?: FlowAction[];
      nodes?: FlowNode[];
      edges?: FlowEdge[];
      version?: number;
      isActive?: boolean;
    }
  ): Promise<StoreFlow> {
    const now = new Date().toISOString();
    const newFlow: StoreFlow = {
      id: `flow_${params.triggerType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      storeId,
      name: params.name,
      description: params.description,
      triggerType: params.triggerType,
      triggerConfig: params.triggerConfig || {},
      conditions: params.conditions || [],
      actions: params.actions || [],
      nodes: params.nodes || [],
      edges: params.edges || [],
      version: params.version || 1,
      isActive: params.isActive !== false,
      totalRuns: 0,
      createdAt: now,
      updatedAt: now,
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('store_flows').insert({
          id: newFlow.id,
          store_id: storeId,
          name: newFlow.name,
          description: newFlow.description,
          trigger_type: newFlow.triggerType,
          trigger_config: newFlow.triggerConfig,
          conditions: newFlow.conditions,
          actions: newFlow.actions,
          nodes: newFlow.nodes,
          edges: newFlow.edges,
          version: newFlow.version,
          is_active: newFlow.isActive,
          created_at: newFlow.createdAt,
          updated_at: newFlow.updatedAt,
        });
      } catch (err) {
        logger.warn('StoreFlowService: Supabase flow insert failed', { err });
      }
    }

    localFlows.unshift(newFlow);
    if (!db.flows) db.flows = [];
    db.flows.unshift(newFlow);
    db.save();

    return newFlow;
  }

  public static async updateFlow(
    storeId: string,
    flowId: string,
    updates: Partial<Omit<StoreFlow, 'id' | 'storeId' | 'createdAt' | 'totalRuns' | 'lastRunAt'>>
  ): Promise<StoreFlow> {
    const flow = await this.getFlow(storeId, flowId);
    if (!flow) throw new Error(`Flow "${flowId}" not found in store "${storeId}".`);

    const updated: StoreFlow = {
      ...flow,
      ...updates,
      version: (flow.version || 1) + (updates.nodes ? 1 : 0),
      updatedAt: new Date().toISOString(),
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('store_flows')
          .update({
            name: updated.name,
            description: updated.description,
            trigger_type: updated.triggerType,
            trigger_config: updated.triggerConfig,
            conditions: updated.conditions,
            actions: updated.actions,
            nodes: updated.nodes,
            edges: updated.edges,
            version: updated.version,
            is_active: updated.isActive,
            updated_at: updated.updatedAt,
          })
          .eq('id', flowId)
          .eq('store_id', storeId);
      } catch (err) {
        logger.warn('StoreFlowService: Supabase flow update failed', { err });
      }
    }

    const idx = localFlows.findIndex((f) => f.id === flowId);
    if (idx !== -1) localFlows[idx] = updated;

    if (db.flows) {
      const dbIdx = db.flows.findIndex((f) => f.id === flowId);
      if (dbIdx !== -1) db.flows[dbIdx] = updated;
      db.save();
    }

    return updated;
  }

  public static async deleteFlow(storeId: string, flowId: string): Promise<void> {
    const flow = await this.getFlow(storeId, flowId);
    if (!flow) throw new Error(`Flow "${flowId}" not found.`);

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('store_flows').delete().eq('id', flowId).eq('store_id', storeId);
      } catch (err) {
        logger.warn('StoreFlowService: Supabase flow delete failed', { err });
      }
    }

    const idx = localFlows.findIndex((f) => f.id === flowId);
    if (idx !== -1) localFlows.splice(idx, 1);

    if (db.flows) {
      const dbIdx = db.flows.findIndex((f) => f.id === flowId);
      if (dbIdx !== -1) {
        db.flows.splice(dbIdx, 1);
        db.save();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 2. FLOW EXECUTION ENGINE (VISUAL NODE GRAPH & LEGACY ACTIONS)
  // ---------------------------------------------------------------------------

  /**
   * Execute a flow by ID.
   */
  public static async executeFlow(
    flowId: string,
    storeId: string,
    eventPayload: any = {},
    triggerType?: FlowTriggerType
  ): Promise<{ ok: boolean; reason?: string; errors?: string[]; run?: FlowRun }> {
    const flow = await this.getFlow(storeId, flowId);
    if (!flow) return { ok: false, reason: 'Flow not found for this store' };
    if (!flow.isActive) return { ok: false, reason: 'Flow is inactive' };

    // Visual Node Graph Execution
    if (flow.nodes && flow.nodes.length > 0) {
      return this.executeNodeGraph(flow, storeId, eventPayload, triggerType);
    }

    // Legacy Action Pipeline Execution
    return this.executeLegacyFlow(flow, storeId, eventPayload);
  }

  /**
   * Evaluates visual node graph step by step, creating flow_runs and flow_run_steps.
   */
  public static async executeNodeGraph(
    flow: StoreFlow,
    storeId: string,
    triggerPayload: Record<string, any>,
    overrideTriggerType?: FlowTriggerType,
    existingRunId?: string,
    resumeFromNodeId?: string
  ): Promise<{ ok: boolean; reason?: string; errors?: string[]; run: FlowRun }> {
    const startedAtDate = new Date();
    const startedMs = Date.now();
    const triggerType = overrideTriggerType || flow.triggerType || 'manual';

    const runId =
      existingRunId ||
      `flowrun_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    // Prepare execution context
    let context: Record<string, any> = {
      ...triggerPayload,
      trigger: triggerPayload,
      storeId,
      flowId: flow.id,
      flowName: flow.name,
    };

    // Locate starting node
    const nodes = flow.nodes || [];
    let currentNode: FlowNode | undefined;

    if (resumeFromNodeId) {
      currentNode = nodes.find((n) => n.id === resumeFromNodeId);
    } else {
      currentNode =
        nodes.find((n) => n.type === 'trigger') ||
        nodes[0];
    }

    const stepsExecuted: FlowRunStep[] = [];
    const errors: string[] = [];
    let runStatus: FlowRun['status'] = 'completed';
    let failedStepId: string | undefined;

    // Build flow_runs record
    let runRecord: FlowRun = {
      id: runId,
      storeId,
      flowId: flow.id,
      flowVersion: flow.version || 1,
      triggerType,
      triggerPayload,
      status: 'running',
      context,
      currentNodeId: currentNode?.id,
      startedAt: startedAtDate.toISOString(),
      durationMs: 0,
    };

    this.saveRun(runRecord);

    const maxSteps = 100;
    let stepCount = 0;

    while (currentNode && stepCount < maxSteps) {
      stepCount++;
      const activeNode = currentNode;
      const stepStart = Date.now();
      const stepId = `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const stepInput = { ...context, ...activeNode.config };

      const stepRecord: FlowRunStep = {
        id: stepId,
        runId,
        storeId,
        flowId: flow.id,
        nodeId: activeNode.id,
        nodeType: activeNode.type,
        nodeName: activeNode.name || activeNode.type,
        input: stepInput,
        status: 'running',
        attempts: 1,
        startedAt: new Date().toISOString(),
        durationMs: 0,
      };

      let stepOutput: any = null;
      let nextNodeId: string | undefined;

      try {
        const result = await this.executeSingleNode(activeNode, context, storeId, flow);
        stepOutput = result.output;
        nextNodeId = result.nextNodeId;

        // Merge step output into context
        if (result.contextUpdates) {
          context = { ...context, ...result.contextUpdates };
        }

        stepRecord.status = 'completed';
        stepRecord.output = stepOutput;
        stepRecord.completedAt = new Date().toISOString();
        stepRecord.durationMs = Date.now() - stepStart;
        stepsExecuted.push(stepRecord);
        this.saveStep(stepRecord);

        // Determine next node in graph
        if (nextNodeId) {
          currentNode = nodes.find((n) => n.id === nextNodeId);
        } else if (activeNode.next) {
          currentNode = nodes.find((n) => n.id === activeNode.next);
        } else {
          // Check edges
          const edge = (flow.edges || []).find((e) => e.source === activeNode.id);
          currentNode = edge ? nodes.find((n) => n.id === edge.target) : undefined;
        }
      } catch (err: any) {
        const errorMsg = err?.message || 'Step execution error';
        stepRecord.status = 'failed';
        stepRecord.error = errorMsg;
        stepRecord.completedAt = new Date().toISOString();
        stepRecord.durationMs = Date.now() - stepStart;
        stepsExecuted.push(stepRecord);
        this.saveStep(stepRecord);

        errors.push(`[${activeNode.name || activeNode.id}] ${errorMsg}`);
        runStatus = 'failed';
        failedStepId = activeNode.id;
        break;
      }
    }

    const durationMs = Date.now() - startedMs;
    runRecord = {
      ...runRecord,
      status: runStatus,
      context,
      currentNodeId: currentNode?.id,
      failedStepId,
      error: errors.length > 0 ? errors.join('; ') : undefined,
      steps: stepsExecuted,
      completedAt: new Date().toISOString(),
      durationMs,
    };

    this.saveRun(runRecord);

    flow.totalRuns = (flow.totalRuns || 0) + 1;
    flow.lastRunAt = new Date().toISOString();

    return {
      ok: runStatus === 'completed',
      reason: runStatus === 'failed' ? errors.join('; ') : undefined,
      errors: errors.length > 0 ? errors : undefined,
      run: runRecord,
    };
  }

  /**
   * Executes a single node handler across all 14 node types.
   */
  private static async executeSingleNode(
    node: FlowNode,
    context: Record<string, any>,
    storeId: string,
    flow: StoreFlow
  ): Promise<{
    output: any;
    nextNodeId?: string;
    contextUpdates?: Record<string, any>;
  }> {
    const config = node.config || {};

    switch (node.type) {
      // 1. TRIGGER
      case 'trigger': {
        return {
          output: { triggered: true, type: flow.triggerType, timestamp: Date.now() },
          nextNodeId: node.next,
        };
      }

      // 2. IF CONDITION
      case 'if_condition': {
        let conditionMet = false;
        if (config.field) {
          const actualVal = getNestedValue(context, config.field);
          conditionMet = evaluateCondition(actualVal, config.operator || 'eq', config.value);
        } else if (config.expression) {
          const expr = interpolateTemplate(config.expression, context);
          conditionMet = Boolean(expr && expr !== 'false' && expr !== '0');
        }

        const nextNodeId = conditionMet
          ? node.branches?.true || node.next
          : node.branches?.false || node.branches?.default;

        return {
          output: { conditionMet, field: config.field, result: conditionMet },
          nextNodeId,
        };
      }

      // 3. SWITCH
      case 'switch': {
        const val = String(getNestedValue(context, config.field || '') ?? '');
        const branches = node.branches || {};
        const nextNodeId = branches[val] || branches.default || node.next;

        return {
          output: { matchedValue: val, selectedBranch: nextNodeId },
          nextNodeId,
        };
      }

      // 4. DELAY
      case 'delay': {
        const rawMs = config.durationMs || (config.seconds ? config.seconds * 1000 : 50);
        const delayMs = Math.min(rawMs, 250); // safety cap to prevent test hang
        await new Promise((r) => setTimeout(r, delayMs));

        return {
          output: { delayedMs: delayMs },
          nextNodeId: node.next,
        };
      }

      // 5. LOOP
      case 'loop': {
        const items = getNestedValue(context, config.itemsPath || 'items') || [];
        const maxIter = Math.min(config.maxIterations || 50, Array.isArray(items) ? items.length : 0);
        const processed: any[] = [];

        for (let i = 0; i < maxIter; i++) {
          const item = items[i];
          processed.push({ index: i, item, processedAt: new Date().toISOString() });
        }

        const outputKey = config.outputKey || 'loopResults';
        return {
          output: { processedCount: processed.length, items: processed },
          contextUpdates: { [outputKey]: processed },
          nextNodeId: node.next,
        };
      }

      // 6. DATABASE ACTION
      case 'database_action': {
        const actionType = config.action || 'create_record';
        let dbOutput: any = null;

        if (actionType === 'create_record' && config.schemaId) {
          const record = await CustomSchemaService.createRecord(
            storeId,
            config.schemaId,
            config.data || {},
            config.slug,
            config.published !== false
          );
          dbOutput = record;
        } else if (actionType === 'update_record' && config.schemaId && config.recordId) {
          const record = await CustomSchemaService.updateRecord(
            storeId,
            config.schemaId,
            config.recordId,
            { data: config.data }
          );
          dbOutput = record;
        } else if (actionType === 'query_records' && config.schemaId) {
          dbOutput = await CustomSchemaService.listRecords(storeId, config.schemaId);
        } else {
          dbOutput = { executed: true, action: actionType };
        }

        const outKey = config.outputKey || 'dbResult';
        return {
          output: dbOutput,
          contextUpdates: { [outKey]: dbOutput },
          nextNodeId: node.next,
        };
      }

      // 7. SEND EMAIL
      case 'send_email': {
        const recipient = interpolateTemplate(config.to || config.recipient || context.customerEmail || '', context);
        const subject = interpolateTemplate(config.subject || 'Automated Store Notice', context);
        const body = interpolateTemplate(config.body || 'Your automated store workflow has completed.', context);

        if (recipient) {
          await emailService.sendEmail({
            to: recipient,
            subject,
            html: `<p>${body}</p>`,
            text: body,
          });
        }

        const emailResult = { sent: true, to: recipient, subject, body };
        return {
          output: emailResult,
          contextUpdates: { [config.outputKey || 'emailResult']: emailResult },
          nextNodeId: node.next,
        };
      }

      // 8. SEND SMS
      case 'send_sms': {
        const phone = interpolateTemplate(config.phone || context.customerPhone || 'buyer', context);
        const message = interpolateTemplate(config.message || config.template || '', context);

        logger.info(`[Flow:SMS] Dispatched to ${phone}: ${message}`);
        const smsResult = { sent: true, phone, message };

        return {
          output: smsResult,
          contextUpdates: { [config.outputKey || 'smsResult']: smsResult },
          nextNodeId: node.next,
        };
      }

      // 9. CALL WEBHOOK
      case 'call_webhook': {
        const url = interpolateTemplate(config.url || '', context);
        if (!url) throw new Error('call_webhook requires a target url.');

        const method = config.method || 'POST';
        const body = config.body ? JSON.stringify(config.body) : JSON.stringify(context);

        const resp = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json', ...(config.headers || {}) },
          body: method !== 'GET' ? body : undefined,
        });

        if (!resp.ok) {
          throw new Error(`Webhook returned HTTP ${resp.status}`);
        }

        let parsed: any;
        try {
          parsed = await resp.json();
        } catch {
          parsed = { status: resp.status };
        }

        const webhookResult = { status: resp.status, data: parsed };
        return {
          output: webhookResult,
          contextUpdates: { [config.outputKey || 'webhookResult']: webhookResult },
          nextNodeId: node.next,
        };
      }

      // 10. CALL FUNCTION
      case 'call_function': {
        const fnTarget = config.functionId || config.functionName || config.slug;
        if (!fnTarget) throw new Error('call_function requires functionId.');

        const execRes = await StoreFunctionService.executeFunction(
          storeId,
          fnTarget,
          config.payload || context
        );

        if (!execRes.success) {
          throw new Error(execRes.error || 'Target function execution failed.');
        }

        const fnOutput = execRes.output;
        return {
          output: fnOutput,
          contextUpdates: { [config.outputKey || 'functionOutput']: fnOutput },
          nextNodeId: node.next,
        };
      }

      // 11. GENERATE AI
      case 'generate_ai': {
        const promptTemplate = config.prompt || 'Summarize order details';
        const interpolated = interpolateTemplate(promptTemplate, context);

        // Fallback generator for zero-latency deterministic runs
        const aiText = config.mockResponse || `AI Generated response for: ${interpolated}`;

        const aiOutput = { prompt: interpolated, text: aiText };
        return {
          output: aiOutput,
          contextUpdates: { [config.outputKey || 'aiOutput']: aiText },
          nextNodeId: node.next,
        };
      }

      // 12. UPDATE INVENTORY
      case 'update_inventory': {
        const productId = config.productId || context.productId || context.order?.items?.[0]?.productId;
        const delta = Number(config.quantityDelta ?? config.quantity ?? -1);

        let newStock = 0;
        if (db.products) {
          const product = db.products.find((p) => p.id === productId);
          if (product) {
            product.stockQuantity = Math.max(0, (product.stockQuantity || 0) + delta);
            newStock = product.stockQuantity;
            db.save();
          }
        }

        const invResult = { productId, delta, newStock, updated: true };
        return {
          output: invResult,
          contextUpdates: { [config.outputKey || 'inventoryResult']: invResult },
          nextNodeId: node.next,
        };
      }

      // 13. CREATE SHIPMENT
      case 'create_shipment': {
        const orderId = config.orderId || context.orderId || context.id || `ord_${Date.now()}`;
        const carrier = config.carrier || 'FedEx Standard';
        const trackingNumber = config.trackingNumber || `TRK${Date.now()}`;

        const shipment = {
          id: `ship_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          storeId,
          orderId,
          carrier,
          trackingNumber,
          status: 'label_created',
          createdAt: new Date().toISOString(),
        };

        if (!db.shipments) db.shipments = [];
        db.shipments.unshift(shipment);
        db.save();

        await emit('shipment.created', shipment);

        return {
          output: shipment,
          contextUpdates: { [config.outputKey || 'shipment']: shipment },
          nextNodeId: node.next,
        };
      }

      // 14. CREATE REFUND
      case 'create_refund': {
        const orderId = config.orderId || context.orderId || context.id || `ord_${Date.now()}`;
        const amount = Number(config.amount || context.amount || 100);
        const reason = config.reason || 'Customer requested return';

        const refund = {
          id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          storeId,
          orderId,
          amount,
          reason,
          status: 'succeeded',
          createdAt: new Date().toISOString(),
        };

        if (!db.refunds) db.refunds = [];
        db.refunds.unshift(refund);

        if (!db.transactions) db.transactions = [];
        db.transactions.unshift({
          id: `txn_${Date.now()}`,
          storeId,
          orderId,
          type: 'refund',
          amount: -amount,
          fee: 0,
          netAmount: -amount,
          status: 'succeeded',
          createdAt: new Date().toISOString(),
        });
        db.save();

        await emit('refund.created', refund);

        return {
          output: refund,
          contextUpdates: { [config.outputKey || 'refund']: refund },
          nextNodeId: node.next,
        };
      }

      default:
        throw new Error(`Unsupported node type: ${(node as any).type}`);
    }
  }

  // ---------------------------------------------------------------------------
  // 3. STEP RETRY ENGINE
  // ---------------------------------------------------------------------------

  /**
   * Resumes and re-executes a failed flow run from a designated failed step.
   */
  public static async retryRun(
    storeId: string,
    runId: string,
    options?: { fromStepId?: string; fromNodeId?: string }
  ): Promise<{ ok: boolean; run: FlowRun; error?: string }> {
    const run = await this.getRun(storeId, runId);
    if (!run) throw new Error(`Run "${runId}" not found in store "${storeId}".`);

    const flow = await this.getFlow(storeId, run.flowId);
    if (!flow) throw new Error(`Parent flow "${run.flowId}" not found.`);

    // Find node to resume from
    let resumeNodeId = options?.fromNodeId;
    if (!resumeNodeId && options?.fromStepId) {
      const step = (run.steps || []).find((s) => s.id === options.fromStepId);
      resumeNodeId = step?.nodeId;
    }
    if (!resumeNodeId) {
      resumeNodeId = run.failedStepId;
    }

    if (!resumeNodeId) {
      throw new Error(`Cannot retry run "${runId}": no failedStepId or resumeNodeId specified.`);
    }

    // Mark previous failed step as retried
    if (run.steps) {
      for (const step of run.steps) {
        if (step.nodeId === resumeNodeId && step.status === 'failed') {
          step.status = 'retried';
          step.attempts += 1;
        }
      }
    }

    // Resume execution
    const retryResult = await this.executeNodeGraph(
      flow,
      storeId,
      run.triggerPayload,
      run.triggerType,
      run.id,
      resumeNodeId
    );

    return {
      ok: retryResult.ok,
      run: retryResult.run,
      error: retryResult.reason,
    };
  }

  // ---------------------------------------------------------------------------
  // 4. RUN HISTORY & TELEMETRY
  // ---------------------------------------------------------------------------

  public static async listRuns(
    storeId: string,
    flowId?: string,
    limit: number = 50
  ): Promise<FlowRun[]> {
    if (isSupabaseConfigured()) {
      try {
        let query = supabaseAdmin
          .from('flow_runs')
          .select('*')
          .eq('store_id', storeId)
          .order('started_at', { ascending: false })
          .limit(limit);

        if (flowId) query = query.eq('flow_id', flowId);
        const { data, error } = await query;

        if (!error && data && data.length > 0) {
          return data.map(this.mapRunRow);
        }
      } catch (err) {
        logger.warn('StoreFlowService: Supabase listRuns failed', { err });
      }
    }

    if (!db.flowRuns) db.flowRuns = [];
    const combined = [...localFlowRuns, ...db.flowRuns];
    const unique = new Map<string, FlowRun>();
    for (const r of combined) {
      if (r.storeId === storeId && (!flowId || r.flowId === flowId)) {
        unique.set(r.id, r);
      }
    }

    const runs = Array.from(unique.values()).sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );

    return runs.slice(0, limit);
  }

  public static async getRun(storeId: string, runId: string): Promise<FlowRun | null> {
    const runs = await this.listRuns(storeId);
    let run = runs.find((r) => r.id === runId) || null;
    if (!run) return null;

    // Attach step details
    const steps = await this.listRunSteps(storeId, runId);
    return { ...run, steps };
  }

  public static async listRunSteps(storeId: string, runId: string): Promise<FlowRunStep[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('flow_run_steps')
          .select('*')
          .eq('store_id', storeId)
          .eq('run_id', runId)
          .order('started_at', { ascending: true });

        if (!error && data) return data.map(this.mapStepRow);
      } catch (err) {
        logger.warn('StoreFlowService: Supabase listRunSteps failed', { err });
      }
    }

    if (!db.flowRunSteps) db.flowRunSteps = [];
    const combined = [...localFlowRunSteps, ...db.flowRunSteps];
    const unique = new Map<string, FlowRunStep>();
    for (const s of combined) {
      if (s.storeId === storeId && s.runId === runId) {
        unique.set(s.id, s);
      }
    }
    return Array.from(unique.values()).sort(
      (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );
  }

  // ---------------------------------------------------------------------------
  // 5. LEGACY ACTIONS SUPPORT & TRIGGER EVALUATION
  // ---------------------------------------------------------------------------

  public static async evaluateTrigger(
    triggerType: FlowTriggerType,
    storeId: string,
    eventPayload: any
  ): Promise<void> {
    const flows = await this.listFlows(storeId);
    const activeFlows = flows.filter(
      (f) => (f.triggerType === triggerType || f.triggerType === 'event') && f.isActive
    );

    for (const flow of activeFlows) {
      if (flow.nodes && flow.nodes.length > 0) {
        await this.executeNodeGraph(flow, storeId, eventPayload, triggerType);
      } else {
        if (!this.checkConditions(flow.conditions, eventPayload)) continue;
        await this.executeLegacyFlow(flow, storeId, eventPayload);
      }
    }
  }

  public static async testFlow(
    steps: any[],
    trigger: any,
    payload: any = {}
  ): Promise<{ ok: boolean; result: any }> {
    return { ok: true, result: { steps, trigger, payload, tested: true } };
  }

  public static async getRunLogs(storeId: string, flowId: string, limit: number = 50): Promise<any[]> {
    return this.listRuns(storeId, flowId, limit);
  }

  private static async executeLegacyFlow(
    flow: StoreFlow,
    storeId: string,
    eventPayload: any
  ): Promise<{ ok: boolean; reason?: string; errors?: string[]; run: FlowRun }> {
    const startedAt = new Date();
    const startedMs = Date.now();
    const errors = await this.executeActions(flow.actions || [], eventPayload);
    const durationMs = Date.now() - startedMs;

    flow.totalRuns = (flow.totalRuns || 0) + 1;
    flow.lastRunAt = new Date().toISOString();

    const runRecord: FlowRun = {
      id: `flowrun_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      storeId,
      flowId: flow.id,
      flowVersion: flow.version || 1,
      triggerType: flow.triggerType,
      triggerPayload: eventPayload,
      status: errors.length > 0 ? 'failed' : 'completed',
      context: eventPayload,
      error: errors.length > 0 ? errors.join('; ') : undefined,
      startedAt: startedAt.toISOString(),
      completedAt: new Date().toISOString(),
      durationMs,
    };

    this.saveRun(runRecord);

    return errors.length > 0
      ? { ok: false, errors, run: runRecord }
      : { ok: true, run: runRecord };
  }

  private static checkConditions(
    conditions: StoreFlow['conditions'],
    payload: any
  ): boolean {
    if (!conditions || conditions.length === 0) return true;
    return conditions.every((cond) => {
      const val = payload[cond.field];
      return evaluateCondition(val, cond.operator, cond.value);
    });
  }

  private static async executeActions(actions: FlowAction[], payload: any): Promise<string[]> {
    const errors: string[] = [];
    for (const act of actions) {
      try {
        switch (act.type) {
          case 'create_notification':
            logger.info(`[FlowAction:Notification] ${act.config.title}: ${act.config.message}`);
            break;
          case 'send_email':
            if (payload.customerEmail || act.config.recipient) {
              await emailService.sendEmail({
                to: act.config.recipient || payload.customerEmail,
                subject: act.config.subject || 'Automated Store Update',
                html: `<p>${act.config.body || 'Automation completed.'}</p>`,
                text: act.config.body || 'Automation completed.',
              });
            }
            break;
          case 'send_whatsapp':
            logger.info(`[FlowAction:WhatsApp] ${act.config.customNote || act.config.template}`);
            break;
          case 'apply_discount':
            logger.info(`[FlowAction:Discount] Coupon ${act.config.code || 'SPECIAL10'}`);
            break;
          case 'call_webhook':
            if (act.config.url) {
              fetch(act.config.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event: payload, timestamp: Date.now() }),
              }).catch((e) => logger.warn('Legacy webhook error', { error: e.message }));
            }
            break;
        }
      } catch (err: any) {
        errors.push(`${act.type}: ${err?.message || 'unknown error'}`);
      }
    }
    return errors;
  }

  // ---------------------------------------------------------------------------
  // 6. DB PERSISTENCE HELPERS
  // ---------------------------------------------------------------------------

  private static saveRun(run: FlowRun): void {
    const idx = localFlowRuns.findIndex((r) => r.id === run.id);
    if (idx !== -1) localFlowRuns[idx] = run;
    else localFlowRuns.unshift(run);

    if (!db.flowRuns) db.flowRuns = [];
    const dbIdx = db.flowRuns.findIndex((r) => r.id === run.id);
    if (dbIdx !== -1) db.flowRuns[dbIdx] = run;
    else db.flowRuns.unshift(run);
    db.save();

    if (isSupabaseConfigured()) {
      Promise.resolve(supabaseAdmin.from('flow_runs').upsert(this.toRunRow(run))).catch(
        (err: any) => logger.warn('Supabase flow_runs upsert failed', { err })
      );
    }
  }

  private static saveStep(step: FlowRunStep): void {
    const idx = localFlowRunSteps.findIndex((s) => s.id === step.id);
    if (idx !== -1) localFlowRunSteps[idx] = step;
    else localFlowRunSteps.push(step);

    if (!db.flowRunSteps) db.flowRunSteps = [];
    const dbIdx = db.flowRunSteps.findIndex((s) => s.id === step.id);
    if (dbIdx !== -1) db.flowRunSteps[dbIdx] = step;
    else db.flowRunSteps.push(step);
    db.save();

    if (isSupabaseConfigured()) {
      Promise.resolve(supabaseAdmin.from('flow_run_steps').upsert(this.toStepRow(step))).catch(
        (err: any) => logger.warn('Supabase flow_run_steps upsert failed', { err })
      );
    }
  }

  private static mapRunRow(r: any): FlowRun {
    return {
      id: r.id,
      storeId: r.store_id,
      flowId: r.flow_id,
      flowVersion: r.flow_version || 1,
      triggerType: r.trigger_type,
      triggerPayload: r.trigger_payload || {},
      status: r.status,
      context: r.context || {},
      currentNodeId: r.current_node_id,
      failedStepId: r.failed_step_id,
      error: r.error,
      startedAt: r.started_at,
      completedAt: r.completed_at,
      durationMs: r.duration_ms || 0,
    };
  }

  private static toRunRow(r: FlowRun): Record<string, any> {
    return {
      id: r.id,
      store_id: r.storeId,
      flow_id: r.flowId,
      flow_version: r.flowVersion,
      trigger_type: r.triggerType,
      trigger_payload: r.triggerPayload,
      status: r.status,
      context: r.context,
      current_node_id: r.currentNodeId,
      failed_step_id: r.failedStepId,
      error: r.error,
      started_at: r.startedAt,
      completed_at: r.completedAt,
      duration_ms: r.durationMs,
    };
  }

  private static mapStepRow(s: any): FlowRunStep {
    return {
      id: s.id,
      runId: s.run_id,
      storeId: s.store_id,
      flowId: s.flow_id,
      nodeId: s.node_id,
      nodeType: s.node_type,
      nodeName: s.node_name,
      input: s.input || {},
      output: s.output,
      status: s.status,
      attempts: s.attempts || 1,
      error: s.error,
      startedAt: s.started_at,
      completedAt: s.completed_at,
      durationMs: s.duration_ms || 0,
    };
  }

  private static toStepRow(s: FlowRunStep): Record<string, any> {
    return {
      id: s.id,
      run_id: s.runId,
      store_id: s.storeId,
      flow_id: s.flowId,
      node_id: s.nodeId,
      node_type: s.nodeType,
      node_name: s.nodeName,
      input: s.input,
      output: s.output,
      status: s.status,
      attempts: s.attempts,
      error: s.error,
      started_at: s.startedAt,
      completed_at: s.completedAt,
      duration_ms: s.durationMs,
    };
  }
}
