/**
 * Edge Function: sync-runner
 * Runs idempotent sync mutations against the store data store.
 * Called via POST /api/v1/sync/run or POST /api/editor/[storeId]/sync.
 */
import { ingestData } from './ingestData.js';

export default async function syncRunner(req: Request): Promise<Response> {
  const { clientId, baseVersion, mutations } = await req.json();
  const result = await ingestData({
    source: 'transactions',
    data: (mutations || []).map((m: any) => ({ ...m.payload, version: m.version, entity: m.entity }))
  } as any);
  return new Response(JSON.stringify({ applied: result.inserted, errors: result.errors }), {
    status: result.success ? 200 : 400,
    headers: { 'content-type': 'application/json' }
  });
}