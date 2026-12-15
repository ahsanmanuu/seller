import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  addFinanceAdjustment,
  buildFinanceReportCsv,
  buildFinanceReportPdfBuffer,
  buildFinanceReportXlsxBuffer,
  deleteFinanceAdjustment,
  getFinanceAnalyticsHub,
  updateFinanceSettingsConfiguration,
  writeFinanceSettingsToPublishedDir,
  getBuyerTaxAndPricingQuote,
  getAdminFinanceOverview,
} from '@/lib/data/finance-settings-service';

describe('Seller Store Settings -> Finance & GST Analytics Hub', () => {
  it('saves GST, price markup, offer cap & bank config, masks account number, and isolates per storeId', async () => {
    const storeA = `fin_a_${Date.now()}`;
    const storeB = `fin_b_${Date.now()}`;

    await updateFinanceSettingsConfiguration(storeA, {
      gstin: '08AABCU9603R1ZM',
      pan: 'AABCU9603R',
      defaultGstSlabPercent: 12,
      pricesIncludeGst: true,
      globalPriceMarkupPercent: 5,
      roundingRule: 'nearest_99',
      maxPromoDiscountCapPercent: 30,
      upiId: 'storea@okhdfcbank',
      bankAccount: {
        accountNumber: '98765432101234',
        ifsc: 'HDFC0001234',
        accountHolderName: 'Store A Pvt Ltd',
        bankName: 'HDFC Bank',
      },
    });

    const hubA = await getFinanceAnalyticsHub(storeA, { preset: '30d' });
    const hubB = await getFinanceAnalyticsHub(storeB, { preset: '30d' });

    expect(hubA.config.gstin).toBe('08AABCU9603R1ZM');
    expect(hubA.config.defaultGstSlabPercent).toBe(12);
    expect(hubA.config.globalPriceMarkupPercent).toBe(5);
    expect(hubA.config.roundingRule).toBe('nearest_99');
    expect(hubA.config.maxPromoDiscountCapPercent).toBe(30);
    expect(hubA.config.bankAccount.hasAccountNumber).toBe(true);
    expect(hubA.config.bankAccount.accountNumberMasked).toContain('1234');
    expect((hubA.config.bankAccount as any).accountNumber).toBeUndefined();

    // Store B remains isolated
    expect(hubB.config.gstin).toBe('');
    expect(hubB.config.defaultGstSlabPercent).toBe(18);
  });

  it('computes calendar-filtered GST estimation, growth/decline, adjustments, and syncs to published stores', async () => {
    const storeId = `fin_pub_${Date.now()}`;
    await updateFinanceSettingsConfiguration(storeId, {
      gstin: '27AABCU9603R1ZN',
      defaultGstSlabPercent: 18,
      bankAccount: { accountNumber: '112233445566', ifsc: 'ICIC0000123', accountHolderName: 'Brand', bankName: 'ICICI' },
    });

    const adj = await addFinanceAdjustment(storeId, {
      type: 'GST_ITC',
      label: 'Raw Material Input Credit',
      amountInr: 1500,
      date: new Date().toISOString().slice(0, 10),
    });
    expect(adj.adjustment.amountInr).toBe(1500);

    const hub = await getFinanceAnalyticsHub(storeId, { preset: 'this_month' });
    expect(hub.analytics.gst.inputTaxCreditInr).toBe(1500);
    expect(hub.analytics.expectedGrowthPercent).toBeGreaterThan(0);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-fin-pub-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'settings.json'), JSON.stringify({ storeId }, null, 2), 'utf-8');
      writeFinanceSettingsToPublishedDir(storeId, tmpDir);

      const finJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'finance-settings.json'), 'utf-8'));
      const settingsJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'settings.json'), 'utf-8'));

      expect(finJson.gstin).toBe('27AABCU9603R1ZN');
      expect(finJson.bankAccount).toBeUndefined();
      expect(settingsJson.finance.storeId).toBe(storeId);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const del = await deleteFinanceAdjustment(storeId, adj.adjustment.id);
    expect(del.deleted).toBe(true);
  });

  it('exports CSV, XLSX, and PDF finance & GST reports', async () => {
    const storeId = `fin_exp_${Date.now()}`;
    const hub = await getFinanceAnalyticsHub(storeId, { preset: 'fy_india' });
    const csv = buildFinanceReportCsv(hub);
    const xlsx = buildFinanceReportXlsxBuffer(hub);
    const pdf = buildFinanceReportPdfBuffer(hub);

    expect(csv).toContain('Gross Revenue');
    expect(xlsx.subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(pdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('wires Store Settings Finance UI and publishStorefront hook cleanly', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    const publishTs = fs.readFileSync(
      path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'),
      'utf-8'
    );

    expect(settingsHubJs).toContain('loadFinanceSettingsHub');
    expect(settingsHubJs).toContain('/api/seller/finance-settings');
    expect(settingsHubJs).toContain('fin-flt-preset');
    expect(settingsHubJs).toContain('fin-timeline-chart');
    expect(settingsHubJs).toContain('fin-gst-breakdown');
    expect(publishTs).toContain('writeFinanceSettingsToPublishedDir');
  });

  it('maps finance settings across Seller Store, Seller Builder, Buyer GST quote, and Admin oversight', async () => {
    const storeId = `fin_map_${Date.now()}`;
    await updateFinanceSettingsConfiguration(storeId, {
      legalEntityName: 'Royal Finance Crafts Pvt Ltd',
      gstin: '27AABCU9603R1ZM',
      defaultGstSlabPercent: 18,
      pricesIncludeGst: false,
      maxPromoDiscountCapPercent: 35,
    });

    const buyerQuote = getBuyerTaxAndPricingQuote(storeId, { subtotalInr: 1000 });
    expect(buyerQuote.taxableAmountInr).toBe(1000);
    expect(buyerQuote.totalGstInr).toBe(180);
    expect(buyerQuote.cgstInr).toBe(90);
    expect(buyerQuote.sgstInr).toBe(90);
    expect(buyerQuote.finalPayableInr).toBe(1180);
    expect(buyerQuote.maxPromoDiscountCapPercent).toBe(35);

    const adminOverview = await getAdminFinanceOverview();
    expect(adminOverview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(adminOverview.stores.some((s) => s.storeId === storeId && s.gstin === '27AABCU9603R1ZM')).toBe(true);

    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'buyer', 'finance', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'finance', 'route.ts'))).toBe(true);
  });
});
