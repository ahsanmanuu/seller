import fs from 'fs';
import os from 'os';
import path from 'path';
import AdmZip from 'adm-zip';
import { describe, it, expect } from 'vitest';
import {
  buildPaymentGatewaysCsv,
  buildPaymentGatewaysExcelBuffer,
  buildPaymentGatewaysPdfBuffer,
  configurePaymentGateway,
  createBuyerPaymentIntent,
  getAdminPaymentGatewaysOverview,
  getBuyerCheckoutPaymentOptions,
  getPaymentGatewaysHub,
  syncPaymentGatewaysToSellerPublishedStores,
  testPaymentGatewayConnection,
  writePaymentGatewaysToPublishedDir,
} from '../../lib/data/payment-gateways-service';

describe('Seller Store Settings -> Free India Payment Gateways (API/MCP + Published Sync)', () => {
  it('provisions India free payment gateways with official signup URLs and isolates per storeId', async () => {
    const ts = Date.now();
    const storeA = `pg_iso_a_${ts}`;
    const storeB = `pg_iso_b_${ts}`;

    const hubA = await getPaymentGatewaysHub(storeA);
    expect(hubA.gateways.length).toBeGreaterThanOrEqual(9);
    expect(
      hubA.gateways.every(
        (g) => g.homeUrl.startsWith('https://') && g.signupUrl.startsWith('https://')
      )
    ).toBe(true);

    const ids = hubA.gateways.map((g) => g.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'direct_upi',
        'razorpay',
        'cashfree',
        'phonepe',
        'paytm',
        'payu',
        'instamojo',
        'easebuzz',
        'cod',
      ])
    );

    const res = await configurePaymentGateway(storeA, {
      gatewayId: 'cashfree',
      enabled: true,
      mode: 'LIVE',
      merchantKey: 'cf_live_key_123456789',
      merchantSecret: 'cf_secret_abcdef',
    });

    expect(res.gateway.enabled).toBe(true);
    expect(res.gateway.connectionStatus).toBe('CONNECTED');
    expect(res.gateway.merchantKeyMasked).toContain('•••');
    expect(res.gateway.merchantKeyMasked).not.toContain('123456789');

    const tested = await testPaymentGatewayConnection(storeA, 'razorpay');
    expect(tested.gateway.lastTestedAt).toBeTruthy();

    const hubB = await getPaymentGatewaysHub(storeB);
    const cashfreeB = hubB.gateways.find((g) => g.id === 'cashfree');
    expect(cashfreeB?.enabled).toBe(false);
    expect(cashfreeB?.merchantKeyMasked).toBeUndefined();
  });

  it('writes public-safe payment-gateways.json for published and future publishing stores', async () => {
    const storeId = `pg_pub_${Date.now()}`;
    await configurePaymentGateway(storeId, {
      gatewayId: 'phonepe',
      enabled: true,
      mode: 'LIVE',
      merchantKey: 'ppe_secret_998877',
    });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-pg-pub-'));
    try {
      writePaymentGatewaysToPublishedDir(storeId, tmpDir);
      const outPath = path.join(tmpDir, 'data', 'payment-gateways.json');
      expect(fs.existsSync(outPath)).toBe(true);
      const parsed = JSON.parse(fs.readFileSync(outPath, 'utf-8'));
      expect(parsed.storeId).toBe(storeId);
      expect(parsed.enabledGateways.some((g: any) => g.id === 'phonepe')).toBe(true);
      expect(JSON.stringify(parsed)).not.toContain('ppe_secret_998877');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('generates valid Excel (.xlsx), PDF (.pdf), and formula-safe CSV exports', async () => {
    const storeId = `pg_exp_${Date.now()}`;
    await configurePaymentGateway(storeId, {
      gatewayId: 'razorpay',
      mcpEndpoint: '=CMD("bad")',
    });
    const hub = await getPaymentGatewaysHub(storeId);

    const xlsxBuf = buildPaymentGatewaysExcelBuffer(hub);
    const zip = new AdmZip(xlsxBuf);
    const entries = zip.getEntries().map((e) => e.entryName);
    expect(entries).toContain('xl/workbook.xml');
    expect(entries).toContain('xl/worksheets/sheet1.xml');

    const pdfBuf = buildPaymentGatewaysPdfBuffer(hub);
    const pdfText = pdfBuf.toString('utf-8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);
    expect(pdfText).toContain('Razorpay');

    const csv = buildPaymentGatewaysCsv(hub);
    expect(csv).toContain(`"'=CMD(""bad"")"`);
  });

  it('wires Store Settings Payment Gateways UI and publishStorefront hook cleanly', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    const publishTs = fs.readFileSync(
      path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'),
      'utf-8'
    );
    const platformThemeJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'platform_theme.js'),
      'utf-8'
    );
    const dashboardHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_dashboard.html'),
      'utf-8'
    );
    const paymentsHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_payments.html'),
      'utf-8'
    );

    expect(settingsHubJs).toContain('loadPaymentGatewaysHub');
    expect(settingsHubJs).toContain('/api/seller/payments/gateways');
    expect(settingsHubJs).toContain('Signup / Home');
    expect(settingsHubJs).toContain('pg-ed-signup-link');
    expect(settingsHubJs).toContain('lg:left-64 xl:left-72');
    expect(publishTs).toContain('writePaymentGatewaysToPublishedDir');
    expect(platformThemeJs).not.toContain('href="/seller/payments"');
    expect(dashboardHtml).not.toContain('href="/seller/payments"');
    expect(paymentsHtml).toContain('seller-unified-sidebar');
    expect(paymentsHtml).toContain('/api/seller/payments/gateways');
  });

  it('maps payment gateways across Seller Store, Seller Builder, Buyer checkout, and Admin oversight', async () => {
    const storeId = `pg_map_${Date.now()}`;
    await configurePaymentGateway(storeId, {
      gatewayId: 'direct_upi',
      enabled: true,
      upiVpa: `${storeId}@okicici`,
    });
    await configurePaymentGateway(storeId, {
      gatewayId: 'razorpay',
      enabled: true,
      mode: 'LIVE',
      merchantKey: 'rzp_live_987654321',
    });

    const bpDir = path.resolve(process.cwd(), 'data', 'blueprints');
    if (!fs.existsSync(bpDir)) fs.mkdirSync(bpDir, { recursive: true });
    const bpPath = path.join(bpDir, `${storeId}.json`);
    fs.writeFileSync(bpPath, JSON.stringify({ storeId, sections: [] }, null, 2), 'utf-8');
    try {
      await syncPaymentGatewaysToSellerPublishedStores(storeId);
      const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
      expect(bp.paymentGateways?.storeId).toBe(storeId);
      expect(bp.paymentGateways?.enabledGateways?.some((g: any) => g.id === 'razorpay')).toBe(true);
      expect(JSON.stringify(bp.paymentGateways)).not.toContain('rzp_live_987654321');
    } finally {
      if (fs.existsSync(bpPath)) fs.unlinkSync(bpPath);
    }

    const buyerOpts = getBuyerCheckoutPaymentOptions(storeId, { amountInr: 1499 });
    expect(buyerOpts.storeId).toBe(storeId);
    expect(buyerOpts.supportedMethods).toContain('upi');
    expect(buyerOpts.upiIntentUrl).toContain('am=1499.00');
    expect(JSON.stringify(buyerOpts)).not.toContain('rzp_live_987654321');

    const intent = createBuyerPaymentIntent(storeId, {
      gatewayId: 'direct_upi',
      amountInr: 1499,
      orderRef: 'ORD_TEST_01',
    });
    expect(intent.gatewayId).toBe('direct_upi');
    expect(intent.upiIntentUrl).toContain('ORD_TEST_01');

    const overview = await getAdminPaymentGatewaysOverview();
    expect(overview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    const entry = overview.stores.find((s) => s.storeId === storeId);
    expect(entry?.enabledGatewayIds).toContain('razorpay');

    expect(
      fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'buyer', 'payment-gateways', 'route.ts'))
    ).toBe(true);
    expect(
      fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'payment-gateways', 'route.ts'))
    ).toBe(true);
  });
});
