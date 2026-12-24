import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { describe, it, expect } from 'vitest';
import {
  buildLogisticsCsv,
  buildLogisticsExcelBuffer,
  buildLogisticsPdfBuffer,
  calculateLiveShippingQuotes,
  configureLogisticsAggregator,
  getLogisticsAggregatorHub,
  testAggregatorConnection,
  updateLogisticsRouting,
  writeLogisticsConfigToPublishedDir,
  getBuyerLogisticsCheckoutQuote,
  getAdminLogisticsOverview,
} from '../../lib/data/logistics-aggregators-service';

describe('Seller Store Settings -> Logistics Aggregator MCP & API Hub', () => {
  it('provisions all 14 major logistics aggregators and isolates credentials per storeId', async () => {
    const ts = Date.now();
    const storeA = `log_iso_a_${ts}`;
    const storeB = `log_iso_b_${ts}`;

    const hubA = await getLogisticsAggregatorHub(storeA);
    expect(hubA.aggregators.length).toBeGreaterThanOrEqual(14);
    expect(hubA.aggregators.every((a) => a.homeUrl.startsWith('https://') && a.signupUrl.startsWith('https://'))).toBe(true);
    const ids = hubA.aggregators.map((a) => a.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'shiprocket',
        'delhivery',
        'pickrr',
        'nimbuspost',
        'ithink',
        'shipway',
        'bluedart',
        'dtdc',
        'xpressbees',
        'ecomexpress',
        'shadowfax',
        'porter',
        'dhl',
        'fedex',
      ])
    );

    const updated = await configureLogisticsAggregator(storeA, {
      aggregatorId: 'nimbuspost',
      enabled: true,
      protocol: 'HYBRID_MCP_API',
      apiKey: 'nmb_live_secret_token_9988',
      mcpEndpoint: 'https://mcp.sellerhub.in/custom/nimbuspost',
    });

    expect(updated.enabled).toBe(true);
    expect(updated.connectionStatus).toBe('CONNECTED');
    expect(updated.apiKeyMasked).toContain('•••');
    expect(updated.apiKeyMasked).not.toContain('secret_token');

    const tested = await testAggregatorConnection(storeA, 'shiprocket');
    expect(tested.lastTestedAt).toBeTruthy();

    const hubB = await getLogisticsAggregatorHub(storeB);
    const nimbusB = hubB.aggregators.find((a) => a.id === 'nimbuspost');
    expect(nimbusB?.enabled).toBe(false);
    expect(nimbusB?.apiKeyMasked).toBeUndefined();
  });

  it('computes ranked freight & ETA quotes across active aggregators', async () => {
    const storeId = `log_quote_${Date.now()}`;
    const quotes = await calculateLiveShippingQuotes(storeId, {
      originPincode: '110001',
      destPincode: '400001',
      weightGrams: 1000,
      cod: true,
    });
    expect(quotes.length).toBeGreaterThanOrEqual(4);
    expect(quotes[0].recommended).toBe(true);
    expect(quotes[0].estimatedRateInr).toBeGreaterThan(0);
  });

  it('generates valid Excel (.xlsx), PDF (.pdf), and formula-safe CSV exports', async () => {
    const storeId = `log_exp_${Date.now()}`;
    await configureLogisticsAggregator(storeId, {
      aggregatorId: 'shiprocket',
      mcpEndpoint: '=CMD("bad")',
    });
    const hub = await getLogisticsAggregatorHub(storeId);

    const xlsxBuf = buildLogisticsExcelBuffer(hub);
    const zip = new AdmZip(xlsxBuf);
    const entries = zip.getEntries().map((e) => e.entryName);
    expect(entries).toContain('xl/workbook.xml');
    expect(entries).toContain('xl/worksheets/sheet1.xml');
    expect(entries).toContain('xl/worksheets/sheet2.xml');

    const pdfBuf = buildLogisticsPdfBuffer(hub);
    const pdfText = pdfBuf.toString('utf-8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);
    expect(pdfText).toContain('Shiprocket');

    const csv = buildLogisticsCsv(hub);
    expect(csv).toContain(`"'=CMD(""bad"")"`);
  });

  it('wires Store Settings Logistics UI with MCP/API connectors and print/pdf/excel exports', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    expect(settingsHubJs).toContain('loadLogisticsAggregatorsHub');
    expect(settingsHubJs).toContain('/api/seller/logistics/aggregators');
    expect(settingsHubJs).toContain('/api/seller/logistics/export');
    expect(settingsHubJs).toContain("exportLogisticsHub('pdf')");
    expect(settingsHubJs).toContain("exportLogisticsHub('xlsx')");
    expect(settingsHubJs).toContain('printLogisticsReport()');
    expect(settingsHubJs).toContain('updateLogisticsKpisAndRouting');
    expect(settingsHubJs).toContain('Setup Account');
    expect(settingsHubJs).toContain('log-ed-signup-link');
  });

  it('maps logistics settings across Seller Store, Seller Builder, Buyer checkout, and Admin oversight', async () => {
    const storeId = `log_map_${Date.now()}`;
    await updateLogisticsRouting(storeId, {
      freeShippingThreshold: 1500,
      defaultShippingFee: 89,
      requireCodOtp: true,
      blockHighRtoPincodes: true,
    });

    const paidQuote = await getBuyerLogisticsCheckoutQuote(storeId, { subtotalInr: 1000, destPincode: '400001', cod: true });
    expect(paidQuote.shippingFeeInr).toBe(89);
    expect(paidQuote.freeShippingApplied).toBe(false);
    expect(paidQuote.requireCodOtp).toBe(true);
    expect(paidQuote.codAllowed).toBe(true);

    const freeQuote = await getBuyerLogisticsCheckoutQuote(storeId, { subtotalInr: 2000, destPincode: '190001', cod: true });
    expect(freeQuote.shippingFeeInr).toBe(0);
    expect(freeQuote.freeShippingApplied).toBe(true);
    expect(freeQuote.codAllowed).toBe(false);

    const tempDir = path.resolve(process.cwd(), 'data', 'temp-test-published-logistics');
    fs.mkdirSync(path.join(tempDir, 'data'), { recursive: true });
    fs.writeFileSync(path.join(tempDir, 'data', 'settings.json'), JSON.stringify({ storeName: 'Log Store' }));
    try {
      await writeLogisticsConfigToPublishedDir(storeId, tempDir);
      expect(fs.existsSync(path.join(tempDir, 'data', 'logistics-config.json'))).toBe(true);
      const settings = JSON.parse(fs.readFileSync(path.join(tempDir, 'data', 'settings.json'), 'utf-8'));
      expect(settings.logistics.routing.freeShippingThreshold).toBe(1500);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }

    const adminOverview = await getAdminLogisticsOverview();
    expect(adminOverview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(adminOverview.stores.some((s) => s.storeId === storeId)).toBe(true);

    const publishTs = fs.readFileSync(path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'), 'utf-8');
    expect(publishTs).toContain('writeLogisticsConfigToPublishedDir');
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'logistics', 'route.ts'))).toBe(true);

    const catalogHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs', 'seller_catalog.html'), 'utf-8');
    expect(catalogHtml).toContain('setupCatalogScrollObserver');
    expect(catalogHtml).toContain('renderCollectionSkeletonCards');
    expect(catalogHtml).toContain('catalog-scroll-sentinel');
  });
});
