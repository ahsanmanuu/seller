import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildInventorySettingsCsv,
  buildInventorySettingsPdfBuffer,
  buildInventorySettingsXlsxBuffer,
  deleteInventoryTemplate,
  getInventorySettingsHub,
  resetInventoryTemplates,
  saveInventoryTemplate,
  updateInventorySettingsConfiguration,
  writeInventorySettingsToPublishedDir,
  getBuyerInventoryPolicy,
  getAdminInventoryOverview,
} from '@/lib/data/inventory-settings-service';

describe('Seller Store Settings -> Inventory Settings (WMS, Free ERP/SMTP/MCP & Custom Templates)', () => {
  it('loads free ERP/Sheet/SMTP/MCP providers with home/signup links, masks secrets, and isolates per storeId', async () => {
    const storeA = `inv_a_${Date.now()}`;
    const storeB = `inv_b_${Date.now()}`;

    await updateInventorySettingsConfiguration(storeA, {
      lowStockThreshold: 12,
      criticalStockThreshold: 3,
      stockLockDurationMinutes: 20,
      skuPrefix: 'ROY-26-',
      barcodeFormat: 'EAN13',
      warehouseLocation: 'Mumbai Bhiwandi Hub',
      syncProviderId: 'google_sheets_free',
      smtp: {
        activeProviderId: 'brevo_free',
        enableSmtpOverride: true,
        smtpHost: 'smtp-relay.brevo.com',
        smtpPort: 587,
        smtpUser: 'stock@storea.in',
        smtpPass: 'inv-secret-pass-4321',
      },
      apiMcp: {
        enableApiMcpOverride: true,
        whatsappProviderId: 'whatsapp_mcp',
        whatsappAccessToken: 'EAAG-inv-secret-2222',
        whatsappMcpEndpoint: 'https://mcp.sellerhub.in/inventory/storea',
      },
    });

    const hubA = await getInventorySettingsHub(storeA);
    const hubB = await getInventorySettingsHub(storeB);

    expect(hubA.providers.length).toBeGreaterThanOrEqual(10);
    expect(hubA.providers.every((p) => p.is100PercentFree && p.homeUrl.startsWith('https://') && p.signupUrl.startsWith('https://'))).toBe(true);
    expect(hubA.state.lowStockThreshold).toBe(12);
    expect(hubA.state.barcodeFormat).toBe('EAN13');
    expect(hubA.state.syncProviderId).toBe('google_sheets_free');
    expect(hubA.state.smtp.hasPassword).toBe(true);
    expect((hubA.state.smtp as any).smtpPass).toBeUndefined();
    expect(hubA.state.apiMcp.hasWhatsappToken).toBe(true);
    expect((hubA.state.apiMcp as any).whatsappAccessToken).toBeUndefined();

    // Store B remains isolated
    expect(hubB.state.lowStockThreshold).toBe(5);
    expect(hubB.state.syncProviderId).toBe('sellerhub_native');
  });

  it('creates, edits, deletes custom inventory templates, resets defaults, and syncs to published stores', async () => {
    const storeId = `inv_pub_${Date.now()}`;
    await updateInventorySettingsConfiguration(storeId, {
      smtp: { smtpPass: 'inv-secret-pass', smtpUser: 'stock@brand.in', enableSmtpOverride: true },
    });

    const created = await saveInventoryTemplate(storeId, {
      eventId: 'custom_festive_restock',
      label: 'Festive Restock Alert',
      isCustom: true,
      headerImageUrl: 'https://example.com/restock.jpg',
      whatsappFormat: 'MEDIA_HEADER',
      whatsappTemplate: 'Restocked {{product_name}} ({{sku}}) at {{store_name}}!',
      emailFormat: 'STOCK_TABLE',
      emailSubject: 'Restocked: {{product_name}}',
    });

    expect(created.template.isCustom).toBe(true);
    expect(created.template.whatsappFormat).toBe('MEDIA_HEADER');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-inv-pub-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'settings.json'), JSON.stringify({ storeId }, null, 2), 'utf-8');
      writeInventorySettingsToPublishedDir(storeId, tmpDir);

      const invJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'inventory-settings.json'), 'utf-8'));
      const settingsJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'settings.json'), 'utf-8'));

      expect(invJson.smtp.smtpPass).toBeUndefined();
      expect(invJson.templates.find((t: any) => t.eventId === 'custom_festive_restock').label).toBe('Festive Restock Alert');
      expect(settingsJson.inventory.storeId).toBe(storeId);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const del = await deleteInventoryTemplate(storeId, 'custom_festive_restock');
    expect(del.deleted).toBe(true);

    const reset = await resetInventoryTemplates(storeId);
    expect(reset.templates.length).toBeGreaterThanOrEqual(5);
  });

  it('exports CSV, XLSX, and PDF inventory settings reports', async () => {
    const storeId = `inv_exp_${Date.now()}`;
    const hub = await getInventorySettingsHub(storeId);
    const csv = buildInventorySettingsCsv(hub);
    const xlsx = buildInventorySettingsXlsxBuffer(hub);
    const pdf = buildInventorySettingsPdfBuffer(hub);

    expect(csv).toContain('Merchant Low Stock Warning');
    expect(xlsx.subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(pdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('wires Store Settings Inventory UI and publishStorefront hook cleanly', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    const publishTs = fs.readFileSync(
      path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'),
      'utf-8'
    );

    expect(settingsHubJs).toContain('loadInventorySettingsHub');
    expect(settingsHubJs).toContain('/api/seller/inventory-settings');
    expect(settingsHubJs).toContain('inv-free-providers-grid');
    expect(settingsHubJs).toContain('inv-live-preview-stage');
    expect(settingsHubJs).toContain('saveInventoryTemplateHub');
    expect(publishTs).toContain('writeInventorySettingsToPublishedDir');
  });

  it('maps inventory settings across Seller Store, Seller Builder, Buyer stock policy, and Admin oversight', async () => {
    const storeId = `inv_map_${Date.now()}`;
    await updateInventorySettingsConfiguration(storeId, {
      lowStockThreshold: 8,
      allowBackorders: false,
      autoHideOutOfStock: true,
      enableBackInStockNotify: true,
      stockLockDurationMinutes: 25,
    });

    const outOfStock = getBuyerInventoryPolicy(storeId, 0);
    expect(outOfStock.canPurchase).toBe(false);
    expect(outOfStock.stockLabel).toBe('Out of Stock');
    expect(outOfStock.enableBackInStockNotify).toBe(true);

    const lowStock = getBuyerInventoryPolicy(storeId, 5);
    expect(lowStock.canPurchase).toBe(true);
    expect(lowStock.stockLabel).toBe('Only 5 left in stock');

    const adminOverview = await getAdminInventoryOverview();
    expect(adminOverview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(adminOverview.stores.some((s) => s.storeId === storeId && s.autoHideOutOfStock)).toBe(true);

    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'buyer', 'inventory', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'inventory', 'route.ts'))).toBe(true);
  });
});
