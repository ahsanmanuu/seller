import fs from 'fs';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import {
  computePromosAndPlansAnalytics,
  deletePlatformPlan,
  deletePlatformPromo,
  hydratePlatformPlansPromos,
  listPlatformPlans,
  listPlatformPromos,
  upsertPlatformPlan,
  upsertPlatformPromo,
  validatePlatformPromo,
} from '@/lib/data/platform-plans-promos-service';
import { getEffectiveMembershipPlanRules } from '@/lib/data/kyc-service';
import { promotionsService } from '@/lib/data/promotions';
import { GET as adminGet, POST as adminPost } from '@/app/api/admin/promos-plans/route';
import { GET as publicGet, POST as publicPost } from '@/app/api/public/promos-plans/route';

const DATA_FILE = path.resolve(process.cwd(), 'data', 'platform-plans-promos.json');
let originalSnapshot: string | null = null;

beforeAll(() => {
  if (fs.existsSync(DATA_FILE)) {
    originalSnapshot = fs.readFileSync(DATA_FILE, 'utf-8');
  }
});

afterAll(() => {
  if (originalSnapshot !== null) {
    fs.writeFileSync(DATA_FILE, originalSnapshot, 'utf-8');
  } else if (fs.existsSync(DATA_FILE)) {
    fs.unlinkSync(DATA_FILE);
  }
});

describe('Promos & Membership Plan Studio — Service, Policies & APIs', () => {
  it('supports Membership Plan CRUD and syncs live rules to KYC/Seller & Landing', async () => {
    await upsertPlatformPlan({
      planType: 'CUSTOM_STUDIO_TEST',
      name: 'Studio Gold Tier',
      badge: 'Gold Studio',
      priceInr: 1499,
      durationDays: 30,
      platformFeePercent: 0,
      aiAgentsCount: 10,
      skuLimit: '500 SKUs',
      features: ['Custom Theme Studio', '10 AI Agents'],
      active: true,
      showOnLanding: true,
    });

    const landingPlans = await listPlatformPlans({ activeOnly: true, landingOnly: true });
    expect(['starter', 'growth', 'bharat_pro', 'PRO_MERCHANT', 'sovereign_enterprise'].every((k) => landingPlans.some((p) => p.planType === k))).toBe(true);
    const created = landingPlans.find((p) => p.planType === 'CUSTOM_STUDIO_TEST');
    expect(created).toBeTruthy();
    expect(created?.priceInr).toBe(1499);

    const kycRules = getEffectiveMembershipPlanRules();
    expect(kycRules.CUSTOM_STUDIO_TEST).toBeTruthy();
    expect(kycRules.CUSTOM_STUDIO_TEST.priceInr).toBe(1499);
    expect(kycRules.CUSTOM_STUDIO_TEST.label).toBe('Studio Gold Tier');

    await expect(deletePlatformPlan('starter')).rejects.toThrow(/default starter/i);

    await deletePlatformPlan('CUSTOM_STUDIO_TEST');
    const afterDelete = await listPlatformPlans();
    expect(afterDelete.some((p) => p.planType === 'CUSTOM_STUDIO_TEST')).toBe(false);
  });

  it('enforces Buyer-only promo application (blocks Seller), validates expiry, and rejects out-of-scope codes', async () => {
    const futureIso = new Date(Date.now() + 7 * 86400000).toISOString();
    const pastIso = new Date(Date.now() - 86400000).toISOString();

    await upsertPlatformPromo({
      code: 'BUYER25TEST',
      title: 'Buyer 25% Privilege',
      discountType: 'percentage',
      discountValue: 25,
      minOrderInr: 500,
      maxDiscountInr: 500,
      expiresAt: futureIso,
      scope: 'SELLER_STORES',
      active: true,
    });

    await upsertPlatformPromo({
      code: 'EXPIRED99TEST',
      title: 'Expired Promo',
      discountType: 'fixed',
      discountValue: 200,
      minOrderInr: 100,
      expiresAt: pastIso,
      scope: 'ALL',
      active: true,
    });

    // Seller CANNOT apply promo codes
    const sellerAttempt = await validatePlatformPromo({
      code: 'BUYER25TEST',
      subtotalInr: 2000,
      context: 'SELLER_STORES',
      actorRole: 'seller',
    });
    expect(sellerAttempt.valid).toBe(false);
    expect(sellerAttempt.forbiddenForRole).toBe(true);

    // Also via promotionsService
    const promoSvcSeller = await promotionsService.validatePromoCode('BUYER25TEST', 2000, 0, 'artisancrafts', 'seller');
    expect(promoSvcSeller.valid).toBe(false);
    expect(promoSvcSeller.forbiddenForRole).toBe(true);

    // Buyer succeeds on matching scope
    const buyerAttempt = await validatePlatformPromo({
      code: 'BUYER25TEST',
      subtotalInr: 1000,
      context: 'SELLER_STORES',
      storeId: 'artisancrafts',
      actorRole: 'buyer',
    });
    expect(buyerAttempt.valid).toBe(true);
    expect(buyerAttempt.discountAmount).toBe(250);
    expect(buyerAttempt.finalAmount).toBe(750);

    // Out-of-scope check: SELLER_STORES rejected on LANDING_SUBSCRIPTION
    const wrongScope = await validatePlatformPromo({
      code: 'BUYER25TEST',
      subtotalInr: 1000,
      context: 'LANDING_SUBSCRIPTION',
      actorRole: 'buyer',
    });
    expect(wrongScope.valid).toBe(false);

    // Expired promo rejected & hidden from active public list
    const expiredAttempt = await validatePlatformPromo({
      code: 'EXPIRED99TEST',
      subtotalInr: 1000,
      context: 'ALL',
      actorRole: 'buyer',
    });
    expect(expiredAttempt.valid).toBe(false);
    expect(expiredAttempt.error).toMatch(/expired/i);

    const activePromos = await listPlatformPromos({ activeOnly: true, includeExpired: false });
    expect(activePromos.some((p) => p.code === 'EXPIRED99TEST')).toBe(false);

    const store = await hydratePlatformPlansPromos();
    const analytics = computePromosAndPlansAnalytics(store, [
      { planType: 'PRO_MERCHANT', amountPaidInr: 750, status: 'ACTIVE' },
    ]);
    expect(analytics.summary.expiredPromos).toBeGreaterThanOrEqual(1);
    expect(analytics.planDistribution.length).toBeGreaterThan(0);

    await deletePlatformPromo('BUYER25TEST');
    await deletePlatformPromo('EXPIRED99TEST');
  });

  it('enforces API auth on Admin route and buyer-only rules on Public route', async () => {
    const unauthReq = new NextRequest('http://localhost:3000/api/admin/promos-plans');
    const unauthRes = await adminGet(unauthReq);
    expect(unauthRes.status).toBe(401);

    const futureIso = new Date(Date.now() + 3 * 86400000).toISOString();
    await upsertPlatformPromo({
      code: 'APICHECK20',
      title: 'API Check 20%',
      discountType: 'percentage',
      discountValue: 20,
      minOrderInr: 200,
      maxDiscountInr: 300,
      expiresAt: futureIso,
      scope: 'ALL',
      active: true,
    });

    // Seller read-only visibility via GET ?forSeller=1
    const sellerReadReq = new NextRequest('http://localhost:3000/api/public/promos-plans?forSeller=1&scope=SELLER_STORES');
    const sellerReadRes = await publicGet(sellerReadReq);
    expect(sellerReadRes.status).toBe(200);
    const sellerJson = await sellerReadRes.json();
    expect(sellerJson.policy.sellerCanApply).toBe(false);
    expect(sellerJson.policy.readOnlyForSeller).toBe(true);
    expect(sellerJson.promos.some((p: any) => p.code === 'APICHECK20' && p.sellerCanApply === false)).toBe(true);

    // Seller POST attempt returns 403
    const sellerPostReq = new NextRequest('http://localhost:3000/api/public/promos-plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'APICHECK20', subtotalInr: 1000, actorRole: 'seller' }),
    });
    const sellerPostRes = await publicPost(sellerPostReq);
    expect(sellerPostRes.status).toBe(403);

    // Buyer POST attempt returns 200
    const buyerPostReq = new NextRequest('http://localhost:3000/api/public/promos-plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'APICHECK20', subtotalInr: 1000, actorRole: 'buyer' }),
    });
    const buyerPostRes = await publicPost(buyerPostReq);
    expect(buyerPostRes.status).toBe(200);
    const buyerJson = await buyerPostRes.json();
    expect(buyerJson.valid).toBe(true);
    expect(buyerJson.discountAmount).toBe(200);

    // Admin route POST sanity check when no ADMIN_API_TOKEN override (validates missing token check is consistent)
    const adminPostReq = new NextRequest('http://localhost:3000/api/admin/promos-plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_promo', code: 'APICHECK20' }),
    });
    const adminPostRes = await adminPost(adminPostReq);
    expect(adminPostRes.status).toBe(401);

    await deletePlatformPromo('APICHECK20');
  });

  it('wires SuperAdmin sidebar, toolbar, charts, and synced Landing/Seller/Storefront UI surfaces', () => {
    const adminHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs', 'superadmin_console.html'), 'utf-8');
    const adminMirror = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'superadmin_console.html'), 'utf-8');
    expect(adminHtml).toBe(adminMirror);
    expect(adminHtml).toContain('id="nav-tab-promos-plans"');
    expect(adminHtml).toContain('Promos &amp; Membership Plan');
    expect(adminHtml).toContain('id="admin-view-promos-plans"');
    expect(adminHtml).toContain('id="pp-toolbar"');
    expect(adminHtml).toContain('window.ppBulkDownload');
    expect(adminHtml).toContain('window.ppDownloadIndividualPlan');
    expect(adminHtml).toContain('window.ppDownloadIndividualPromo');
    expect(adminHtml).toContain('window.ppShare');
    expect(adminHtml).toContain('window.ppPrint');
    expect(adminHtml).toContain('window.ppPdf');
    expect(adminHtml).toContain('id="pp-chart-plans"');
    expect(adminHtml).toContain('id="pp-chart-promos"');

    const landingHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs', 'landing_page.html'), 'utf-8');
    const landingMirror = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'landing_page.html'), 'utf-8');
    expect(landingHtml).toBe(landingMirror);
    expect(landingHtml).toContain('id="landing-pricing-cards-grid"');
    expect(landingHtml).toContain('id="landing-promos-banner"');
    expect(landingHtml).toContain('syncLandingPlansAndPromos');

    const sellerHtml = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs', 'seller_dashboard.html'), 'utf-8');
    const sellerMirror = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'seller_dashboard.html'), 'utf-8');
    expect(sellerHtml).toBe(sellerMirror);
    expect(sellerHtml).toContain('id="upgrade-modal-plans-grid"');
    expect(sellerHtml).toContain('syncSellerMembershipPlans');

    const hubJs = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs', 'seller_settings_hub.js'), 'utf-8');
    const hubMirror = fs.readFileSync(path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'), 'utf-8');
    expect(hubJs).toBe(hubMirror);
    expect(hubJs).toContain('seller-platform-promos-readonly');
    expect(hubJs).toContain('SELLERS CANNOT APPLY');

    const genHtml = fs.readFileSync(path.resolve(process.cwd(), 'lib', 'generator', 'html.ts'), 'utf-8');
    expect(genHtml).toContain('id="cart-drawer-promo-chips"');
  });
});
