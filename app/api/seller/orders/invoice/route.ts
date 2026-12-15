import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { ordersService } from '@/lib/data/orders';
import { buildInvoice, resolveStoreNameMap, storeNameFor } from '@/lib/data/invoice-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest): string {
  const explicit = extractStoreIdFromRequest(request);
  if (explicit && explicit !== 'store_artisan_01') return explicit;
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) return normalizeTenantStoreId(cookieStore);
  return explicit || 'artisancrafts';
}

// GET /api/seller/orders/invoice?orderId=&storeId= — auto-generated invoice
// for the seller's own order (same builder as buyer/admin).
export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const ref = String(new URL(request.url).searchParams.get('orderId') || '').trim();
    if (!ref) return NextResponse.json({ success: false, error: 'orderId is required' }, { status: 400 });
    const orders = (await ordersService.list().catch(() => [] as any[])) as any[];
    const order = orders.find(
      (o) => (o.id === ref || o.orderNumber === ref) && isTenantMatch(String(o.storeId || ''), storeId)
    );
    if (!order) return NextResponse.json({ success: false, error: 'Order not found for this store' }, { status: 404 });
    const names = await resolveStoreNameMap();
    return NextResponse.json(
      { success: true, invoice: buildInvoice(order, storeNameFor(names, order)) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to generate invoice' }, { status: 500 });
  }
}
