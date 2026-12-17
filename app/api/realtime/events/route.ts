import { NextRequest } from 'next/server';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';

export const dynamic = 'force-dynamic';

const WATCHED_TABLES = [
  'stores',
  'sellers',
  'buyer_accounts',
  'products',
  'orders',
  'order_invoices',
  'order_tracking_events',
  'store_settings',
  'store_assets',
  'customer_tickets',
  'customer_warranties',
  'customer_wallets',
  'customer_reviews',
];

/**
 * GET /api/realtime/events?storeId=...
 * Streams Supabase Realtime database change events silently over Server-Sent Events (SSE)
 * so User, Seller, and SuperAdmin dashboards stay automatically synchronized without polling storms.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const storeIdFilter = String(searchParams.get('storeId') || '').trim().toLowerCase();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {}
      };

      send('connected', {
        ok: true,
        supabaseConfigured: isSupabaseConfigured(),
        storeId: storeIdFilter || '*',
        timestamp: new Date().toISOString(),
      });

      const heartbeat = setInterval(() => {
        send('ping', { ts: Date.now() });
      }, 25000);

      let channel: any = null;
      if (isSupabaseConfigured() && supabaseAdmin) {
        try {
          channel = supabaseAdmin.channel(`sellerhub_rt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
          for (const table of WATCHED_TABLES) {
            channel.on(
              'postgres_changes',
              { event: '*', schema: 'public', table },
              (payload: any) => {
                const row: any = payload?.new || payload?.old || {};
                const rowStoreId = String(row.store_id || row.slug || row.id || '').toLowerCase();
                if (storeIdFilter && rowStoreId && rowStoreId !== storeIdFilter && !rowStoreId.includes(storeIdFilter)) {
                  return;
                }
                send('db_change', {
                  table,
                  eventType: payload?.eventType || 'UPDATE',
                  storeId: row.store_id || row.slug || null,
                  recordId: row.id || null,
                  timestamp: new Date().toISOString(),
                });
              }
            );
          }
          channel.subscribe((status: string) => {
            send('subscription', { status });
          });
        } catch (err: any) {
          send('warning', { message: err?.message || 'Realtime channel unavailable' });
        }
      }

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        if (channel && supabaseAdmin) {
          try {
            void supabaseAdmin.removeChannel(channel);
          } catch {}
        }
        try {
          controller.close();
        } catch {}
      };

      request.signal.addEventListener('abort', cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
