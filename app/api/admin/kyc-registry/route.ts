import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { getKycRegistry } from '@/lib/data/admin-overview-service';

export const dynamic = 'force-dynamic';

// GET /api/admin/kyc-registry
// Per-store KYC verification registry: uploaded-document detection
// (Aadhaar/PAN/Cheque/GST/Shop Licence), KYC + bank status, readiness.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const data = await getKycRegistry();
    return NextResponse.json({ success: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load KYC registry' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
