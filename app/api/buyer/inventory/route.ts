import { NextRequest, NextResponse } from 'next/server';
import { getBuyerInventoryPolicy } from '@/lib/data/inventory-settings-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const stockParam = request.nextUrl.searchParams.get('stock');
    const stockQty = stockParam !== null ? Number(stockParam) : undefined;
    const policy = getBuyerInventoryPolicy(storeId, stockQty);
    return NextResponse.json({ success: true, ...policy });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load buyer inventory policy' }, { status: 500 });
  }
}
