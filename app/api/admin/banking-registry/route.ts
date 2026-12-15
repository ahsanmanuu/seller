import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getBankingRegistry } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/banking-registry
// Per-store banking verification: bank status, UPI status, cancelled-cheque
// + GST/licence uploads, KYC status, readiness.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const data = await getBankingRegistry();
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load banking registry' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
