import { NextRequest, NextResponse } from 'next/server';
import {
  autoHealthCheckAiAgents,
  decideAiApprovalItem,
  dispatchSupervisorCommandOrA2A,
  getAdminAiAgentsOverview,
  getAiAgentsHub,
  syncAiAgentsToSellerPublishedStores,
  updateAiGlobalSettings,
} from '@/lib/data/ai-agents-service';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = request.nextUrl.searchParams.get('storeId');
    if (storeId) {
      const hub = await getAiAgentsHub(normalizeTenantStoreId(storeId));
      return NextResponse.json({ success: true, ...hub });
    }
    const overview = await getAdminAiAgentsOverview();
    return NextResponse.json({ success: true, ...overview });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin AI agents fetch failed' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(String(body.storeId || 'artisancrafts'));
    const action = String(body.action || 'sync_published').trim();

    if (action === 'run_health_check') {
      const health = await autoHealthCheckAiAgents(storeId);
      return NextResponse.json({ success: true, ...health });
    }
    if (action === 'update_global') {
      const res = await updateAiGlobalSettings(storeId, body);
      return NextResponse.json({ success: true, ...res });
    }
    if (action === 'supervisor_command') {
      const res = await dispatchSupervisorCommandOrA2A(storeId, body);
      return NextResponse.json({ success: true, ...res });
    }
    if (action === 'decide_approval') {
      const res = await decideAiApprovalItem(
        storeId,
        String(body.approvalId || ''),
        body.decision === 'REJECT' ? 'REJECT' : 'APPROVE'
      );
      return NextResponse.json({ success: true, ...res });
    }

    const syncedSlugs = await syncAiAgentsToSellerPublishedStores(storeId);
    const hub = await getAiAgentsHub(storeId);
    return NextResponse.json({ success: true, syncedSlugs, ...hub });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin AI agents update failed' },
      { status: 400 }
    );
  }
}
