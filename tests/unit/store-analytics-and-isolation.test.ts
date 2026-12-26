import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Store Analytics Page & Zero Cross-Tenant Account Flash', () => {
  it('removes hardcoded dtech cart / GSTIN flash and enforces cookie-wins /api/seller/context hydration', () => {
    const dash = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_dashboard.html'), 'utf8');
    const dashSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_dashboard.html'), 'utf8');
    expect(dash).toBe(dashSt);
    expect(dash).not.toContain('>dtech cart<');
    expect(dash).not.toContain('>dtech cart</');
    expect(dash).not.toContain('08AAACP1234F1Z8');
    expect(dash).toContain('window.__shVerifiedSellerStoreId = store.id');
    expect(dash).toContain("href=\"/seller/analytics\"");

    const pt = fs.readFileSync(path.resolve(process.cwd(), 'public/static/platform_theme.js'), 'utf8');
    const ptSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/platform_theme.js'), 'utf8');
    expect(pt).toBe(ptSt);
    expect(pt).not.toContain("let slug = 'dtech-cart'");
    expect(pt).not.toContain("let storeSlug = 'dtech-cart'");
    expect(pt).toContain("'/seller/analytics'");
    expect(pt).toContain('Store Analytics');
    expect(pt).toContain('window.__shVerifiedSellerStoreId = sid');

    const mc = fs.readFileSync(path.resolve(process.cwd(), 'public/static/master_common.js'), 'utf8');
    const mcSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/master_common.js'), 'utf8');
    expect(mc).toBe(mcSt);
    expect(mc).toContain('window.__shVerifiedSellerStoreId === storeId');
  });

  it('ships complete Store Analytics page, route, multi-tenant API, tracking beacon, and migration 036', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_analytics.html'), 'utf8');
    const htmlSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_analytics.html'), 'utf8');
    expect(html).toBe(htmlSt);
    expect(html).toContain('Store Analytics &amp; Anomaly Radar');
    expect(html).toContain('/api/seller/analytics');
    expect(html).toContain('sellerhub:realtime');
    expect(html).toContain('ana-anomalies-grid');
    expect(html).toContain('chart-revenue-wrap');

    const pageRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/seller/analytics/route.ts'), 'utf8');
    expect(pageRoute).toContain("renderStitchHtml('seller_analytics.html'");

    const api = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/analytics/route.ts'), 'utf8');
    expect(api).toContain('resolveSellerTargetStoreId');
    expect(api).toContain('store_analytics_events');
    expect(api).toContain('anomalies');
    expect(api).toContain('healthScores');
    expect(api).toContain('format === \'csv\'');

    const track = fs.readFileSync(path.resolve(process.cwd(), 'app/api/storefront/track/route.ts'), 'utf8');
    expect(track).toContain('store_analytics_events');

    const sql = fs.readFileSync(path.resolve(process.cwd(), 'migrations/036_store_analytics_events.sql'), 'utf8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.store_analytics_events');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');

    const rt = fs.readFileSync(path.resolve(process.cwd(), 'app/api/realtime/events/route.ts'), 'utf8');
    expect(rt).toContain("'store_analytics_events'");
  });
});
