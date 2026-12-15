import { NextRequest } from 'next/server';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import {
  getCatalogProducts,
  getCatalogRevision,
  subscribeCatalogChanges,
} from '@/lib/data/catalog-service';

export const dynamic = 'force-dynamic';

// Silent realtime for the seller catalog page: initial snapshot, then a fresh
// catalog payload on every save/update/delete/image change for this store.
export async function GET(request: NextRequest) {
  const storeId = resolveSellerTargetStoreId(request, undefined, 'store_artisan_01');
  const sp = request.nextUrl.searchParams;
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };
      const pushHub = () => {
        try {
          const hub = getCatalogProducts({
            storeId,
            tab: sp.get('tab') || 'ALL',
            category: sp.get('category') || undefined,
            status: sp.get('status') || undefined,
            search: sp.get('search') || undefined,
            sort: sp.get('sort') || undefined,
            page: Number(sp.get('page') || 1),
            limit: Number(sp.get('limit') || 500),
          });
          send('hub', { success: true, revision: getCatalogRevision(storeId), ...hub });
        } catch {
          send('heartbeat', { at: new Date().toISOString() });
        }
      };

      pushHub();
      unsubscribe = subscribeCatalogChanges(storeId, () => pushHub());
      timer = setInterval(() => send('heartbeat', { at: new Date().toISOString() }), 25000);

      const cleanup = () => {
        closed = true;
        unsubscribe?.();
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {}
      };
      request.signal.addEventListener('abort', cleanup, { once: true });
    },
    cancel() {
      unsubscribe?.();
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
