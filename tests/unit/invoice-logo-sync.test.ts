import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { PUT as putInvoiceSettings, POST as postInvoiceSettings } from '@/app/api/seller/invoice-settings/route';
import {
  buildInvoicePdfBuffer,
  buildManifestSlipPdfBuffer,
} from '@/lib/storage/invoice-manifest-storage';
import { getBuyerInvoiceBrandingConfig } from '@/lib/data/invoice-settings-service';

describe('Universal Tenant Logo Sync (Sidebar, Invoice, Shipping Label, Footer)', () => {
  const testStoreId = `logo_sync_test_${Date.now().toString(36)}`;
  const testLogoUrl = 'https://example.com/store-assets/tenant/logos/logo-v2.jpg';

  beforeAll(() => {
    expect(typeof putInvoiceSettings).toBe('function');
    expect(typeof postInvoiceSettings).toBe('function');
  });

  it('PUT /api/seller/invoice-settings persists logoUrl without 405 Method Not Allowed', async () => {
    const req = new NextRequest(`http://localhost:3000/api/seller/invoice-settings?storeId=${testStoreId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: testStoreId,
        storeDisplayName: 'Tenant Beta Store',
        legalBusinessName: 'Tenant Beta Pvt Ltd',
        gstin: '27ABCDE1234F1Z5',
        logoUrl: testLogoUrl,
        showLogoOnInvoice: true,
        showStoreLogoOnLabel: true,
      }),
    });
    const res = await putInvoiceSettings(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.state.logoUrl).toBe(testLogoUrl);
    expect(getBuyerInvoiceBrandingConfig(testStoreId).logoUrl).toBe(testLogoUrl);
  });

  it('POST /api/seller/invoice-settings save_config keeps tenant isolation intact', async () => {
    const otherStoreId = `other_${testStoreId}`;
    const req = new NextRequest(`http://localhost:3000/api/seller/invoice-settings?storeId=${otherStoreId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_config',
        storeId: otherStoreId,
        storeDisplayName: 'Other Tenant',
        logoUrl: 'https://example.com/other/logo.png',
      }),
    });
    const res = await postInvoiceSettings(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.state.logoUrl).toBe('https://example.com/other/logo.png');
    expect(getBuyerInvoiceBrandingConfig(testStoreId).logoUrl).toBe(testLogoUrl);
  });

  it('Invoice and Shipping Manifest PDFs embed tenant branding & logo URL without hardcoded fallbacks', () => {
    const invBuf = buildInvoicePdfBuffer(
      {
        invoiceNumber: 'INV-9001',
        invoiceGeneratedAt: '2026-12-30T10:00:00.000Z',
        orderId: 'ord_1',
        orderNumber: 'ORD-1',
        placedAt: '2026-12-30T10:00:00.000Z',
        storeId: testStoreId,
        storeName: 'Tenant Beta Store',
        buyer: { name: 'Buyer One', email: 'b@example.com', phone: '9999999999' },
        address: {
          recipientName: 'Buyer One',
          phone: '9999999999',
          lines: ['12 Main St'],
          city: 'Darbhanga',
          state: 'Bihar',
          postalCode: '846004',
          country: 'India',
        },
        items: [{ title: 'Silk Kurta', quantity: 1, price: 427, amount: 427 }],
        subtotal: 427,
        discount: 0,
        promoCode: '',
        paymentMethod: 'PREPAID',
        paymentStatus: 'paid',
        total: 427,
        currency: 'INR',
        awb: 'AWB123',
        status: 'confirmed',
        fulfillmentStatus: 'pending',
      },
      {
        legalBusinessName: 'Tenant Beta Pvt Ltd',
        gstin: '27ABCDE1234F1Z5',
        pan: 'ABCDE1234F',
        defaultHsnCode: '6204',
        logoUrl: testLogoUrl,
        showLogoOnInvoice: true,
        footerNotes: 'Thank you for shopping at Tenant Beta!',
        authorizedSignatory: 'Beta Signatory',
      }
    );
    const invStr = invBuf.toString('utf8');
    expect(invStr).toContain('Tenant Beta Pvt Ltd');
    expect(invStr).toContain('27ABCDE1234F1Z5');
    expect(invStr).toContain('HSN 6204');
    expect(invStr).toContain(testLogoUrl);
    expect(invStr).toContain('Beta Signatory');

    const slipBuf = buildManifestSlipPdfBuffer(
      {
        orderId: 'ord_1',
        orderNumber: 'ORD-1',
        storeId: testStoreId,
        carrier: 'Delhivery',
        awb: 'AWB123',
        customerName: 'Buyer One',
        address: { addressLine1: '12 Main St', city: 'Darbhanga', state: 'Bihar', postalCode: '846004' },
        items: [{ title: 'Silk Kurta', quantity: 1 }],
        totalAmount: 427,
        paymentMethod: 'PREPAID',
      },
      {
        legalBusinessName: 'Tenant Beta Pvt Ltd',
        warehouseDispatchAddress: 'Darbhanga Hub, Bihar 846004',
        logoUrl: testLogoUrl,
        showStoreLogoOnLabel: true,
        fragileWarningBadge: true,
        customLabelFooter: 'Handle with care',
        labelSize: 'A5_HALF',
      }
    );
    const slipStr = slipBuf.toString('utf8');
    expect(slipStr).toContain('A5_HALF');
    expect(slipStr).toContain('Darbhanga Hub');
    expect(slipStr).toContain('FRAGILE');
    expect(slipStr).toContain(testLogoUrl);
  });

  it('static dashboards, settings hub & orders print modal wire dynamic tenant logo with zero hardcoded SellerHub/ArtisanCrafts leaks', () => {
    const platformTheme = fs.readFileSync(path.resolve(process.cwd(), 'public/static/platform_theme.js'), 'utf8');
    const sellerDash = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_dashboard.html'), 'utf8');
    const settingsHub = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_settings_hub.js'), 'utf8');
    const sellerOrders = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_orders.html'), 'utf8');

    expect(platformTheme).toContain('unified-sidebar-store-logo-img');
    expect(platformTheme).toContain('syncSellerSidebarBranding');
    expect(platformTheme).toContain('sovereign_branding_sync_ts');

    expect(sellerDash).toContain('sidebar-store-logo-img');
    expect(sellerDash).toContain('syncSellerSidebarBranding');

    expect(settingsHub).toContain('broadcastSellerBrandingLogo');
    expect(settingsHub).not.toContain("'SellerHub Enterprises'");

    expect(sellerOrders).toContain('/api/seller/invoice-settings?storeId=');
    const printPreviewStart = sellerOrders.indexOf('function renderPrintPreviewContent()');
    const printPreviewEnd = sellerOrders.indexOf('// Download & Export Handlers', printPreviewStart);
    const printPreviewBody = sellerOrders.slice(printPreviewStart, printPreviewEnd);
    expect(printPreviewBody).not.toContain('Moradabad Crafts Corridor');
    expect(printPreviewBody).not.toContain('27AABCU9603R1ZM');
    expect(printPreviewBody).not.toContain('Priya Sharma');
    expect(printPreviewBody).toContain('invLogoHtml');
    expect(printPreviewBody).toContain('lblLogoHtml');
    expect(printPreviewBody).toContain('sigHtml');
  });

  it('stitch-designs mirrors stay byte-synced with public/static edits', () => {
    const files = [
      'platform_theme.js',
      'seller_dashboard.html',
      'seller_settings_hub.js',
      'seller_orders.html',
    ];
    for (const f of files) {
      const a = fs.readFileSync(path.resolve(process.cwd(), 'public/static', f));
      const b = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs', f));
      expect(a.equals(b)).toBe(true);
    }
  });
});
