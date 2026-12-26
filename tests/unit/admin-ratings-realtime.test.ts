import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('SuperAdmin User Ratings Hub Realtime Sync', () => {
  it('hardens Supabase customer_reviews & sync_app_state realtime in migration 039', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/039_customer_reviews_realtime_hardening.sql'),
      'utf8'
    );
    expect(sql).toContain('REPLICA IDENTITY FULL');
    expect(sql).toContain("'customer_reviews'");
    expect(sql).toContain("'sync_app_state'");
    expect(sql).toContain("'order_tracking_events'");
    expect(sql).toContain('updated_at');
    expect(sql).toContain('bonus_rupees_credited');
  });

  it('hydrates feedback from both sync_app_state and public.customer_reviews with cache invalidation', () => {
    const svc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/feedback-service.ts'), 'utf8');
    expect(svc).toContain('registerRealtimeCacheInvalidator');
    expect(svc).toContain('lastFeedbackHydrateAt = 0');
    expect(svc).toContain('flushFeedbackStateToSupabase');
    expect(svc).toContain('syncReviewRowToSupabase');
    expect(svc).toContain(".from('customer_reviews')");
    expect(svc).toContain('resolveSupabaseStoreIdForReview');
    expect(svc).toContain('mergeFeedbackStates');
  });

  it('forces fresh hydration & merges Supabase stores metadata in /api/admin/ratings', () => {
    const api = fs.readFileSync(path.resolve(process.cwd(), 'app/api/admin/ratings/route.ts'), 'utf8');
    expect(api).toContain("searchParams.get('fresh') === '1'");
    expect(api).toContain('hydrateFeedbackFromSupabase(undefined, forceFresh)');
    expect(api).toContain("supabaseAdmin.from('stores')");
    expect(api).toContain('supabaseConnected');
    expect(api).toContain('it.product?.id');

    const reviewsApi = fs.readFileSync(path.resolve(process.cwd(), 'app/api/admin/reviews/route.ts'), 'utf8');
    expect(reviewsApi).toContain('await hydrateFeedbackFromSupabase()');
    expect(reviewsApi).toContain('flushFeedbackStateToSupabase');
  });

  it('wires Buyer & Seller write routes to flush cloud state before returning', () => {
    const buyerApi = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/reviews/route.ts'), 'utf8');
    expect(buyerApi).toContain('await flushFeedbackStateToSupabase');

    const sellerApi = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/feedback/route.ts'), 'utf8');
    expect(sellerApi).toContain('await flushFeedbackStateToSupabase');
  });

  it('wires realtime-sync.js status events, reconnect catch-up, and cross-tab broadcast', () => {
    const rt = fs.readFileSync(path.resolve(process.cwd(), 'public/static/realtime-sync.js'), 'utf8');
    expect(rt).toContain('sellerhub:realtime:status');
    expect(rt).toContain('__sellerhubBroadcastRealtime');
    expect(rt).toContain("eventType: 'RECONNECT'");
  });

  it('upgrades SuperAdmin User Ratings Hub UI with live badge, fresh SSE listeners, debounce & error banner', () => {
    const admin = fs.readFileSync(path.resolve(process.cwd(), 'public/static/superadmin_console.html'), 'utf8');
    const adminSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/superadmin_console.html'), 'utf8');
    expect(admin).toBe(adminSt);
    expect(admin).toContain('adm-rat-live-pill');
    expect(admin).toContain('adm-rat-rated');
    expect(admin).toContain('adm-rat-neu-prod');
    expect(admin).toContain('adm-rat-neu-store');
    expect(admin).toContain('adm-rat-pending');
    expect(admin).toContain('adm-rat-avg');
    expect(admin).toContain('ur-live-badge');
    expect(admin).toContain('ur-error-banner');
    expect(admin).toContain('ur-sync-meta');
    expect(admin).toContain('urScheduleLoad');
    expect(admin).toContain('sync_app_state: 1');
    expect(admin).toContain('order_tracking_events: 1');
    expect(admin).toContain("evtType === 'RECONNECT'");
    expect(admin).toContain('sellerhub:realtime:status');
    expect(admin).toContain('fresh=1');
    expect(admin).toContain('ur-kpi-strip');
    expect(admin).toContain('ur-kpi-rated');
    expect(admin).toContain('ur-count-badge');
    expect(admin).toContain('ur-clear-btn');
    expect(admin).toContain('urClearFilters');
    expect(admin).toContain('autocomplete="off"');
    expect(admin).toContain("window.openAdminRatingsModal('unrated')");
    expect(admin).toContain("window.loadAdminOverview(true); window.urLoad && window.urLoad(true);");

    const svc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/feedback-service.ts'), 'utf8');
    expect(svc).toContain('__sellerhubFeedbackMemory');

    const api = fs.readFileSync(path.resolve(process.cwd(), 'app/api/admin/ratings/route.ts'), 'utf8');
    expect(api).toContain('const hydratedReviews = await hydrateFeedbackFromSupabase');

    const buyer = fs.readFileSync(path.resolve(process.cwd(), 'public/static/user_dashboard.html'), 'utf8');
    expect(buyer).toContain('__sellerhubBroadcastRealtime');

    const seller = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_feedback.html'), 'utf8');
    expect(seller).toContain("window.addEventListener('sellerhub:realtime'");
    expect(seller).toContain('__sellerhubBroadcastRealtime');
  });
});
