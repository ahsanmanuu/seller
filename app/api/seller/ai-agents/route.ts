import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  getAiAgentsHub,
  updateAiGlobalSettings,
  upsertAiProviderConnection,
  deleteAiProviderConnection,
  testAiProviderConnection,
  upsertAiAgentConfig,
  deleteAiAgentConfig,
  runAiSwarmAnalysis,
  decideAiApprovalItem,
  resolveAiCriticalIssue,
  syncAiAgentsToSellerPublishedStores,
  autoHealthCheckAiAgents,
  dispatchSupervisorCommandOrA2A,
} from '@/lib/data/ai-agents-service';

export const dynamic = 'force-dynamic';

function resolveStore(request: NextRequest, bodyStoreId?: string): string {
  const raw =
    bodyStoreId ||
    extractStoreIdFromRequest(request) ||
    resolveAuthenticatedSellerStoreId(request) ||
    'artisancrafts';
  return normalizeTenantStoreId(raw, 'artisancrafts');
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveStore(request);
    const hub = await getAiAgentsHub(storeId);
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load AI Agents Hub' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveStore(request, body.storeId);
    const action = String(body.action || 'save_global');

    if (action === 'save_global') {
      const { syncedSlugs } = await updateAiGlobalSettings(storeId, body);
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    if (action === 'upsert_provider') {
      const { provider, syncedSlugs } = await upsertAiProviderConnection(storeId, body.provider || body);
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, provider, syncedSlugs, ...hub });
    }

    if (action === 'delete_provider') {
      await deleteAiProviderConnection(storeId, String(body.providerId || ''));
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, ...hub });
    }

    if (action === 'test_provider') {
      const testResult = await testAiProviderConnection(storeId, String(body.providerId || ''));
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, testResult, ...hub });
    }

    if (action === 'upsert_agent') {
      const { agent, syncedSlugs } = await upsertAiAgentConfig(storeId, body.agent || body);
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, agent, syncedSlugs, ...hub });
    }

    if (action === 'delete_agent') {
      await deleteAiAgentConfig(storeId, String(body.agentId || ''));
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, ...hub });
    }

    if (action === 'run_swarm') {
      const runResult = await runAiSwarmAnalysis(storeId, body.agentId ? String(body.agentId) : undefined);
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, runResult, ...hub });
    }

    if (action === 'decide_approval') {
      const decision = String(body.decision || 'APPROVE').toUpperCase() === 'REJECT' ? 'REJECT' : 'APPROVE';
      const { item } = await decideAiApprovalItem(storeId, String(body.approvalId || ''), decision);
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, item, ...hub });
    }

    if (action === 'resolve_issue') {
      await resolveAiCriticalIssue(storeId, String(body.issueId || ''));
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, ...hub });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncAiAgentsToSellerPublishedStores(storeId);
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    if (action === 'health_check') {
      const health = await autoHealthCheckAiAgents(storeId);
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, health, ...hub });
    }

    if (action === 'supervisor_command') {
      const cmdResult = await dispatchSupervisorCommandOrA2A(storeId, {
        fromAgentId: body.fromAgentId ? String(body.fromAgentId) : 'agent_supervisor',
        targetAgentId: String(body.targetAgentId || 'ALL'),
        commandType: body.commandType || 'SUPERVISE',
        controlAction: body.controlAction || 'NONE',
        message: String(body.message || 'Supervisor telemetry check'),
      });
      const hub = await getAiAgentsHub(storeId);
      return NextResponse.json({ success: true, cmdResult, ...hub });
    }

    return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'AI Agents action failed' }, { status: 400 });
  }
}
