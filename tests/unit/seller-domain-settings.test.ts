import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildDomainCsv,
  buildDomainPdfBuffer,
  buildDomainXlsxBuffer,
  getDomainHub,
  updateDomainConfiguration,
  verifyCustomDomainDns,
  writeDomainConfigToPublishedDir,
  resolveBuyerStoreByDomainHost,
  getAdminDomainsOverview,
} from '@/lib/data/domain-service';

describe('Seller Store Settings -> Custom Domain Connect & Local Domain Override', () => {
  it('fetches real-time domain hub with registrar home/signup links and isolates per storeId', async () => {
    const storeA = `dom_test_a_${Date.now()}`;
    const storeB = `dom_test_b_${Date.now()}`;

    await updateDomainConfiguration(storeA, {
      subdomain: 'craftstore-a',
      customDomain: 'shop.craftstorea.in',
      localDomain: 'crafta.localhost',
      localPort: 4100,
      enableLocalOverride: true,
      registrarId: 'cloudflare',
    });

    const hubA = await getDomainHub(storeA);
    const hubB = await getDomainHub(storeB);

    expect(hubA.domain.customDomain).toBe('shop.craftstorea.in');
    expect(hubA.domain.localDomain).toBe('crafta.localhost');
    expect(hubA.domain.enableLocalOverride).toBe(true);
    expect(hubA.urls.localOverrideTestUrl).toContain('host_override=shop.craftstorea.in');
    expect(hubA.registrars.length).toBeGreaterThanOrEqual(6);
    expect(hubA.registrars.every((r) => r.homeUrl.startsWith('https://') && r.signupUrl.startsWith('https://'))).toBe(true);

    // Store B must remain isolated
    expect(hubB.domain.customDomain).toBe('');
    expect(hubB.domain.localDomain).not.toBe('crafta.localhost');
  });

  it('verifies local/custom domains and writes data/domains.json + manifest.json for published stores', async () => {
    const storeId = `dom_pub_${Date.now()}`;
    await updateDomainConfiguration(storeId, {
      subdomain: 'royal-loom',
      customDomain: 'royalloom.local',
      localDomain: 'royalloom.localhost',
      localPort: 4100,
      enableLocalOverride: true,
    });

    const verifyRes = await verifyCustomDomainDns(storeId, 'royalloom.local');
    expect(verifyRes.verified).toBe(true);
    expect(verifyRes.domain.connectionStatus).toBe('CONNECTED');
    expect(verifyRes.domain.sslStatus).toBe('ACTIVE_TLS_1_3');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-dom-pub-'));
    try {
      fs.writeFileSync(path.join(tmpDir, 'manifest.json'), JSON.stringify({ storeId }, null, 2), 'utf-8');
      writeDomainConfigToPublishedDir(storeId, tmpDir);

      const domainsJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'domains.json'), 'utf-8'));
      const manifestJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'manifest.json'), 'utf-8'));

      expect(domainsJson.customDomain).toBe('royalloom.local');
      expect(domainsJson.localDomain).toBe('royalloom.localhost');
      expect(domainsJson.enableLocalOverride).toBe(true);
      expect(manifestJson.domain).toBe('royalloom.local');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('exports CSV, XLSX, and PDF domain configuration reports', async () => {
    const storeId = `dom_exp_${Date.now()}`;
    const hub = await getDomainHub(storeId);
    const csv = buildDomainCsv(hub);
    const xlsx = buildDomainXlsxBuffer(hub);
    const pdf = buildDomainPdfBuffer(hub);

    expect(csv).toContain('Platform Subdomain');
    expect(csv).toContain(hub.domain.platformDomain);
    expect(xlsx.subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(pdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('wires Store Settings Domain UI, publishStorefront hook, and serve-published host override', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    const publishTs = fs.readFileSync(
      path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'),
      'utf-8'
    );
    const serveMjs = fs.readFileSync(
      path.resolve(process.cwd(), 'scripts', 'serve-published.mjs'),
      'utf-8'
    );

    expect(settingsHubJs).toContain('loadDomainHub');
    expect(settingsHubJs).toContain('/api/seller/domain');
    expect(settingsHubJs).toContain('dom-registrar-home-link');
    expect(settingsHubJs).toContain('set-dom-local-enable');
    expect(publishTs).toContain('writeDomainConfigToPublishedDir');
    expect(serveMjs).toContain('resolveStoreSlugByHostOverride');
    expect(serveMjs).toContain('host_override');
  });

  it('resolves buyer hostnames & exposes admin domain oversight across tenant stores', async () => {
    const uniq = Date.now();
    const storeId = `dom_map_${uniq}`;
    const customDomain = `shop-${uniq}.royalheritage.in`;
    const localDomain = `royal-${uniq}.localhost`;
    await updateDomainConfiguration(storeId, {
      subdomain: `royalheritage-${uniq}`,
      customDomain,
      localDomain,
      enableLocalOverride: true,
      forceHttps: true,
    });

    const byCustom = resolveBuyerStoreByDomainHost(customDomain);
    expect(byCustom.resolved).toBe(true);
    expect(byCustom.storeId).toBe(storeId);
    expect(byCustom.matchedBy).toBe('customDomain');
    expect(byCustom.storefrontPath).toBe(`/store/${storeId}`);

    const byLocal = resolveBuyerStoreByDomainHost(`${localDomain}:4100`);
    expect(byLocal.resolved).toBe(true);
    expect(byLocal.storeId).toBe(storeId);
    expect(byLocal.matchedBy).toBe('localDomain');

    const overview = await getAdminDomainsOverview();
    expect(overview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(overview.stores.some((s) => s.storeId === storeId && s.customDomain === customDomain)).toBe(true);

    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'domain', 'resolve', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'domains', 'route.ts'))).toBe(true);
  });
});
