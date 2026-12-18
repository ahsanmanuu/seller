import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  resolveStoreNameMap,
  storeNameFor,
  buildInvoice,
  resolveAdminInvoiceTarget,
} from '@/lib/data/invoice-service';
import { persistOrderInvoiceToSupabase } from '@/lib/storage/invoice-manifest-storage';
import { listAllKycRecords } from '@/lib/data/kyc-service';
import { sendReminderEmail } from '@/lib/data/notification-service';
import { normalizeTenantStoreId, getTenantStoreAliases } from '@/lib/security/tenant';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// POST /api/admin/invoice/dispatch  { orderId, storeId?, note?, email? }
// SuperAdmin: build an order's or plan subscription's invoice, persist it (PDF), and email it to the
// store owner (seller) with the invoice PDF link + summary. Reuses the existing
// invoice builder, Supabase persistence and notification email pipeline.
export async function POST(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const ref = String(body.orderId || '').trim();
    if (!ref) {
      return NextResponse.json({ success: false, error: 'orderId is required' }, { status: 400 });
    }
    const order = await resolveAdminInvoiceTarget(ref);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order or subscription not found' }, { status: 404 });
    }

    const names = await resolveStoreNameMap();
    const storeName = storeNameFor(names, order);
    const { invoice, pdfUrl } = await persistOrderInvoiceToSupabase(order, storeName).catch(() => ({
      invoice: buildInvoice(order, storeName),
      pdfUrl: undefined,
    }));

    // Resolve the seller (store owner) email: explicit override → KYC owner → Store / StoreSettings / order buyer.
    const storeId = normalizeTenantStoreId(
      String(body.storeId || order.storeId || (invoice as any).storeId || '')
    );
    let sellerEmail = String(body.email || '').trim();
    if (!sellerEmail) {
      const kycs = (await listAllKycRecords().catch(() => [] as any[])) as any[];
      const aliases = new Set(getTenantStoreAliases(storeId).map((a) => a.toLowerCase()));
      const kyc = kycs.find((k) => aliases.has(String(k.storeId || '').toLowerCase()));
      sellerEmail = String(kyc?.owner?.email || '').trim();
    }
    if (!sellerEmail) {
      const aliases = getTenantStoreAliases(storeId);
      const dbStore = await prisma.store
        .findFirst({ where: { OR: [{ id: { in: aliases } }, { slug: { in: aliases } }] }, select: { ownerEmail: true } })
        .catch(() => null);
      sellerEmail = String(dbStore?.ownerEmail || '').trim();
    }
    if (!sellerEmail) {
      const aliases = getTenantStoreAliases(storeId);
      const dbSet = await prisma.storeSettings
        .findFirst({ where: { storeId: { in: aliases } }, select: { email: true } })
        .catch(() => null);
      sellerEmail = String(dbSet?.email || '').trim();
    }
    if (!sellerEmail) {
      return NextResponse.json(
        { success: false, error: 'No seller email on file for this store — add it under KYC or pass email' },
        { status: 400 }
      );
    }

    const note = String(body.note || '').trim();
    const formattedTotal = (Number(invoice.total || 0) / 100).toFixed(2);
    const text =
      `Invoice ${invoice.invoiceNumber} for ${invoice.orderNumber} — ${storeName}.\n` +
      `Total: INR ${formattedTotal} · ${invoice.paymentStatus || '—'} · ${invoice.paymentMethod || '—'}\n` +
      (pdfUrl ? `Invoice PDF: ${pdfUrl}\n` : '') +
      (note ? `\nNote from Super Admin: ${note}\n` : '') +
      `\nThis invoice was dispatched by the SellerHub Super Admin console.`;

    const res = await sendReminderEmail(storeId || 'artisancrafts', {
      to: sellerEmail,
      subject: `Invoice ${invoice.invoiceNumber} — ${storeName}`,
      text,
    });

    return NextResponse.json(
      {
        success: true,
        sent: res.success,
        provider: res.provider,
        mode: res.mode,
        previewUrl: res.previewUrl,
        pdfUrl: pdfUrl || null,
        invoiceNumber: invoice.invoiceNumber,
        sellerEmail,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to dispatch invoice' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}