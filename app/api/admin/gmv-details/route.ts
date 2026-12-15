import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getAdminGmvDetails } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/gmv-details?from=YYYY-MM-DD&to=YYYY-MM-DD
// Store-wise earnings (sum of order totals in range) mapped with store,
// owner, KYC, membership and contact details. Read-only.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const sp = request.nextUrl.searchParams;
    const now = new Date();
    let to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let from = new Date(to.getTime() - 29 * 86400000);
    from.setHours(0, 0, 0, 0);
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
    const maxSpan = 366 * 86400000;
    if (to.getTime() - from.getTime() > maxSpan) from = new Date(to.getTime() - maxSpan);
    const details = await getAdminGmvDetails(from, to);
    return NextResponse.json(
      { success: true, ...details },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load GMV details' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
