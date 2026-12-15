import { NextRequest, NextResponse } from 'next/server';
import { getBuyerSecurityPolicy } from '@/lib/data/security-settings-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const policy = getBuyerSecurityPolicy(storeId);
    return NextResponse.json({ success: true, ...policy });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load buyer security policy' },
      { status: 500 }
    );
  }
}
