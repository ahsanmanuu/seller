import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { ordersService } from '@/lib/data/orders';
import { resolveStoreNameMap, storeNameFor, buildInvoice } from '@/lib/data/invoice-service';
import { persistOrderInvoiceToSupabase } from '@/lib/storage/invoice-manifest-storage';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest): { storeId: string; forbidden?: boolean } {
  const explicit = extractStoreIdFromRequest(request);
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    const normalizedCookie = normalizeTenantStoreId(cookieStore);
    if (explicit && explicit !== 'store_artisan_01' && !isTenantMatch(explicit, normalizedCookie)) {
      return { storeId: normalizedCookie, forbidden: true };
    }
    return { storeId: normalizedCookie };
  }
  if (explicit && explicit !== 'store_artisan_01') return { storeId: explicit };
  return { storeId: explicit || 'artisancrafts' };
}

// GET /api/seller/orders/invoice?orderId=&storeId= — auto-generated invoice
// for the seller's own order (same builder as buyer/admin).
export async function GET(request: NextRequest) {
  try {
    // Ensure local data is hydrated from Supabase after Render sleep/restart
    await ensureHydratedFromSupabase(false);

    const { storeId, forbidden } = resolveTargetStoreId(request);
    if (forbidden) {
      return NextResponse.json({ success: false, error: 'Forbidden: cannot access another store invoice' }, { status: 403 });
    }
    const ref = String(new URL(request.url).searchParams.get('orderId') || '').trim();
    if (!ref) return NextResponse.json({ success: false, error: 'orderId is required' }, { status: 400 });
    const orders = (await ordersService.list().catch(() => [] as any[])) as any[];
    const order = orders.find(
      (o) => (o.id === ref || o.orderNumber === ref) && isTenantMatch(String(o.storeId || ''), storeId)
    );
    if (!order) return NextResponse.json({ success: false, error: 'Order not found for this store' }, { status: 404 });
    const names = await resolveStoreNameMap();
    const { invoice, pdfUrl } = await persistOrderInvoiceToSupabase(order, storeNameFor(names, order));
    const wantsPdf = new URL(request.url).searchParams.get('format') === 'pdf';
    if (wantsPdf && pdfUrl) {
      return NextResponse.redirect(new URL(pdfUrl, request.url));
    }
    return NextResponse.json(
      { success: true, invoice, ...(pdfUrl ? { pdfUrl } : {}) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to generate invoice' }, { status: 500 });
  }
}
