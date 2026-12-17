import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  findWarranty,
  listAllWarranties,
  resolveWarrantyClaim,
  withStatus,
} from '@/lib/data/warranty-service';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';

export const dynamic = 'force-dynamic';

const adminGate = requireAdminApiGate;

// GET /api/admin/warranties — all stores' vault records + claims.
// POST /api/admin/warranties {action:'resolve_claim', warrantyId, claimId, resolution, status}
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  await ensureHydratedFromSupabase().catch(() => false);
  const warranties = listAllWarranties();
  return NextResponse.json(
    { success: true, count: warranties.length, warranties },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    if (String(body.action || '') !== 'resolve_claim') {
      return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
    }
    const warrantyId = String(body.warrantyId || '');
    if (!findWarranty(warrantyId)) {
      return NextResponse.json({ success: false, error: 'Warranty not found' }, { status: 404 });
    }
    const updated = resolveWarrantyClaim(warrantyId, String(body.claimId || ''), {
      resolution: String(body.resolution || ''),
      status: body.status === 'CLOSED' ? 'CLOSED' : 'RESOLVED',
      resolvedBy: String(body.resolvedBy || 'SellerHub Admin'),
    });
    return NextResponse.json({ success: true, warranty: withStatus(updated) });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to resolve claim' }, { status: 400 });
  }
}
