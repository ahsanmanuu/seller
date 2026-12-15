import { NextRequest, NextResponse } from 'next/server';
import { getBuyerInvoiceBrandingConfig } from '@/lib/data/invoice-settings-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const config = getBuyerInvoiceBrandingConfig(storeId);
    return NextResponse.json({ success: true, ...config });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load buyer invoice branding' },
      { status: 500 }
    );
  }
}
