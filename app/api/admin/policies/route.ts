import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { listAllPolicyOverviews, listPolicyVersions, policyService } from '@/lib/data/policy-service';
import { getPolicyAcceptanceStats } from '@/lib/data/policy-acceptances';

export const dynamic = 'force-dynamic';

const adminGate = requireAdminApiGate;

// GET /api/admin/policies — per-store policy status overviews (no content/PII).
// ?storeId= returns that store's full hub + versions + acceptance stats (admin-gated).
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const storeId = request.nextUrl.searchParams.get('storeId') || '';
    if (storeId) {
      const hub = await policyService.get(storeId);
      return NextResponse.json({
        success: true,
        storeId,
        data: hub,
        versions: listPolicyVersions(storeId),
        acceptances: getPolicyAcceptanceStats(storeId),
      });
    }
    const stores = await listAllPolicyOverviews();
    return NextResponse.json({
      success: true,
      stores,
      totals: {
        storeCount: stores.length,
        draftSections: stores.reduce(
          (n, s) => n + Object.values(s.statuses).filter((v) => v === 'draft').length,
          0
        ),
        totalVersions: stores.reduce((n, s) => n + s.versions, 0),
        customSections: stores.reduce((n, s) => n + s.customSections, 0),
      },
    });
  } catch (err: any) {
    console.error('[GET /api/admin/policies] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load policy overview' }, { status: 500 });
  }
}
