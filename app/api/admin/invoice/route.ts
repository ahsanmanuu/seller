import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  resolveStoreNameMap,
  storeNameFor,
  buildInvoice,
  resolveAdminInvoiceTarget,
} from '@/lib/data/invoice-service';
import { persistOrderInvoiceToSupabase } from '@/lib/storage/invoice-manifest-storage';

export const dynamic = 'force-dynamic';

// GET /api/admin/invoice?orderId= — SuperAdmin invoice generation for any order or plan subscription.
export async function GET(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const ref = String(new URL(request.url).searchParams.get('orderId') || '').trim();
    if (!ref) return NextResponse.json({ success: false, error: 'orderId is required' }, { status: 400 });
    const order = await resolveAdminInvoiceTarget(ref);
    if (!order) return NextResponse.json({ success: false, error: 'Order or subscription not found' }, { status: 404 });
    const names = await resolveStoreNameMap();
    const { invoice, pdfUrl } = await persistOrderInvoiceToSupabase(order, storeNameFor(names, order)).catch(() => ({
      invoice: buildInvoice(order, storeNameFor(names, order)),
      pdfUrl: undefined,
    }));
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
