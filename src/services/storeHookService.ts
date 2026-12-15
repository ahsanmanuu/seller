/**
 * Store Hook Service (Flow 19: Hook Builder)
 *
 * Purpose:
 * Execute merchant-defined business logic when commerce lifecycle events happen.
 *
 * Examples:
 *   - order.paid          -> send email (function / flow)
 *   - product.updated     -> revalidate storefront (function / webhook)
 *   - shipment.exception  -> notify seller (webhook / flow)
 *   - customer.created    -> add VIP tag (function)
 *   - form.submitted      -> create CRM lead entry (webhook / flow)
 *
 * Target Types Supported:
 *   - function : Executes a sandboxed StoreFunction
 *   - flow     : Triggers an event-driven automation StoreFlow
 *   - webhook  : Sends an HTTP POST notification to an external URL
 *
 * Capabilities:
 *   1. Dynamic event matching across any commerce lifecycle event
 *   2. Filter condition evaluation (eq, neq, gt, gte, lt, lte, contains, in, exists)
 *   3. Configurable retry policy with linear/exponential backoff
 *   4. Active flag toggle and multi-tenant isolation
 *   5. Execution telemetry and logging (store_hook_logs)
 */

import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { StoreFunctionService } from './storeFunctionService.js';
import { StoreFlowService } from './storeFlowService.js';
import { logger } from '../observability/logger.js';
import { db } from '../db/database.js';
import type {
  StoreHook,
  HookTargetType,
  HookFilterCondition,
  HookFilterOperator,
  HookRetryPolicy,
  HookDispatchResult,
} from '../db/schema.js';

export type {
  StoreHook,
  HookTargetType,
  HookFilterCondition,
  HookFilterOperator,
  HookRetryPolicy,
  HookDispatchResult,
};

export type HookEventType = string;

// In-memory fallback
const localHooks: StoreHook[] = [];
const localHookLogs: any[] = [];

export class StoreHookService {
  public static clearLocalHooks(): void {
    localHooks.length = 0;
    localHookLogs.length = 0;
  }

  // ---------------------------------------------------------------------------
  // 1. FILTER CONDITION EVALUATION
  // ---------------------------------------------------------------------------

  /**
   * Evaluates filter conditions against an incoming event payload.
   * Returns true if all conditions are satisfied or if no conditions are defined.
   */
  public static evaluateFilter(
    condition: HookFilterCondition | HookFilterCondition[] | undefined,
    payload: Record<string, any>
  ): boolean {
    if (!condition) return true;
    const conditions = Array.isArray(condition) ? condition : [condition];
    if (conditions.length === 0) return true;

    for (const cond of conditions) {
      const actualVal = this.getNestedValue(payload, cond.field);
      const expectedVal = cond.value;

      switch (cond.operator) {
        case 'eq':
          if (String(actualVal) !== String(expectedVal)) return false;
          break;

        case 'neq':
          if (String(actualVal) === String(expectedVal)) return false;
          break;

        case 'gt':
          if (Number(actualVal) <= Number(expectedVal)) return false;
          break;

        case 'gte':
          if (Number(actualVal) < Number(expectedVal)) return false;
          break;

        case 'lt':
          if (Number(actualVal) >= Number(expectedVal)) return false;
          break;

        case 'lte':
          if (Number(actualVal) > Number(expectedVal)) return false;
          break;

        case 'contains':
          if (Array.isArray(actualVal)) {
            if (!actualVal.includes(expectedVal)) return false;
          } else {
            const actStr = String(actualVal || '').toLowerCase();
            const expStr = String(expectedVal || '').toLowerCase();
            if (!actStr.includes(expStr)) return false;
          }
          break;

        case 'in':
          if (Array.isArray(expectedVal)) {
            if (!expectedVal.includes(actualVal)) return false;
          } else {
            return false;
          }
          break;

        case 'exists':
          const exists = actualVal !== undefined && actualVal !== null;
          if (expectedVal === false ? exists : !exists) return false;
          break;

        default:
          break;
      }
    }

    return true;
  }

  private static getNestedValue(obj: any, path: string): any {
    if (!obj || !path) return undefined;
    const parts = path.split('.');
    let cur = obj;
    for (const part of parts) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[part];
    }
    return cur;
  }

  // ---------------------------------------------------------------------------
  // 2. CRUD OPERATIONS
  // ---------------------------------------------------------------------------

  public static async listHooks(storeId: string): Promise<StoreHook[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('store_hooks')
          .select('*')
          .eq('store_id', storeId)
          .order('created_at', { ascending: true });

        if (!error && data) return data.map(this.mapRow);
      } catch (err) {
        logger.warn('StoreHookService: remote list failed', { err });
      }
    }

    if (!db.storeHooks) db.storeHooks = [];
    const combined = [...localHooks, ...db.storeHooks];
    const unique = new Map<string, StoreHook>();
    for (const h of combined) {
      if (h.storeId === storeId) unique.set(h.id, h);
    }
    return Array.from(unique.values());
  }

  public static async getHook(storeId: string, hookId: string): Promise<StoreHook | null> {
    const hooks = await this.listHooks(storeId);
    return hooks.find((h) => h.id === hookId) || null;
  }

  public static async createHook(
    storeId: string,
    params: {
      name?: string;
      eventType: string;
      targetType?: HookTargetType;
      target?: string;
      functionId?: string;
      flowId?: string;
      endpointUrl?: string;
      filterCondition?: HookFilterCondition | HookFilterCondition[];
      retryPolicy?: HookRetryPolicy;
      isActive?: boolean;
    }
  ): Promise<StoreHook> {
    const targetType: HookTargetType =
      params.targetType ||
      (params.endpointUrl ? 'webhook' : params.flowId ? 'flow' : 'function');

    const target =
      params.target ||
      params.functionId ||
      params.flowId ||
      params.endpointUrl ||
      '';

    if (!target) {
      throw new Error('A hook must have either a target, functionId, flowId, or endpointUrl.');
    }

    const now = new Date().toISOString();
    const hook: StoreHook = {
      id: `hook_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      storeId,
      name: params.name || `${params.eventType} -> ${targetType}`,
      eventType: params.eventType,
      targetType,
      target,
      functionId: targetType === 'function' ? target : params.functionId,
      flowId: targetType === 'flow' ? target : params.flowId,
      endpointUrl: targetType === 'webhook' ? target : params.endpointUrl,
      filterCondition: params.filterCondition,
      retryPolicy: params.retryPolicy || { maxRetries: 1, backoffMs: 500 },
      isActive: params.isActive !== false,
      createdAt: now,
      updatedAt: now,
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('store_hooks').insert(this.toRow(hook));
      } catch (err) {
        logger.warn('StoreHookService: remote insert failed', { err });
      }
    }

    localHooks.push(hook);
    if (!db.storeHooks) db.storeHooks = [];
    db.storeHooks.push(hook);
    db.save();

    return hook;
  }

  public static async updateHook(
    storeId: string,
    hookId: string,
    updates: Partial<{
      name?: string;
      eventType?: string;
      targetType?: HookTargetType;
      target?: string;
      functionId?: string;
      flowId?: string;
      endpointUrl?: string;
      filterCondition?: HookFilterCondition | HookFilterCondition[];
      retryPolicy?: HookRetryPolicy;
      isActive?: boolean;
    }>
  ): Promise<StoreHook> {
    const hook = await this.getHook(storeId, hookId);
    if (!hook) throw new Error(`Hook "${hookId}" not found in store "${storeId}".`);

    const targetType = updates.targetType || hook.targetType;
    const target = updates.target || updates.functionId || updates.flowId || updates.endpointUrl || hook.target;

    const updated: StoreHook = {
      ...hook,
      ...updates,
      targetType,
      target,
      functionId: targetType === 'function' ? target : updates.functionId || hook.functionId,
      flowId: targetType === 'flow' ? target : updates.flowId || hook.flowId,
      endpointUrl: targetType === 'webhook' ? target : updates.endpointUrl || hook.endpointUrl,
      updatedAt: new Date().toISOString(),
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('store_hooks')
          .update(this.toRow(updated))
          .eq('id', hook.id)
          .eq('store_id', storeId);
      } catch (err) {
        logger.warn('StoreHookService: remote update failed', { err });
      }
    }

    const idx = localHooks.findIndex((h) => h.id === hook.id);
    if (idx !== -1) localHooks[idx] = updated;

    if (!db.storeHooks) db.storeHooks = [];
    const dbIdx = db.storeHooks.findIndex((h) => h.id === hook.id);
    if (dbIdx !== -1) db.storeHooks[dbIdx] = updated;
    db.save();

    return updated;
  }

  public static async deleteHook(storeId: string, hookId: string): Promise<void> {
    const hook = await this.getHook(storeId, hookId);
    if (!hook) throw new Error(`Hook "${hookId}" not found.`);

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('store_hooks')
          .delete()
          .eq('id', hook.id)
          .eq('store_id', storeId);
      } catch (err) {
        logger.warn('StoreHookService: remote delete failed', { err });
      }
    }

    const idx = localHooks.findIndex((h) => h.id === hook.id);
    if (idx !== -1) localHooks.splice(idx, 1);

    if (db.storeHooks) {
      db.storeHooks = db.storeHooks.filter((h) => h.id !== hook.id);
      db.save();
    }
  }

  // ---------------------------------------------------------------------------
  // 3. DISPATCH & RETRY ENGINE
  // ---------------------------------------------------------------------------

  /**
   * Dispatch all active hooks matching the eventType for a store.
   */
  public static async dispatch(
    storeId: string,
    eventType: string,
    payload: Record<string, any>
  ): Promise<HookDispatchResult[]> {
    const hooks = await this.listHooks(storeId);
    const legacyAliases: Record<string, string> = {
      'order.created': 'order.after_create',
      'product.created': 'product.after_create',
      'customer.created': 'customer.registered',
      'order.after_create': 'order.created',
      'product.after_create': 'product.created',
      'customer.registered': 'customer.created',
    };
    const altEvent = legacyAliases[eventType];
    const active = hooks.filter(
      (h) => (h.eventType === eventType || (altEvent && h.eventType === altEvent) || h.eventType === '*') && h.isActive
    );

    const results = await Promise.allSettled(
      active.map((hook) => this.dispatchOne(storeId, hook, payload))
    );

    return results.map((r, i) => {
      if (r.status === 'fulfilled') return r.value;
      return {
        hookId: active[i].id,
        eventType,
        targetType: active[i].targetType,
        target: active[i].target,
        success: false,
        attempts: 1,
        error: (r.reason as Error)?.message || 'Unknown error',
        durationMs: 0,
      };
    });
  }

  /**
   * Dispatches a single hook with filter evaluation and retry policy execution.
   */
  public static async dispatchOne(
    storeId: string,
    hook: StoreHook,
    payload: Record<string, any>
  ): Promise<HookDispatchResult> {
    const start = Date.now();

    // 1. Evaluate filter conditions
    if (!this.evaluateFilter(hook.filterCondition, payload)) {
      return {
        hookId: hook.id,
        eventType: hook.eventType,
        targetType: hook.targetType,
        target: hook.target,
        success: true,
        attempts: 0,
        skipped: true,
        skipReason: 'Filter condition not met',
        durationMs: Date.now() - start,
      };
    }

    // 2. Retry loop
    const maxRetries = Math.max(1, hook.retryPolicy?.maxRetries || 1);
    let attempts = 0;
    let lastError: string | undefined;
    let lastOutput: any;
    let success = false;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      attempts = attempt;
      try {
        switch (hook.targetType) {
          case 'function': {
            const targetFnId = hook.target || hook.functionId!;
            let fn = await StoreFunctionService.getFunction(storeId, targetFnId);
            if (!fn) {
              const allFns = await StoreFunctionService.listFunctions(storeId);
              fn = allFns.find((f) => f.name === targetFnId || f.slug === targetFnId) || null;
            }
            if (!fn) throw new Error(`Target function "${targetFnId}" not found.`);

            const execRes = await StoreFunctionService.executeFunction(storeId, fn.id, payload);
            if (!execRes.success) throw new Error(execRes.error || 'Function execution failed');
            lastOutput = execRes.output;
            success = true;
            break;
          }

          case 'flow': {
            const targetFlowId = hook.target || hook.flowId!;
            let flow = (await StoreFlowService.listFlows(storeId)).find(
              (f) => f.id === targetFlowId || f.name === targetFlowId
            );
            if (!flow) throw new Error(`Target flow "${targetFlowId}" not found.`);

            const flowRes = await StoreFlowService.executeFlow(flow.id, storeId, payload);
            if (!flowRes.ok) throw new Error(flowRes.reason || flowRes.errors?.join(', ') || 'Flow failed');
            lastOutput = flowRes;
            success = true;
            break;
          }

          case 'webhook': {
            const targetUrl = hook.target || hook.endpointUrl!;
            const resp = await fetch(targetUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                event: hook.eventType,
                storeId,
                payload,
                timestamp: Date.now(),
              }),
            });
            if (!resp.ok) throw new Error(`Webhook endpoint returned HTTP ${resp.status}`);
            lastOutput = { status: resp.status };
            success = true;
            break;
          }

          default:
            throw new Error(`Unsupported hook target type: ${hook.targetType}`);
        }

        // Succeeded on this attempt
        break;
      } catch (err: any) {
        lastError = err?.message || 'Execution error';
        if (attempt < maxRetries) {
          const backoff = (hook.retryPolicy?.backoffMs || 50) * attempt;
          await new Promise((r) => setTimeout(r, Math.min(backoff, 500)));
        }
      }
    }

    const durationMs = Date.now() - start;

    // Record audit log
    const logEntry = {
      id: `hlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      storeId,
      hookId: hook.id,
      eventType: hook.eventType,
      targetType: hook.targetType,
      target: hook.target,
      attempts,
      status: success ? 'success' : 'failed',
      payload,
      output: lastOutput,
      error: lastError,
      durationMs,
      createdAt: new Date().toISOString(),
    };

    localHookLogs.unshift(logEntry);
    if (!db.hookRunLogs) db.hookRunLogs = [];
    db.hookRunLogs.unshift(logEntry);
    db.save();

    return {
      hookId: hook.id,
      eventType: hook.eventType,
      targetType: hook.targetType,
      target: hook.target,
      success,
      attempts,
      output: lastOutput,
      error: lastError,
      durationMs,
    };
  }

  /**
   * List recent execution logs for a hook.
   */
  public static async listLogs(storeId: string, hookId?: string): Promise<any[]> {
    if (!db.hookRunLogs) db.hookRunLogs = [];
    const combined = [...localHookLogs, ...db.hookRunLogs];
    return combined.filter(
      (l) => l.storeId === storeId && (!hookId || l.hookId === hookId)
    );
  }

  // ---------------------------------------------------------------------------
  // 4. DB ROW MAPPING
  // ---------------------------------------------------------------------------

  private static mapRow(row: any): StoreHook {
    const targetType = (row.target_type as HookTargetType) || (row.endpoint_url ? 'webhook' : 'function');
    const target = row.target || row.function_id || row.endpoint_url || '';

    return {
      id: row.id,
      storeId: row.store_id,
      name: row.name || `${row.event_type} -> ${targetType}`,
      eventType: row.event_type,
      targetType,
      target,
      functionId: row.function_id,
      flowId: row.flow_id,
      endpointUrl: row.endpoint_url,
      filterCondition: row.filter_condition,
      retryPolicy: row.retry_policy || { maxRetries: 1, backoffMs: 500 },
      isActive: row.is_active ?? true,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private static toRow(h: StoreHook): Record<string, any> {
    return {
      id: h.id,
      store_id: h.storeId,
      name: h.name,
      event_type: h.eventType,
      target_type: h.targetType,
      target: h.target,
      function_id: h.functionId,
      flow_id: h.flowId,
      endpoint_url: h.endpointUrl,
      filter_condition: h.filterCondition,
      retry_policy: h.retryPolicy,
      is_active: h.isActive,
      created_at: h.createdAt,
      updated_at: h.updatedAt,
    };
  }
}
