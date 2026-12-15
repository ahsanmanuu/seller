/**
 * Edge Function: flow-runner
 * Executes a named store automation flow by trigger type or flowId.
 *
 * Request body:
 *   { storeId: string, flowId?: string, triggerType?: string, payload: object }
 *
 * Called by:
 *   - Supabase scheduled cron (cron_schedule trigger)
 *   - Internal webhook dispatch
 *   - POST /api/flows/:storeId/:flowId/test
 */

import { StoreFlowService } from '../services/storeFlowService.js';
import { logger } from '../observability/logger.js';

export interface FlowRunnerRequest {
  storeId: string;
  flowId?: string;
  triggerType?: string;
  payload?: Record<string, any>;
}

export async function runFlowEdgeFunction(input: FlowRunnerRequest): Promise<{
  success: boolean;
  executed: { flowId: string; ok: boolean; errors?: string[]; reason?: string }[];
  triggeredAt: string;
}> {
  const { storeId, flowId, triggerType, payload = {} } = input;

  if (!storeId) {
    throw new Error('storeId is required');
  }

  const triggeredAt = new Date().toISOString();
  const executed: { flowId: string; ok: boolean; errors?: string[]; reason?: string }[] = [];

  if (flowId) {
    // Single-flow execution (test/replay mode)
    const result = await StoreFlowService.executeFlow(flowId, storeId, payload);
    executed.push({ flowId, ...result });
  } else if (triggerType) {
    // Evaluate all flows matching the trigger type
    const flows = await StoreFlowService.listFlows(storeId);
    const matching = flows.filter(
      f => f.triggerType === triggerType && f.isActive
    );

    for (const flow of matching) {
      const result = await StoreFlowService.executeFlow(flow.id, storeId, payload);
      executed.push({ flowId: flow.id, ...result });
    }
  } else {
    throw new Error('Either flowId or triggerType must be provided');
  }

  logger.info('flow-runner: execution complete', { storeId, executed: executed.length, triggeredAt });

  return { success: true, executed, triggeredAt };
}

/** HTTP handler (Express-compatible, also works as an edge function entry point) */
export default async function flowRunner(req: any): Promise<any> {
  try {
    let body: FlowRunnerRequest;
    if (typeof req.json === 'function') {
      // Edge function / fetch API
      body = await req.json();
    } else {
      body = req.body;
    }

    const result = await runFlowEdgeFunction(body);

    const responseBody = JSON.stringify(result);
    if (typeof Response !== 'undefined') {
      return new Response(responseBody, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return result;
  } catch (err: any) {
    logger.error('flow-runner: unhandled error', { error: err?.message });
    const responseBody = JSON.stringify({ success: false, error: err?.message || 'Internal error' });
    if (typeof Response !== 'undefined') {
      return new Response(responseBody, {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }
    throw err;
  }
}
