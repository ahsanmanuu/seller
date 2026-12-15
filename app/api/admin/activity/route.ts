import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getAdminActivity } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/activity — live-ish platform activity feed + user/transaction
// aggregates + trending products (orders, registrations, feedback, complaints,
// cancellations, deliveries, payment issues), mapped seller ↔ buyer ↔ admin.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const data = await getAdminActivity();
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load activity' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
