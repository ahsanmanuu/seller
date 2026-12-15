import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  getAdminInvoiceSettingsOverview,
  getBuyerInvoiceBrandingConfig,
  getInvoiceSettingsHub,
  syncInvoiceSettingsToSellerPublishedStores,
  updateInvoiceSettingsConfiguration,
  createInvoiceOrDispatchRecord,
  updateInvoiceOrDispatchRecord,
  deleteInvoiceOrDispatchRecord,
  dispatchInvoiceRecord,
  autoDispatchPendingRecords,
  recordInvoiceAssetUpload,
  writeInvoiceSettingsToPublishedDir,
  buildInvoiceSettingsCsv,
  buildInvoiceSettingsXlsxBuffer,
  buildInvoiceSettingsPdfBuffer,
} from '@/lib/data/invoice-settings-service';

const ROOT_DIR = process.cwd();
const TEST_STORE_ID = 'test-invoice-store-alpha';
const TEST_STORE_B = 'test-invoice-store-beta';

describe('Seller Invoice & Dispatch Settings Hub', () => {
  beforeEach(() => {
    const file = path.join(ROOT_DIR, 'data', 'seller-invoice-settings.json');
    if (fs.existsSync(file)) {
      try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
        delete raw[TEST_STORE_ID];
        delete raw[TEST_STORE_B];
        fs.writeFileSync(file, JSON.stringify(raw, null, 2));
      } catch {
        // ignore parse cleanup
      }
    }
  });

  it('updates invoice & shipping label configuration with strict tenant isolation', async () => {
    await updateInvoiceSettingsConfiguration(TEST_STORE_ID, {
      legalBusinessName: 'Alpha Heritage Crafts Pvt Ltd',
      gstin: '27AABCU9603R1ZM',
      logoUrl: 'https://cdn.example.com/alpha-logo.png',
      registeredAddress: '42 Craft Plaza, Mumbai, MH 400001',
      invoicePrefix: 'ALPH-',
      labelSize: 'A5_HALF',
      autoDispatchEnabled: true,
      autoDispatchCourier: 'delhivery',
      showBarcodeOnLabel: true,
      showCodAmountOnLabel: true,
      showStoreLogoOnLabel: true,
    });

    await updateInvoiceSettingsConfiguration(TEST_STORE_B, {
      legalBusinessName: 'Beta Tech Labs',
      gstin: '29AABCT1111R1Z2',
      invoicePrefix: 'BETA-',
      labelSize: '4x6_THERMAL',
    });

    const hubA = await getInvoiceSettingsHub(TEST_STORE_ID);
    const hubB = await getInvoiceSettingsHub(TEST_STORE_B);

    expect(hubA.state.legalBusinessName).toBe('Alpha Heritage Crafts Pvt Ltd');
    expect(hubA.state.gstin).toBe('27AABCU9603R1ZM');
    expect(hubA.state.invoicePrefix).toBe('ALPH-');
    expect(hubA.state.labelSize).toBe('A5_HALF');
    expect(hubA.state.autoDispatchEnabled).toBe(true);
    expect(hubA.state.autoDispatchCourier).toBe('delhivery');

    expect(hubB.state.legalBusinessName).toBe('Beta Tech Labs');
    expect(hubB.state.invoicePrefix).toBe('BETA-');
    expect(hubB.state.labelSize).toBe('4x6_THERMAL');
    expect(hubA.kpis.totalInvoicesGenerated).toBeGreaterThanOrEqual(0);
  });

  it('supports create, update, single dispatch, auto-dispatch pending, and delete for invoice records', async () => {
    await updateInvoiceSettingsConfiguration(TEST_STORE_ID, {
      autoDispatchCourier: 'bluedart',
    });

    const created1 = await createInvoiceOrDispatchRecord(TEST_STORE_ID, {
      orderId: 'ORD-9101',
      customerName: 'Aarav Mehta',
      customerAddress: 'Bengaluru, KA',
      totalAmountInr: 2450,
      paymentMode: 'PREPAID',
      dispatchStatus: 'PENDING_DISPATCH',
    });

    const created2 = await createInvoiceOrDispatchRecord(TEST_STORE_ID, {
      orderId: 'ORD-9102',
      customerName: 'Priya Nair',
      customerAddress: 'Kochi, KL',
      totalAmountInr: 1899,
      paymentMode: 'COD',
      dispatchStatus: 'PENDING_DISPATCH',
    });

    expect(created1.record.invoiceNumber).toContain('INV-');
    expect(created1.record.dispatchStatus).toBe('PENDING_DISPATCH');

    const updated = await updateInvoiceOrDispatchRecord(TEST_STORE_ID, created1.record.id, {
      customerAddress: 'Pune, MH',
      totalAmountInr: 2600,
    });
    expect(updated.record.customerAddress).toBe('Pune, MH');
    expect(updated.record.totalAmountInr).toBe(2600);

    const dispatchedSingle = await dispatchInvoiceRecord(TEST_STORE_ID, created1.record.id, 'shiprocket');
    expect(dispatchedSingle.record.dispatchStatus).toBe('DISPATCHED');
    expect(dispatchedSingle.record.courierName).toBe('shiprocket');
    expect(dispatchedSingle.record.awbNumber).toContain('AWB');

    const autoResult = await autoDispatchPendingRecords(TEST_STORE_ID);
    expect(autoResult.dispatchedCount).toBeGreaterThanOrEqual(1);
    expect(autoResult.courier).toBe('bluedart');

    const hubAfter = await getInvoiceSettingsHub(TEST_STORE_ID);
    expect(hubAfter.kpis.dispatchedCount).toBeGreaterThanOrEqual(2);
    expect(hubAfter.kpis.pendingDispatchCount).toBe(0);

    const del = await deleteInvoiceOrDispatchRecord(TEST_STORE_ID, created2.record.id);
    expect(del.deleted).toBe(true);
  });

  it('writes invoice-settings.json and updates settings.json in published storefront directory', async () => {
    await updateInvoiceSettingsConfiguration(TEST_STORE_ID, {
      legalBusinessName: 'Published Craft Studio',
      gstin: '07AABCP1234R1Z5',
      invoicePrefix: 'PUB-',
      footerNotes: 'Thank you for supporting independent artisans.',
    });

    const tempOutDir = path.join(ROOT_DIR, 'data', 'temp-test-published-invoice');
    fs.mkdirSync(path.join(tempOutDir, 'data'), { recursive: true });
    fs.writeFileSync(path.join(tempOutDir, 'data', 'settings.json'), JSON.stringify({ storeName: 'Test Store' }));

    try {
      writeInvoiceSettingsToPublishedDir(TEST_STORE_ID, tempOutDir);

      const invPath = path.join(tempOutDir, 'data', 'invoice-settings.json');
      const settingsPath = path.join(tempOutDir, 'data', 'settings.json');

      expect(fs.existsSync(invPath)).toBe(true);
      const writtenInv = JSON.parse(fs.readFileSync(invPath, 'utf-8'));
      expect(writtenInv.legalBusinessName).toBe('Published Craft Studio');
      expect(writtenInv.invoicePrefix).toBe('PUB-');

      const writtenSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      expect(writtenSettings.invoice.gstin).toBe('07AABCP1234R1Z5');
    } finally {
      fs.rmSync(tempOutDir, { recursive: true, force: true });
    }
  });

  it('generates valid CSV, XLSX (PK zip), and PDF (%PDF-) export buffers', async () => {
    await updateInvoiceSettingsConfiguration(TEST_STORE_ID, {
      legalBusinessName: 'Export Ready Enterprises',
    });
    await createInvoiceOrDispatchRecord(TEST_STORE_ID, {
      orderId: 'ORD-EXP-1',
      customerName: 'Rohan Sharma',
      customerAddress: 'Delhi, DL',
      totalAmountInr: 3200,
    });

    const hub = await getInvoiceSettingsHub(TEST_STORE_ID);
    const csv = buildInvoiceSettingsCsv(hub);
    expect(csv).toContain('Invoice No');
    expect(csv).toContain('Rohan Sharma');

    const xlsx = buildInvoiceSettingsXlsxBuffer(hub);
    expect(Buffer.isBuffer(xlsx)).toBe(true);
    expect(xlsx.subarray(0, 2).toString('utf-8')).toBe('PK');

    const pdf = buildInvoiceSettingsPdfBuffer(hub);
    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('records lossless logo and signature uploads with compression stats and tenant isolation', async () => {
    await recordInvoiceAssetUpload(TEST_STORE_ID, {
      assetRole: 'logo',
      url: '/uploads/test-invoice-store-alpha/logos/brand-logo.webp',
      fileName: 'brand-logo.webp',
      mimeType: 'image/webp',
      originalSizeKb: 240,
      compressedSizeKb: 96,
      savedPercent: 60,
      lossless: true,
    });

    await recordInvoiceAssetUpload(TEST_STORE_ID, {
      assetRole: 'signature',
      url: '/uploads/test-invoice-store-alpha/logos/sign.png',
      fileName: 'sign.png',
      mimeType: 'image/png',
      originalSizeKb: 80,
      compressedSizeKb: 42,
      savedPercent: 47.5,
      lossless: true,
    });

    const hubA = await getInvoiceSettingsHub(TEST_STORE_ID);
    const hubB = await getInvoiceSettingsHub(TEST_STORE_B);

    expect(hubA.state.logoUrl).toBe('/uploads/test-invoice-store-alpha/logos/brand-logo.webp');
    expect(hubA.state.logoCompression?.lossless).toBe(true);
    expect(hubA.state.logoCompression?.savedPercent).toBe(60);
    expect(hubA.state.signatureImageUrl).toBe('/uploads/test-invoice-store-alpha/logos/sign.png');
    expect(hubA.state.signatureCompression?.compressedSizeKb).toBe(42);
    expect(hubB.state.logoUrl).toBe('');
  });

  it('wires invoice settings UI hub, lossless upload, change alerts, and publish hook cleanly', () => {
    const hubJs = fs.readFileSync(path.join(ROOT_DIR, 'public', 'static', 'seller_settings_hub.js'), 'utf-8');
    const publishTs = fs.readFileSync(path.join(ROOT_DIR, 'lib', 'generator', 'publish.ts'), 'utf-8');
    const uploadRouteExists = fs.existsSync(path.join(ROOT_DIR, 'app', 'api', 'seller', 'invoice-settings', 'upload', 'route.ts'));

    expect(uploadRouteExists).toBe(true);
    expect(hubJs).toContain('loadInvoiceSettingsHub');
    expect(hubJs).toContain('/api/seller/invoice-settings');
    expect(hubJs).toContain('/api/seller/invoice-settings/upload');
    expect(hubJs).toContain('compressInvoiceImageLossless');
    expect(hubJs).toContain('uploadInvoiceAssetFile');
    expect(hubJs).toContain('inv-change-alert-banner');
    expect(hubJs).toContain('showInvoiceAlert');
    expect(hubJs).toContain('inv-live-preview-stage');
    expect(hubJs).toContain('autoDispatchPendingHub');
    expect(publishTs).toContain('writeInvoiceSettingsToPublishedDir');
  });

  it('maps invoice settings across Seller Store, Seller Builder, Buyer branding, and Admin oversight', async () => {
    await updateInvoiceSettingsConfiguration(TEST_STORE_ID, {
      legalBusinessName: 'Alpha Mapped Crafts LLP',
      gstin: '27AABCU9603R1ZM',
      invoicePrefix: 'MAP-',
      invoiceTheme: 'LUXE_EDITORIAL',
      accentColor: '#0f766e',
    });

    const bpDir = path.join(ROOT_DIR, 'data', 'blueprints');
    if (!fs.existsSync(bpDir)) fs.mkdirSync(bpDir, { recursive: true });
    const bpPath = path.join(bpDir, `${TEST_STORE_ID}.json`);
    fs.writeFileSync(bpPath, JSON.stringify({ storeId: TEST_STORE_ID, sections: [] }, null, 2), 'utf-8');
    try {
      await syncInvoiceSettingsToSellerPublishedStores(TEST_STORE_ID);
      const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
      expect(bp.invoice?.storeId).toBe(TEST_STORE_ID);
      expect(bp.invoice?.invoicePrefix).toBe('MAP-');
      expect(bp.invoice?.invoiceTheme).toBe('LUXE_EDITORIAL');
    } finally {
      if (fs.existsSync(bpPath)) fs.unlinkSync(bpPath);
    }

    const buyerBranding = getBuyerInvoiceBrandingConfig(TEST_STORE_ID);
    expect(buyerBranding.storeId).toBe(TEST_STORE_ID);
    expect(buyerBranding.legalBusinessName).toBe('Alpha Mapped Crafts LLP');
    expect(buyerBranding.invoicePrefix).toBe('MAP-');

    const overview = await getAdminInvoiceSettingsOverview();
    expect(overview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(overview.stores.some((s) => s.storeId === TEST_STORE_ID)).toBe(true);

    expect(
      fs.existsSync(path.join(ROOT_DIR, 'app', 'api', 'buyer', 'invoice-settings', 'route.ts'))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(ROOT_DIR, 'app', 'api', 'admin', 'invoice-settings', 'route.ts'))
    ).toBe(true);
  });
});
