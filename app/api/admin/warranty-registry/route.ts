import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getWarrantyRegistry } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/warranty-registry
// Per-store warranty load: registrations, product/expiry, service claims
// (requested/resolved/pending), seller + warranty-holder contacts.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const data = await getWarrantyRegistry();
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load warranty registry' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
