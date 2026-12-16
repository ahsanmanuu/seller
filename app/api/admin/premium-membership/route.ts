import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getPremiumMembership } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/premium-membership
// Membership registry: plan/start/expiry, subscription count, derived
// payment status (OK/Pending/Fail/None from the membership lifecycle).
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const fresh = request.nextUrl.searchParams.get('fresh') === '1';
    const data = await getPremiumMembership(fresh);
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load premium membership registry' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
