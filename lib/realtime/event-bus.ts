import { EventEmitter } from 'events';

export interface RealtimeEventPayload {
  table: string;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE' | string;
  storeId?: string | null;
  recordId?: string | null;
  timestamp: string;
}

const GLOBAL_KEY = '__sellerhubRealtimeBus';
const INVALIDATORS_KEY = '__sellerhubRealtimeInvalidators';

function getBus(): EventEmitter {
  const g = globalThis as unknown as Record<string, EventEmitter | undefined>;
  if (!g[GLOBAL_KEY]) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    g[GLOBAL_KEY] = emitter;
  }
  return g[GLOBAL_KEY]!;
}

function getInvalidators(): Set<() => void> {
  const g = globalThis as unknown as Record<string, Set<() => void> | undefined>;
  if (!g[INVALIDATORS_KEY]) {
    g[INVALIDATORS_KEY] = new Set<() => void>();
  }
  return g[INVALIDATORS_KEY]!;
}

/**
 * Registers a synchronous cache invalidation hook invoked whenever any
 * realtime mutation event is emitted (keeps server SWR caches fresh).
 */
export function registerRealtimeCacheInvalidator(fn: () => void): () => void {
  const set = getInvalidators();
  set.add(fn);
  return () => {
    set.delete(fn);
  };
}

/**
 * Publishes an in-process realtime DB/state change event to all active SSE
 * `/api/realtime/events` subscribers. Safe during build/tests and never throws.
 */
export function emitRealtimeEvent(input: {
  table: string;
  eventType?: 'INSERT' | 'UPDATE' | 'DELETE' | string;
  storeId?: string | null;
  recordId?: string | null;
}): void {
  try {
    getInvalidators().forEach((fn) => {
      try {
        fn();
      } catch {}
    });
    const payload: RealtimeEventPayload = {
      table: String(input.table || 'unknown'),
      eventType: String(input.eventType || 'UPDATE').toUpperCase(),
      storeId: input.storeId ?? null,
      recordId: input.recordId ?? null,
      timestamp: new Date().toISOString(),
    };
    getBus().emit('db_change', payload);
  } catch {}
}

/**
 * Subscribes a listener to realtime change events and returns an unsubscribe cleanup callback.
 */
export function subscribeRealtimeEvents(
  listener: (payload: RealtimeEventPayload) => void
): () => void {
  const bus = getBus();
  bus.on('db_change', listener);
  return () => {
    try {
      bus.off('db_change', listener);
    } catch {}
  };
}
