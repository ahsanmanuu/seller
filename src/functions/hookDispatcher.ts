/**
 * Edge Function: hook-dispatcher
 * Dispatches lifecycle hooks for a given store event.
 *
 * Request body:
 *   { storeId: string, eventType: HookEventType, payload: object }
 *
 * Called by:
 *   - orderLifecycle (order.before_create, order.after_create, order.status_change)
 *   - productRoutes (product.before_create, product.after_create)
 *   - customer registration flow (customer.registered)
 *   - cart abandonment detection (cart.abandoned)
 */

import { StoreHookService, HookEventType } from '../services/storeHookService.js';
import { logger } from '../observability/logger.js';

export interface HookDispatchRequest {
  storeId: string;
  eventType: HookEventType;
  payload?: Record<string, any>;
}

export async function dispatchHooks(input: HookDispatchRequest): Promise<{
  success: boolean;
  eventType: HookEventType;
  results: Awaited<ReturnType<typeof StoreHookService.dispatch>>;
  dispatchedAt: string;
}> {
  const { storeId, eventType, payload = {} } = input;

  if (!storeId) throw new Error('storeId is required');
  if (!eventType) throw new Error('eventType is required');

  const results = await StoreHookService.dispatch(storeId, eventType, payload);
  const dispatchedAt = new Date().toISOString();

  const failCount = results.filter(r => !r.success).length;
  if (failCount > 0) {
    logger.warn('hook-dispatcher: some hooks failed', {
      storeId,
      eventType,
      total: results.length,
      failed: failCount,
    });
  } else {
    logger.info('hook-dispatcher: all hooks dispatched', {
      storeId,
      eventType,
      total: results.length,
    });
  }

  return { success: true, eventType, results, dispatchedAt };
}

/** HTTP handler */
export default async function hookDispatcher(req: any): Promise<any> {
  try {
    let body: HookDispatchRequest;
    if (typeof req.json === 'function') {
      body = await req.json();
    } else {
      body = req.body;
    }

    const result = await dispatchHooks(body);

    const responseBody = JSON.stringify(result);
    if (typeof Response !== 'undefined') {
      return new Response(responseBody, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return result;
  } catch (err: any) {
    logger.error('hook-dispatcher: unhandled error', { error: err?.message });
    const responseBody = JSON.stringify({ success: false, error: err?.message || 'Internal error' });
    if (typeof Response !== 'undefined') {
      return new Response(responseBody, {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }
    throw err;
  }
}
