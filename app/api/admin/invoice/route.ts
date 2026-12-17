import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { ordersService } from '@/lib/data/orders';
import { resolveStoreNameMap, storeNameFor, buildInvoice } from '@/lib/data/invoice-service';
import { persistOrderInvoiceToSupabase } from '@/lib/storage/invoice-manifest-storage';

export const dynamic = 'force-dynamic';

function adminGate(request: NextRequest): NextResponse | null {
  const configured = String(process.env.ADMIN_API_TOKEN || '').trim();
  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { success: false, error: 'Admin API is disabled until ADMIN_API_TOKEN is configured', code: 'ADMIN_NOT_CONFIGURED' },
        { status: 503 }
      );
    }
    return null;
  }
  const headerToken = String(request.headers.get('x-admin-token') || '').trim();
  const authHeader = String(request.headers.get('authorization') || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const provided = headerToken || bearerToken;
  const a = Buffer.from(configured);
  const b = Buffer.from(provided);
  if (!provided || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json(
      { success: false, error: 'Admin authentication required', code: 'ADMIN_UNAUTHORIZED' },
      { status: 401 }
    );
  }
  return null;
}

// GET /api/admin/invoice?orderId= — SuperAdmin invoice generation for any order.
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const ref = String(new URL(request.url).searchParams.get('orderId') || '').trim();
    if (!ref) return NextResponse.json({ success: false, error: 'orderId is required' }, { status: 400 });
    const orders = (await ordersService.list().catch(() => [] as any[])) as any[];
    const order = orders.find((o) => o.id === ref || o.orderNumber === ref);
    if (!order) return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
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
