/**
 * Edge Function: offline-sync
 * Server-side mirror of client sync_engine conflict resolution for offline-first clients.
 */
import { ingestData } from './ingestData.js';

export default async function offlineSync(req: Request): Promise<Response> {
  const { clientId, baseVersion, mutations } = await req.json();
  const result = await ingestData({
    source: 'transactions',
    data: (mutations || []).map((m: any) => ({ ...m.payload }))
  } as any);
  return new Response(JSON.stringify({ applied: result.inserted, errors: result.errors }), {
    status: result.success ? 200 : 400,
    headers: { 'content-type': 'application/json' }
  });
}