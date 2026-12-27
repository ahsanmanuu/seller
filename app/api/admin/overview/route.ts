import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getAdminOverview } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/overview — read-only SuperAdmin KPI aggregation
// (stores, KYC/banking, membership/renewals, tickets/live-chat, growth, warranties).
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const overview = await getAdminOverview();
    return NextResponse.json(
      { success: true, overview },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('[api/admin/overview] failed:', err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to load admin overview',
        code: 'OVERVIEW_LOAD_ERROR',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
