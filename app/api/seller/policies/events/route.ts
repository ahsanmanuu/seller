import { NextRequest } from 'next/server';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { policyService, subscribePolicyChanges, listPolicyVersions } from '@/lib/data/policy-service';
import { getPolicyAcceptanceStats } from '@/lib/data/policy-acceptances';

export const dynamic = 'force-dynamic';

// Silent realtime: initial policy hub snapshot, then a fresh hub on every save
// for this store (plus heartbeat with latest version/acceptance counts).
export async function GET(request: NextRequest) {
  const requestedId = resolveSellerTargetStoreId(request, undefined, 'artisancrafts');
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  // The bus is keyed by the slug used at save time (route resolves blueprint slug);
  // subscribe to the requested id and artisancrafts alias — pushHub re-derives via policyService keyed by slug param as-is.
  const subscribedIds = Array.from(new Set([requestedId, 'artisancrafts', 'store_artisan_01']));
  const unsubscribes: Array<() => void> = [];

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
          const hub = await policyService.get(requestedId);
          const versions = listPolicyVersions(requestedId);
          send('hub', {
            success: true,
            data: hub,
            version: versions.length ? versions[versions.length - 1].version : 0,
            acceptances: getPolicyAcceptanceStats(requestedId),
          });
        } catch {
          send('heartbeat', { at: new Date().toISOString() });
        }
      };

      void pushHub();
      subscribedIds.forEach((id) => unsubscribes.push(subscribePolicyChanges(id, () => void pushHub())));
      timer = setInterval(() => send('heartbeat', { at: new Date().toISOString(), versions: listPolicyVersions(requestedId).length }), 25000);

      const cleanup = () => {
        closed = true;
        unsubscribes.forEach((u) => u());
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {}
      };
      unsubscribe = cleanup;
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
