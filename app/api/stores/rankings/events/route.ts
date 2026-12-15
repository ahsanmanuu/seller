import { NextRequest } from 'next/server';
import { getStoreRankings } from '@/lib/data/store-ranking-service';

export const dynamic = 'force-dynamic';

// Silent realtime for rankings: scores are computed live from orders/catalog,
// so push a fresh payload whenever the fingerprint changes (checked every 15s)
// plus heartbeats. Clients keep their existing polling as fallback.
export async function GET(request: NextRequest) {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  let lastSignature = '';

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
      const signatureOf = (rankings: Array<{ slug: string; rank: number; metrics: { popularityScore: number; likes: number } }>) =>
        rankings.map((s) => `${s.slug}:${s.rank}:${s.metrics.popularityScore}:${s.metrics.likes}`).join('|');

      const check = async (force: boolean) => {
        try {
          const sp = request.nextUrl.searchParams;
          const result = await getStoreRankings({
            category: sp.get('category') || 'all',
            sort: sp.get('sort') || 'rank',
            search: sp.get('search') || '',
          });
          const signature = signatureOf(result.rankings);
          if (force || signature !== lastSignature) {
            lastSignature = signature;
            send('hub', { success: true, ...result });
          } else {
            send('heartbeat', { at: new Date().toISOString() });
          }
        } catch {
          send('heartbeat', { at: new Date().toISOString() });
        }
      };

      void check(true);
      timer = setInterval(() => void check(false), 15000);

      const cleanup = () => {
        closed = true;
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {}
      };
      request.signal.addEventListener('abort', cleanup, { once: true });
    },
    cancel() {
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
