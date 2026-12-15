import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getAdminStoresOverview } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/stores-overview — per-store admin dossier list (owner, contact,
// location, KYC/bank, documents, membership dates, account status).
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const data = await getAdminStoresOverview();
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load stores overview' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
