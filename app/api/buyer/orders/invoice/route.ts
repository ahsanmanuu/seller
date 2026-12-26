import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { ordersService } from '@/lib/data/orders';
import { resolveStoreNameMap, storeNameFor, buildInvoice } from '@/lib/data/invoice-service';
import { persistOrderInvoiceToSupabase } from '@/lib/storage/invoice-manifest-storage';

export const dynamic = 'force-dynamic';

// GET /api/buyer/orders/invoice?orderId=&email= (Bearer optional)
// Auto-generated invoice for the buyer's own order (seller/admin mapped
// via the same builder on their surfaces).
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    let email = String(searchParams.get('email') || '').trim().toLowerCase();
    const authHeader = request.headers.get('authorization') || '';
    const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
    const verified = (bearer ? verifyBuyerToken(bearer) : null) || (cookieToken ? verifyBuyerToken(cookieToken) : null);
    if (verified?.email) email = verified.email.toLowerCase();
    const ref = String(searchParams.get('orderId') || searchParams.get('order') || '').trim();
    if (!email || !ref) {
      return NextResponse.json({ success: false, error: 'Email and orderId are required' }, { status: 400 });
    }
    const orders = (await ordersService.list().catch(() => [] as any[])) as any[];
    const order = orders.find((o) => {
      if (o.id !== ref && o.orderNumber !== ref) return false;
      const orderEmail = String(
        o.email || o.customerEmail || o.customer?.email || o.shippingAddress?.email || ''
      ).trim().toLowerCase();
      return Boolean(orderEmail) && orderEmail === email;
    });
    if (!order) return NextResponse.json({ success: false, error: 'Order not found for this buyer' }, { status: 404 });
    const names = await resolveStoreNameMap();
    const { invoice, pdfUrl } = await persistOrderInvoiceToSupabase(order, storeNameFor(names, order));
    const wantsPdf = searchParams.get('format') === 'pdf';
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
