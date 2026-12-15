import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getAgentLoadOverview } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/agent-load
// Per-store AI agent load: category status columns, per-agent
// requests/responses/errors, seller contacts, platform load share.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const data = await getAgentLoadOverview();
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load agent load' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
