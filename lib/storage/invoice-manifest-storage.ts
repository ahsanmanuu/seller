import crypto from 'crypto';
import { buildInvoice, type InvoiceData } from '@/lib/data/invoice-service';
import {
  BUCKET_DOCUMENTS,
  isSupabaseConfigured,
  supabaseAdmin,
  uploadStoreMedia,
} from '@/lib/storage/supabase-storage';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { safeSupabaseUpsert } from '@/lib/geo/persist-location';

function pdfEscape(str: string): string {
  return String(str || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a valid, deterministic single-page PDF document buffer from text lines.
 * Zero external dependencies so it works reliably on Render & serverless runtimes.
 */
export function buildSimplePdfBuffer(title: string, lines: string[]): Buffer {
  const safeLines = [title, '------------------------------------------------------------------------', ...lines].slice(0, 56);
  const commands: string[] = ['BT', '/F1 10 Tf', '42 792 Td', '13 TL'];
  safeLines.forEach((line, idx) => {
    const clean = pdfEscape(line).slice(0, 95);
    if (idx === 0) {
      commands.push(`/F1 13 Tf (${clean}) Tj /F1 9.5 Tf`);
    } else {
      commands.push(`T* (${clean}) Tj`);
    }
  });
  commands.push('ET');
  const streamContent = commands.join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export interface PdfInvoiceBranding {
  legalBusinessName?: string;
  storeDisplayName?: string;
  logoUrl?: string;
  gstin?: string;
  pan?: string;
  defaultHsnCode?: string;
  registeredAddress?: string;
  warehouseDispatchAddress?: string;
  supportPhone?: string;
  supportEmail?: string;
  footerNotes?: string;
  authorizedSignatory?: string;
  customLabelFooter?: string;
  labelSize?: string;
  fragileWarningBadge?: boolean;
  showLogoOnInvoice?: boolean;
  showStoreLogoOnLabel?: boolean;
}

export function buildInvoicePdfBuffer(invoice: InvoiceData, branding?: PdfInvoiceBranding): Buffer {
  const entityName = branding?.legalBusinessName || branding?.storeDisplayName || invoice.storeName;
  const gstLine = branding?.gstin
    ? `GSTIN: ${branding.gstin}${branding?.pan ? `   PAN: ${branding.pan}` : ''}`
    : branding?.pan
      ? `PAN: ${branding.pan}`
      : 'GSTIN: Unregistered';
  const lines: string[] = [
    `Invoice Number: ${invoice.invoiceNumber}    Date: ${(invoice.invoiceGeneratedAt || invoice.placedAt || '').slice(0, 10)}`,
    `Order Number:   ${invoice.orderNumber}      Store: ${entityName} (${invoice.storeId})`,
    gstLine,
    ...(branding?.registeredAddress ? [`Bill From:      ${branding.registeredAddress}`] : []),
    ...(branding?.supportEmail || branding?.supportPhone
      ? [`Contact:        ${[branding?.supportEmail, branding?.supportPhone].filter(Boolean).join(' | ')}`]
      : []),
    ...(branding?.logoUrl && branding?.showLogoOnInvoice !== false
      ? [`Store Logo:     ${branding.logoUrl}`]
      : []),
    `Status:         ${invoice.status} / ${invoice.paymentStatus} (${invoice.paymentMethod})`,
    `AWB / Tracking: ${invoice.awb || 'PENDING'}`,
    '',
    `Bill To: ${invoice.buyer.name || 'Customer'} (${invoice.buyer.email || '-'})`,
    `Phone:   ${invoice.buyer.phone || invoice.address.phone || '-'}`,
    `Address: ${[...invoice.address.lines, invoice.address.city, invoice.address.state, invoice.address.postalCode, invoice.address.country].filter(Boolean).join(', ')}`,
    '',
    'Line Items:',
    ...invoice.items.map(
      (it, i) => `  ${i + 1}. ${it.title}${branding?.defaultHsnCode ? ` [HSN ${branding.defaultHsnCode}]` : ''}  x${it.quantity}  @ INR ${it.price.toFixed(2)}  = INR ${it.amount.toFixed(2)}`
    ),
    '',
    `Subtotal:  INR ${invoice.subtotal.toFixed(2)}`,
    `Discount: -INR ${invoice.discount.toFixed(2)} ${invoice.promoCode ? `(${invoice.promoCode})` : ''}`,
    `Total:     INR ${invoice.total.toFixed(2)} ${invoice.currency}`,
    '',
    `Authorized Signatory: ${branding?.authorizedSignatory || 'Authorized Signatory'}`,
    ...(branding?.footerNotes ? [branding.footerNotes] : []),
    'Generated by SellerHub Commerce Engine',
  ];
  return buildSimplePdfBuffer(`TAX INVOICE - ${entityName}`, lines);
}

export interface ManifestSlipInput {
  orderId: string;
  orderNumber: string;
  storeId: string;
  storeName?: string;
  carrier?: string;
  awb?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  address?: Record<string, any>;
  items?: Array<{ title?: string; name?: string; quantity?: number; price?: number }>;
  totalAmount?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  slipType?: string;
}

export function buildManifestSlipPdfBuffer(input: ManifestSlipInput, branding?: PdfInvoiceBranding): Buffer {
  const addr = input.address || {};
  const entityName = branding?.legalBusinessName || branding?.storeDisplayName || input.storeName || input.storeId;
  const lines: string[] = [
    `Slip Type:      ${input.slipType || 'DISPATCH_MANIFEST'}${branding?.labelSize ? ` (${branding.labelSize})` : ''}`,
    `Order Number:   ${input.orderNumber}  (ID: ${input.orderId})`,
    `Store:          ${entityName} (${input.storeId})`,
    ...(branding?.gstin ? [`GSTIN:          ${branding.gstin}`] : []),
    ...(branding?.warehouseDispatchAddress ? [`Return Address: ${branding.warehouseDispatchAddress}`] : []),
    ...(branding?.logoUrl && branding?.showStoreLogoOnLabel !== false
      ? [`Label Logo:     ${branding.logoUrl}`]
      : []),
    `Carrier:        ${input.carrier || 'BlueDart Air'}`,
    `AWB / Tracking: ${input.awb || 'PENDING'}`,
    `Payment Mode:   ${input.paymentMethod || 'PREPAID'} (${input.paymentStatus || 'PAID'})`,
    `Collect COD:    ${String(input.paymentMethod || '').toUpperCase() === 'COD' ? `INR ${Number(input.totalAmount || 0).toFixed(2)}` : 'INR 0.00 (PREPAID)'}`,
    ...(branding?.fragileWarningBadge ? ['*** FRAGILE — HANDLE WITH CARE ***'] : []),
    '',
    `Recipient: ${input.customerName || addr.recipientName || 'Customer'}`,
    `Phone:     ${input.customerPhone || addr.phone || '-'}`,
    `Ship To:   ${[addr.addressLine1 || addr.street, addr.addressLine2, addr.city, addr.state, addr.postalCode || addr.pincode, addr.country || 'India'].filter(Boolean).join(', ')}`,
    '',
    'Package Contents:',
    ...(input.items || []).map(
      (it, i) => `  ${i + 1}. ${it.title || it.name || 'Item'}  x${it.quantity || 1}`
    ),
    ...(branding?.customLabelFooter ? ['', branding.customLabelFooter] : []),
    '',
    `Generated At: ${new Date().toISOString()}`,
  ];
  return buildSimplePdfBuffer(`SHIPPING MANIFEST SLIP - ${input.orderNumber}`, lines);
}

async function resolveSupabaseStoreFkId(rawStoreId: string): Promise<string> {
  const clean = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  if (clean === 'artisancrafts') return 'store_artisan_01';
  if (!supabaseAdmin) return clean;
  try {
    const { data } = await supabaseAdmin
      .from('stores')
      .select('id')
      .or(`id.eq.${clean},slug.eq.${clean}`)
      .limit(1)
      .maybeSingle();
    if (data?.id) return String(data.id);
  } catch {}
  return clean;
}

/**
 * Generates and persists a GST invoice PDF + DB row (`order_invoices`) in Supabase.
 */
export async function persistOrderInvoiceToSupabase(
  order: any,
  storeName?: string
): Promise<{ invoice: InvoiceData; pdfUrl?: string; storagePath?: string }> {
  const invoice = buildInvoice(order, storeName);
  const storeId = normalizeTenantStoreId(order?.storeId || invoice.storeId, 'artisancrafts');
  const orderId = String(order?.id || invoice.orderId);
  const orderNumber = String(order?.orderNumber || invoice.orderNumber || orderId);
  const safeOrderNum = orderNumber.replace(/[^a-zA-Z0-9._-]/g, '_');

  let pdfUrl: string | undefined;
  let storagePath: string | undefined;

  try {
    let branding: PdfInvoiceBranding | undefined;
    try {
      const { getInvoiceSettingsHub } = await import('@/lib/data/invoice-settings-service');
      const hub = await getInvoiceSettingsHub(storeId);
      branding = hub?.state;
    } catch {}
    const pdfBuf = buildInvoicePdfBuffer(invoice, branding);
    const up = await uploadStoreMedia({
      storeId,
      assetType: 'invoices',
      fileName: `${safeOrderNum}_invoice.pdf`,
      fileBuffer: pdfBuf,
      mimeType: 'application/pdf',
      ownerRole: 'SELLER',
      metadata: {
        orderId,
        orderNumber,
        invoiceNumber: invoice.invoiceNumber,
        customerEmail: invoice.buyer.email,
      },
    });
    if (up.success) {
      pdfUrl = up.url || up.publicUrl;
      storagePath = up.storagePath;
    }
  } catch (err) {
    console.warn('[InvoiceStorage] PDF upload warning:', err);
  }

  if (isSupabaseConfigured() && supabaseAdmin && orderId) {
    try {
      const total = Number(invoice.total || 0);
      const taxable = Math.round((total / 1.18) * 100) / 100;
      const totalTax = Math.round((total - taxable) * 100) / 100;
      const cgst = Math.round((totalTax / 2) * 100) / 100;
      const sgst = Math.round((totalTax - cgst) * 100) / 100;

      const sbStoreId = await resolveSupabaseStoreFkId(storeId);
      const irnHash = crypto
        .createHash('sha256')
        .update(`${orderId}:${invoice.invoiceNumber}:${total}`)
        .digest('hex');
      const coreRow: Record<string, any> = {
        id: `inv_${orderId}`,
        order_id: orderId,
        store_id: sbStoreId,
        invoice_number: invoice.invoiceNumber,
        irn_hash: irnHash,
        signed_qr_code: `SELLERHUB:INV:${invoice.invoiceNumber}:${irnHash.slice(0, 16)}`,
        taxable_amount: taxable,
        cgst_amount: cgst,
        sgst_amount: sgst,
        igst_amount: 0,
        total_tax: totalTax,
        total_amount: total,
        pdf_storage_url: pdfUrl || `/api/seller/orders/invoice?orderId=${encodeURIComponent(orderId)}&storeId=${encodeURIComponent(storeId)}`,
        invoice_date: invoice.invoiceGeneratedAt || new Date().toISOString(),
      };

      await safeSupabaseUpsert('order_invoices', coreRow, 'id');
    } catch (err) {
      console.warn('[InvoiceStorage] Supabase order_invoices error:', err);
    }
  }

  return { invoice, pdfUrl, storagePath };
}

/**
 * Generates and persists a shipping manifest slip PDF to `order-documents` + tracking event in Supabase.
 */
export async function persistManifestSlipToSupabase(input: ManifestSlipInput): Promise<{
  success: boolean;
  manifestUrl?: string;
  storagePath?: string;
  slipId?: string;
}> {
  const storeId = normalizeTenantStoreId(input.storeId, 'artisancrafts');
  const orderId = String(input.orderId);
  const orderNumber = String(input.orderNumber || orderId);
  const safeOrderNum = orderNumber.replace(/[^a-zA-Z0-9._-]/g, '_');
  const safeAwb = String(input.awb || 'PENDING').replace(/[^a-zA-Z0-9._-]/g, '_');
  const slipType = input.slipType || 'DISPATCH_MANIFEST';
  const slipId = `slip_${orderId}_${safeAwb}`;

  let manifestUrl: string | undefined;
  let storagePath: string | undefined;

  try {
    let branding: PdfInvoiceBranding | undefined;
    try {
      const { getInvoiceSettingsHub } = await import('@/lib/data/invoice-settings-service');
      const hub = await getInvoiceSettingsHub(storeId);
      branding = hub?.state;
    } catch {}
    const pdfBuf = buildManifestSlipPdfBuffer(input, branding);
    const up = await uploadStoreMedia({
      storeId,
      assetType: 'manifests',
      fileName: `${safeOrderNum}-${safeAwb}-manifest.pdf`,
      fileBuffer: pdfBuf,
      mimeType: 'application/pdf',
      ownerRole: 'SELLER',
      metadata: {
        orderId,
        orderNumber,
        carrier: input.carrier || 'BlueDart Air',
        awb: input.awb || 'PENDING',
        slipType,
      },
    });
    if (up.success) {
      manifestUrl = up.url || up.publicUrl;
      storagePath = up.storagePath;
    }
  } catch (err) {
    console.warn('[ManifestStorage] PDF upload warning:', err);
  }

  if (isSupabaseConfigured() && supabaseAdmin && orderId) {
    const fkStoreId = await resolveSupabaseStoreFkId(storeId);
    try {
      await safeSupabaseUpsert(
        'order_tracking_events',
        {
          id: slipId,
          order_id: orderId,
          store_id: fkStoreId,
          status: slipType,
          location: input.address?.city ? `${input.address.city}, ${input.address.state || ''}`.trim() : 'Dispatch Hub',
          description: `Manifest generated (${input.carrier || 'BlueDart Air'} · AWB ${input.awb || 'PENDING'})${manifestUrl ? ` · ${manifestUrl}` : ''}`,
        },
        'id'
      );
    } catch {}

    try {
      await safeSupabaseUpsert(
        'order_manifests',
        {
          id: slipId,
          order_id: orderId,
          order_number: orderNumber,
          store_id: fkStoreId,
          carrier: input.carrier || 'BlueDart Air',
          awb_number: input.awb || 'PENDING',
          slip_type: slipType,
          storage_bucket: BUCKET_DOCUMENTS,
          storage_path: storagePath || `${storeId}/manifests/${safeOrderNum}-${safeAwb}-manifest.pdf`,
          storage_url: manifestUrl || '',
          metadata: {
            customerName: input.customerName,
            totalAmount: input.totalAmount,
            paymentMethod: input.paymentMethod,
          },
          updated_at: new Date().toISOString(),
        },
        'order_id,slip_type'
      );
    } catch {}
  }

  return { success: Boolean(manifestUrl), manifestUrl, storagePath, slipId };
}
