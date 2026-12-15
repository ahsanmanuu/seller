import { NextRequest, NextResponse } from 'next/server';
import { getBuyerSupportWidgetConfig } from '@/lib/data/support-settings-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const widget = getBuyerSupportWidgetConfig(storeId);
    return NextResponse.json({ success: true, ...widget });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load buyer support config' }, { status: 500 });
  }
}
