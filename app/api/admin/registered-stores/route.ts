import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getRegisteredStores } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/registered-stores?from=YYYY-MM-DD&to=YYYY-MM-DD
// Membership-centric store registry: plan/start/expiry/remaining/retention,
// sales + earnings in window, times-taken estimate, suggested actions.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const sp = request.nextUrl.searchParams;
    const now = new Date();
    let to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let from = new Date(0);
    const fromParam = String(sp.get('from') || '').trim();
    const toParam = String(sp.get('to') || '').trim();
    if (fromParam) {
      const d = new Date(`${fromParam}T00:00:00`);
      if (!Number.isNaN(d.getTime())) from = d;
    }
    if (toParam) {
      const d = new Date(`${toParam}T23:59:59.999`);
      if (!Number.isNaN(d.getTime())) to = d;
    }
    if (from > to) [from, to] = [to, from];
    const data = await getRegisteredStores(from, to);
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load registered stores' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
