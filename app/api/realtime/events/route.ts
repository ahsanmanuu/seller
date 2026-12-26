import { NextRequest } from 'next/server';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { isTenantMatch } from '@/lib/security/tenant';
import { RealtimeEventPayload, subscribeRealtimeEvents } from '@/lib/realtime/event-bus';

export const dynamic = 'force-dynamic';

const WATCHED_TABLES = [
  'stores',
  'sellers',
  'buyer_accounts',
  'products',
  'orders',
  'order_items',
  'order_invoices',
  'order_tracking_events',
  'buyer_payment_transactions',
  'payment_gateways',
  'sync_app_state',
  'store_analytics_events',
  'store_settings',
  'store_locations',
  'store_assets',
  'store_themes',
  'logistics_methods',
  'inventory_items',
  'collections',
  'collection_products',
  'contact_inquiries',
  'customers',
  'customer_addresses',
  'customer_tickets',
  'customer_warranties',
  'customer_wallets',
  'wallet_transactions',
  'wishlist_items',
  'customer_reviews',
  'testimonials',
  'social_media_accounts',
  'social_media_posts',
  'social_media_messages',
  'social_media_assets',
  'social_media_post_comments',
  'lead_generation_leads',
  'lead_generation_competitors',
  'lead_generation_messages',
  'lead_generation_questions',
  'lead_generation_attachments',
  'logistics_aggregators',
  'logistics_routing',
  'logistics_shipments',
  'logistics_shipping_zones',
  'logistics_fulfillment_exceptions',
  'notification_settings',
  'notification_templates',
  'notification_alerts',
  'offer_settings',
  'offer_templates',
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

      const recentDedup = new Map<string, number>();
      const emitFiltered = (evt: RealtimeEventPayload) => {
        const rowStoreId = String(evt.storeId || '').trim();
        if (storeIdFilter && rowStoreId && !isTenantMatch(rowStoreId, storeIdFilter)) {
          return;
        }
        const dedupKey = `${evt.table}:${evt.eventType}:${rowStoreId}:${evt.recordId || ''}`;
        const now = Date.now();
        const prev = recentDedup.get(dedupKey);
        if (prev && now - prev < 600) return;
        recentDedup.set(dedupKey, now);
        if (recentDedup.size > 200) {
          for (const [k, ts] of recentDedup) {
            if (now - ts > 2000) recentDedup.delete(k);
          }
        }
        send('db_change', evt);
      };

      const unsubscribeLocal = subscribeRealtimeEvents(emitFiltered);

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
                emitFiltered({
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
        try {
          unsubscribeLocal();
        } catch {}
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
