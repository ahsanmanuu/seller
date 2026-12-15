/**
 * Hook registry — unified pub/sub bridge.
 *
 * Local emit/on is used for in-process listeners (e.g. StoreFlowService, analytics).
 * When a storeId is present in the payload, it also dispatches to StoreHookService
 * so seller-defined hook handlers (sandboxed functions / external endpoints) are called.
 */

import { StoreHookService } from '../services/storeHookService.js';
import { logger } from '../observability/logger.js';

export type HookEvent =
  | 'user.created'
  | 'store.created'
  | 'theme.created'
  | 'page.created'
  | 'store.selected'
  | 'order.created'
  | 'order.paid'
  | 'order.fulfilled'
  | 'order.refunded'
  | 'order.cancelled'
  | 'shipment.created'
  | 'shipment.updated'
  | 'shipment.delivered'
  | 'shipment.exception'
  | 'sync.failed'
  | 'product.created'
  | 'product.updated'
  | 'product.published'
  | 'product.imported'
  | 'collection.updated'
  | 'customer.created'
  | 'customer.updated'
  | 'customer.deleted'
  | 'payment.succeeded'
  | 'payment.failed'
  | 'refund.created'
  | 'transaction.recorded'
  | 'sync.started'
  | 'sync.completed'
  | 'sync.failed'
  | 'sync.conflict_detected'
  | 'sync.conflict_resolved'
  | 'customer.imported'
  | 'order.imported'
  | 'shipment.imported'
  | 'transaction.imported'
  | 'category.imported'
  | 'collection.imported'
  | 'store.imported'
  | 'form.submitted'
  | (string & {});

export type HookHandler = (payload: any) => void | Promise<void>;

const handlers: Map<string, HookHandler[]> = new Map();

export function on(event: HookEvent, handler: HookHandler): void {
  const evtKey = String(event);
  if (!handlers.has(evtKey)) handlers.set(evtKey, []);
  handlers.get(evtKey)!.push(handler);
}

export async function emit(event: HookEvent, payload: any): Promise<void> {
  // 1. Local in-process listeners
  const evtKey = String(event);
  const list = handlers.get(evtKey) || [];
  await Promise.all(list.map((h) => h(payload)));

  // 2. Bridge to StoreHookService for seller-defined hooks
  if (payload?.storeId) {
    try {
      const results = await StoreHookService.dispatch(payload.storeId, evtKey, payload);
      const failed = results.filter((r) => !r.success && !r.skipped);
      if (failed.length > 0) {
        logger.warn('Hook registry: some seller hooks failed', {
          event: evtKey,
          storeId: payload.storeId,
          failed: failed.map((r) => ({ hookId: r.hookId, error: r.error })),
        });
      }
    } catch (err: any) {
      // Never let hook dispatch failures crash the main operation
      logger.error('Hook registry: StoreHookService.dispatch threw', {
        event: evtKey,
        error: err?.message,
      });
    }
  }
}

export {};
