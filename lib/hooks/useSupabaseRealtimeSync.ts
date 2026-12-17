'use client';

import { useEffect, useRef } from 'react';

export interface RealtimeChangeEvent {
  table: string;
  eventType: string;
  storeId?: string | null;
  recordId?: string | null;
  timestamp: string;
}

/**
 * Subscribes silently to `/api/realtime/events` (Supabase Realtime SSE bridge)
 * and invokes `onChange` whenever watched tables update.
 */
export function useSupabaseRealtimeSync(options: {
  storeId?: string;
  tables?: string[];
  enabled?: boolean;
  onChange: (event: RealtimeChangeEvent) => void;
}) {
  const { storeId, tables, enabled = true, onChange } = options;
  const callbackRef = useRef(onChange);
  callbackRef.current = onChange;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }

    const qs = storeId ? `?storeId=${encodeURIComponent(storeId)}` : '';
    const source = new EventSource(`/api/realtime/events${qs}`);

    const handleDbChange = (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data) as RealtimeChangeEvent;
        if (tables && tables.length > 0 && !tables.includes(parsed.table)) {
          return;
        }
        callbackRef.current(parsed);
      } catch {}
    };

    source.addEventListener('db_change', handleDbChange as EventListener);

    return () => {
      source.removeEventListener('db_change', handleDbChange as EventListener);
      source.close();
    };
  }, [storeId, enabled, tables?.join(',')]);
}
