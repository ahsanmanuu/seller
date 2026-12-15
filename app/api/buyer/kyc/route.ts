import { NextRequest, NextResponse } from 'next/server';
import { getBuyerStoreKycTrustBadge } from '@/lib/data/kyc-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const badge = getBuyerStoreKycTrustBadge(storeId);
    return NextResponse.json({ success: true, ...badge });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load buyer KYC trust badge' },
      { status: 500 }
    );
  }
}
