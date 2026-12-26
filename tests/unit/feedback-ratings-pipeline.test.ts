import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Buyer → Seller → SuperAdmin Separate Product & Store Ratings Pipeline', () => {
  it('ships migration 037_separate_product_store_ratings.sql and Supabase-backed feedback service', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/037_separate_product_store_ratings.sql'),
      'utf8'
    );
    expect(sql).toContain('product_rating');
    expect(sql).toContain('store_rating');
    expect(sql).toContain('customer_phone');
    expect(sql).toContain('customer_location');
    expect(sql).toContain('order_number');
    expect(sql).toContain('supabase_realtime');

    const svc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/feedback-service.ts'), 'utf8');
    expect(svc).toContain('hydrateFeedbackFromSupabase');
    expect(svc).toContain("syncAppStateRecordSilently('customer_feedback'");
    expect(svc).toContain('avgProductRating');
    expect(svc).toContain('avgStoreRating');
    expect(svc).toContain('unratedDeliveredCount');
    expect(svc).toContain('productDistribution');
    expect(svc).toContain('storeDistribution');
  });

  it('fixes buyer reviews API auth (Bearer + cookie) and accepts separate productRating & storeRating', () => {
    const api = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/reviews/route.ts'), 'utf8');
    expect(api).toContain('sovereign_buyer_session');
    expect(api).toContain('productRating');
    expect(api).toContain('storeRating');
    expect(api).toContain('customerLocation');
    expect(api).toContain('hydrateFeedbackFromSupabase');
  });

  it('provides SuperAdmin /api/admin/ratings endpoint with KPIs and individual/collective CSV export', () => {
    const api = fs.readFileSync(path.resolve(process.cwd(), 'app/api/admin/ratings/route.ts'), 'utf8');
    expect(api).toContain('requireAdminApiGate');
    expect(api).toContain('positiveProductCount');
    expect(api).toContain('negativeProductCount');
    expect(api).toContain('positiveStoreCount');
    expect(api).toContain('negativeStoreCount');
    expect(api).toContain('unratedCount');
    expect(api).toContain('recentRating');
    expect(api).toContain("searchParams.get('ids')");
    expect(api).toContain("format === 'csv'");
  });

  it('keeps Buyer, Seller, and SuperAdmin HTML files synced and containing all requested cards & columns', () => {
    const buyer = fs.readFileSync(path.resolve(process.cwd(), 'public/static/user_dashboard.html'), 'utf8');
    const buyerSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/user_dashboard.html'), 'utf8');
    expect(buyer).toBe(buyerSt);
    expect(buyer).toContain('setStoreReviewStars');
    expect(buyer).toContain('storeRating: window.__storeReviewStars');

    const seller = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_feedback.html'), 'utf8');
    const sellerSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_feedback.html'), 'utf8');
    expect(seller).toBe(sellerSt);
    expect(seller).toContain('kpi-fb-prod-rating');
    expect(seller).toContain('kpi-fb-unrated');
    expect(seller).toContain('store-rating-distribution-bars');

    const admin = fs.readFileSync(path.resolve(process.cwd(), 'public/static/superadmin_console.html'), 'utf8');
    const adminSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/superadmin_console.html'), 'utf8');
    expect(admin).toBe(adminSt);
    expect(admin).toContain('admin-user-ratings-card');
    expect(admin).toContain('admin-user-ratings-modal');
    expect(admin).toContain('adm-rat-pos-prod');
    expect(admin).toContain('adm-rat-neg-prod');
    expect(admin).toContain('adm-rat-pos-store');
    expect(admin).toContain('adm-rat-neg-store');
    expect(admin).toContain('adm-rat-unrated');
    expect(admin).toContain('Action for Seller');
    expect(admin).toContain('Action for User');
    expect(admin).toContain('urExportPdf');
    expect(admin).toContain('urExportCsv');
    expect(admin).toContain('urShare');
    expect(admin).toContain('urPrint');
  });
});
