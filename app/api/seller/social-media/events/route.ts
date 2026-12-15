import { NextRequest } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  getSocialMediaHub,
  processDueScheduledSocialPosts,
  subscribeSocialMedia,
} from '@/lib/data/social-media-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest): string {
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) return normalizeTenantStoreId(cookieStore);
  const explicit = extractStoreIdFromRequest(request);
  if (explicit && explicit !== 'store_artisan_01') return explicit;
  return explicit || 'artisancrafts';
}

// Silent realtime: initial snapshot, then a fresh hub on every saveState for
// this store (plus scheduled-post flips and heartbeats). Clients fall back to polling.
export async function GET(request: NextRequest) {
  const storeId = resolveTargetStoreId(request);
  const sp = request.nextUrl.searchParams;
  const filters = {
    platform: sp.get('platform') || 'all',
    status: sp.get('status') || 'all',
    search: sp.get('search') || '',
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
          const hub = await getSocialMediaHub(storeId, filters);
          send('hub', { success: true, ...hub });
        } catch {
          send('heartbeat', { at: new Date().toISOString() });
        }
      };

      void pushHub();
      unsubscribe = subscribeSocialMedia(storeId, () => void pushHub());
      timer = setInterval(() => {
        void (async () => {
          const flipped = await processDueScheduledSocialPosts(storeId).catch(() => 0);
          if (flipped > 0) return; // persistAndSync already notified subscribers
          send('heartbeat', { at: new Date().toISOString() });
        })();
      }, 15000);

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
