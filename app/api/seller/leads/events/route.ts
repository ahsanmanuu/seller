import { NextRequest } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { getLeadGenerationHub, subscribeLeadGeneration } from '@/lib/data/lead-generation-service';

export const dynamic = 'force-dynamic';

function resolveStore(request: NextRequest): string {
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) return normalizeTenantStoreId(cookieStore);
  const explicit = extractStoreIdFromRequest(request);
  if (explicit && explicit !== 'store_artisan_01') return normalizeTenantStoreId(explicit, 'artisancrafts');
  return normalizeTenantStoreId(explicit || 'artisancrafts', 'artisancrafts');
}

// Silent realtime: initial snapshot, then a fresh hub on every save for this
// store, plus heartbeats. Clients fall back to polling when SSE is unavailable.
export async function GET(request: NextRequest) {
  const storeId = resolveStore(request);
  const sp = request.nextUrl.searchParams;
  const filters = {
    status: sp.get('status') || 'all',
    source: sp.get('source') || 'all',
    search: sp.get('search') || '',
    date: sp.get('date') || '',
  };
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
      const pushHub = async () => {
        try {
          const hub = await getLeadGenerationHub(storeId, filters);
          send('hub', { success: true, ...hub });
        } catch {
          send('heartbeat', { at: new Date().toISOString() });
        }
      };

      void pushHub();
      unsubscribe = subscribeLeadGeneration(storeId, () => void pushHub());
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
