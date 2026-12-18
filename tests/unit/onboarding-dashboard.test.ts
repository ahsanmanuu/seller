import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getDashboardStats } from '@/app/api/dashboard/stats/route';
import { POST as postOnboardingStore, GET as getOnboardingContext } from '@/app/api/onboarding/store/route';
import { GET as getSellerAction, POST as postSellerAction } from '@/app/api/seller/[...slug]/route';
import fs from 'fs';
import path from 'path';
import vm from 'vm';

describe('Onboarding & Initial Dashboard Frontend Pipelines', () => {
  it('GET /api/dashboard/stats should return live stats and store launch checklist', async () => {
    const req = new NextRequest('http://localhost:3000/api/dashboard/stats');
    const res = await getDashboardStats(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.stats).toBeDefined();
    expect(typeof json.stats.totalRevenue).toBe('number');
    expect(typeof json.stats.ordersCount).toBe('number');
    expect(Array.isArray(json.checklist)).toBe(true);
    expect(json.checklist.length).toBeGreaterThanOrEqual(4);
  });

  it('GET /api/dashboard/stats?mode=empty should return clear empty state with 0 orders and guidance', async () => {
    const req = new NextRequest('http://localhost:3000/api/dashboard/stats?mode=empty');
    const res = await getDashboardStats(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.isEmpty).toBe(true);
    expect(json.stats.ordersCount).toBe(0);
    expect(json.stats.recentOrders).toHaveLength(0);
    expect(json.stats.aiSuggestions).toBeDefined();
    expect(json.stats.aiSuggestions.length).toBeGreaterThan(0);
  });

  it('POST /api/onboarding/store should reject requests without store name', async () => {
    const req = new NextRequest('http://localhost:3000/api/onboarding/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '' }),
    });
    const res = await postOnboardingStore(req);
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.error).toContain('Store name is required');
  });

  it('POST /api/onboarding/store should initialize sovereign store blueprint with selected theme and redirect', async () => {
    const req = new NextRequest('http://localhost:3000/api/onboarding/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Varanasi Weavers Co',
        slug: 'varanasi-weavers',
        category: 'Silk & Handloom Textiles',
        themeId: 'kashi-silks',
        upiId: 'varanasi@upi',
        catalogMode: 'sample',
      }),
    });
    const res = await postOnboardingStore(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.store.name).toBe('Varanasi Weavers Co');
    expect(json.store.slug).toBe('varanasi-weavers');
    expect(json.store.themeId).toBe('kashi-silks');
    expect(json.redirect).toBe('/seller/dashboard');
  });

  it('POST /api/seller/onboarding/update should handle live onboarding step persistence', async () => {
    const req = new NextRequest('http://localhost:3000/api/seller/onboarding/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: 'Kashmir Pashmina Guild',
        step: 2,
        status: 'IN_PROGRESS',
      }),
    });
    const res = await postSellerAction(req, { params: { slug: ['onboarding', 'update'] } });
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
  });

  it('Stitch designs for onboarding and dashboard should contain required UX state anchors', () => {
    const onboardingHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/onboarding.html'), 'utf8');
    expect(onboardingHtml).toContain('Create Your SellerHub Store');
    expect(onboardingHtml).toContain('id="stepProgressBar"');
    expect(onboardingHtml).toContain('id="themeCardsGrid"');
    expect(onboardingHtml).toContain('id="pennyDropBtn"');
    expect(onboardingHtml).toContain('id="successOverlay"');

    const dashboardHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/dashboard.html'), 'utf8');
    expect(dashboardHtml).toContain('Merchant Cockpit');
    expect(dashboardHtml).toContain('id="onboardingChecklistCard"');
    expect(dashboardHtml).toContain('id="ordersEmptyState"');
    expect(dashboardHtml).toContain('id="productsEmptyState"');
    expect(dashboardHtml).toContain('id="toggleDemoModeBtn"');
  });

  it('should eliminate duplicate onboarding fields and connect all 5 Pro Animated Themes across registration, dashboard wizard, standalone onboarding, and auth pages', async () => {
    const landingHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/landing_page.html'), 'utf8');
    const sellerDashboardHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/seller_dashboard.html'), 'utf8');
    const onboardingHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/onboarding.html'), 'utf8');
    const loginHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/login.html'), 'utf8');
    const signupHtml = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/signup.html'), 'utf8');

    const proThemeIds = [
      'sovereign-obsidian-gold',
      'ivory-editorial-atelier',
      'cyber-kinetic-neon',
      'botanical-vedic-sage',
      'monolith-bento-arch',
    ];

    expect(landingHtml).toContain('id="reg-paired-theme-preview"');
    expect(landingHtml).toContain('registrationPrefilled: true');
    expect(sellerDashboardHtml).toContain('id="onboard-verified-identity-bar"');
    expect(sellerDashboardHtml).toContain('id="onboard-theme-live-preview"');
    expect(sellerDashboardHtml).toContain('hasPrefilledProfile ? 2 : 1');
    expect(onboardingHtml).toContain('id="obVerifiedBanner"');
    expect(onboardingHtml).toContain('id="obThemePreviewBox"');

    for (const tid of proThemeIds) {
      expect(sellerDashboardHtml).toContain(tid);
      expect(onboardingHtml).toContain(tid);
    }

    expect(loginHtml).toContain('SellerHub Merchant Portal');
    expect(loginHtml).toContain('dark:bg-[#090d16]');
    expect(signupHtml).toContain('Zero-Duplication Account Setup');
    expect(signupHtml).toContain('sellerhub_auth_user');

    // Verify onboarding update applies a Pro Studio Theme to blueprint cleanly
    const proReq = new NextRequest('http://localhost:3000/api/seller/onboarding/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: 'test-pro-onboard',
        storeName: 'Cyber Synth Collective',
        slug: 'test-pro-onboard',
        category: 'electronics',
        themeId: 'cyber-kinetic-neon',
        tagline: 'Spatial audio & future wearables',
        step: 6,
        status: 'COMPLETED',
      }),
    });
    const proRes = await postSellerAction(proReq, { params: { slug: ['onboarding', 'update'] } });
    expect(proRes.status).toBe(200);
    const proJson = await proRes.json();
    expect(proJson.success).toBe(true);
    expect(proJson.store.themeId).toBe('cyber-kinetic-neon');
  });

  it('should guarantee zero inline JS syntax errors in onboarding/dashboard HTML and preserve COMPLETED status across late step syncs', async () => {
    for (const rel of ['stitch-designs/seller_dashboard.html', 'stitch-designs/onboarding.html']) {
      const html = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      const scriptRe = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
      let match: RegExpExecArray | null;
      let idx = 0;
      while ((match = scriptRe.exec(html)) !== null) {
        idx++;
        const code = match[1];
        if (!code.trim()) continue;
        expect(() => new vm.Script(code, { filename: `${rel}#script${idx}` })).not.toThrow();
      }
      expect(idx).toBeGreaterThan(0);
    }

    const sellerDash = fs.readFileSync(path.join(process.cwd(), 'stitch-designs/seller_dashboard.html'), 'utf8');
    expect(sellerDash).toContain("modal.style.display = 'none'");
    expect(sellerDash).toContain('.hidden { display: none !important; }');
    expect(sellerDash).toContain("if (resolvedTarget === 'builder')");
    expect(sellerDash).toContain('id="fresh-store-builder-btn"');

    // Register -> complete onboarding -> late step IN_PROGRESS sync must not downgrade COMPLETED
    const uniq = Date.now();
    const regReq = new NextRequest('http://localhost:3000/api/seller/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: `Launch Verify ${uniq}`,
        category: 'electronics',
        mobile: `+91 98${String(uniq).slice(-8)}`,
        email: `launch_verify_${uniq}@example.com`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        agreementAccepted: true,
        themeId: 'cyber-kinetic-neon',
      }),
    });
    const regRes = await postSellerAction(regReq, { params: { slug: ['auth', 'register'] } });
    expect(regRes.status).toBe(201);
    const regJson = await regRes.json();
    const storeSlug = regJson.store.slug;

    const completeReq = new NextRequest('http://localhost:3000/api/seller/onboarding/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: regJson.store.id,
        slug: storeSlug,
        email: `launch_verify_${uniq}@example.com`,
        step: 6,
        status: 'COMPLETED',
        themeId: 'cyber-kinetic-neon',
      }),
    });
    const compRes = await postSellerAction(completeReq, { params: { slug: ['onboarding', 'update'] } });
    expect(compRes.status).toBe(200);
    const compJson = await compRes.json();
    expect(compJson.store.onboardingCompleted).toBe(true);

    const lateSyncReq = new NextRequest('http://localhost:3000/api/seller/onboarding/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: regJson.store.id,
        slug: storeSlug,
        step: 5,
        status: 'IN_PROGRESS',
      }),
    });
    await postSellerAction(lateSyncReq, { params: { slug: ['onboarding', 'update'] } });

    const ctxReq = new NextRequest(`http://localhost:3000/api/seller/${storeSlug}/context`);
    const ctxRes = await getSellerAction(ctxReq, { params: { slug: [storeSlug, 'context'] } });
    const ctxJson = await ctxRes.json();
    expect(ctxJson.store.onboardingStatus).toBe('COMPLETED');
    expect(ctxJson.isFreshStore).toBe(false);
  });
});

