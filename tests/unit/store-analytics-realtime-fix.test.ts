import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Multi-Tenant Store Analytics & Anomaly Radar Realtime Fix', () => {
  it('merges live Supabase products, stores & fixed customer_reviews/customers columns in seller analytics', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/analytics/route.ts'), 'utf8');
    expect(src).toContain(".from('products')");
    expect(src).toContain('stock_quantity');
    expect(src).toContain('base_price');
    expect(src).toContain('overall_rating, product_rating, store_rating');
    expect(src).not.toContain(".select('rating, created_at')");
    expect(src).not.toContain('cod_blocked, created_at');
    expect(src).toContain(".from('stores')");
    expect(src).toContain('positiveReviews');
    expect(src).toContain('negativeReviews');
  });

  it('tracks page_view, add_to_cart, wishlist_add, checkout_start & order_placed funnel events', () => {
    const polish = fs.readFileSync(path.resolve(process.cwd(), 'public/static/storefront_polish.js'), 'utf8');
    expect(polish).toContain('bindFunnelTracking');
    expect(polish).toContain("'add_to_cart'");
    expect(polish).toContain("'wishlist_add'");
    expect(polish).toContain("'checkout_start'");

    const orders = fs.readFileSync(path.resolve(process.cwd(), 'app/api/orders/route.ts'), 'utf8');
    expect(orders).toContain("event_type: 'order_placed'");
  });

  it('provides tenant-isolated realtime refresh & polling in seller_analytics.html', () => {
    const pub = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_analytics.html'), 'utf8');
    const st = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_analytics.html'), 'utf8');
    expect(pub).toBe(st);
    expect(pub).toContain('sellerhub:realtime:status');
    expect(pub).toContain('activeStoreSlug');
    expect(pub).toContain('sync_app_state');
    expect(pub).toContain('visibilitychange');
    expect(pub).toContain('20000');
  });

  it('adds multi-tenant SuperAdmin Store Analytics & Anomaly Radar API + card + modal', () => {
    const api = fs.readFileSync(path.resolve(process.cwd(), 'app/api/admin/store-analytics/route.ts'), 'utf8');
    expect(api).toContain('requireAdminApiGate');
    expect(api).toContain('store_analytics_events');
    expect(api).toContain('customer_reviews');
    expect(api).toContain('outOfStockSkus');
    expect(api).toContain('inventoryValueInr');

    const admin = fs.readFileSync(path.resolve(process.cwd(), 'public/static/superadmin_console.html'), 'utf8');
    const adminSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/superadmin_console.html'), 'utf8');
    expect(admin).toBe(adminSt);
    expect(admin).toContain('admin-store-analytics-card');
    expect(admin).toContain('admin-store-analytics-modal');
    expect(admin).toContain('/api/admin/store-analytics');
    expect(admin).toContain('window.asaLoad');
  });
});
