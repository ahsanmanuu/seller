import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  ADMIN_SESSION_COOKIE,
  decodeBase32,
  generateCsrfToken,
  generateTotpSecret,
  isAdminRequestAuthenticated,
  resolveAdminSession,
  signAdminToken,
  verifyAdminCredentials,
  verifyAdminToken,
  verifyCsrfToken,
  verifyTotpToken,
} from '@/lib/auth/admin-auth';
import { redis } from '@/lib/redis';
import { buildPremiumMembership } from '@/lib/data/admin-overview-service';

describe('SuperAdmin Route & Session Auth Guard', () => {
  it('signs and verifies HMAC SuperAdmin tokens and rejects tampered or expired tokens', () => {
    const token = signAdminToken({ email: 'superadmin@sellerhub.in' });
    expect(token.startsWith('sh_adm_')).toBe(true);

    const parsed = verifyAdminToken(token);
    expect(parsed?.email).toBe('superadmin@sellerhub.in');
    expect(parsed?.role).toBe('SUPERADMIN');

    expect(verifyAdminToken(`${token}tamper`)).toBeNull();
    const expired = signAdminToken({ email: 'superadmin@sellerhub.in', ttlMs: -1000 });
    expect(verifyAdminToken(expired)).toBeNull();
  });

  it('rejects unauthenticated requests to /admin and allows authenticated session cookies', () => {
    const anonReq = { headers: new Headers() };
    expect(isAdminRequestAuthenticated(anonReq)).toBe(false);
    expect(resolveAdminSession(anonReq)).toBeNull();

    const token = signAdminToken({ email: 'superadmin@sellerhub.in' });
    const cookieReq = {
      cookies: {
        get: (name: string) => (name === ADMIN_SESSION_COOKIE ? { value: token } : undefined),
      },
    };
    expect(isAdminRequestAuthenticated(cookieReq)).toBe(true);
    expect(resolveAdminSession(cookieReq)?.email).toBe('superadmin@sellerhub.in');

    const headerCookieReq = {
      headers: new Headers({ cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}` }),
    };
    expect(isAdminRequestAuthenticated(headerCookieReq)).toBe(true);
  });

  it('validates SuperAdmin credentials and rejects invalid passkeys', async () => {
    const bad = await verifyAdminCredentials('superadmin@sellerhub.in', 'wrong-password');
    expect(bad.valid).toBe(false);

    const badEmail = await verifyAdminCredentials('random@sellerhub.in', 'sellerhub-master-key-2026');
    expect(badEmail.valid).toBe(false);

    const ok = await verifyAdminCredentials('superadmin@sellerhub.in', 'sellerhub-master-key-2026');
    expect(ok.valid).toBe(true);
  });

  it('guards /admin and /admin/console routes with redirect to /admin/login and wires logout', () => {
    const root = process.cwd();
    const adminRoute = fs.readFileSync(path.join(root, 'app', 'admin', 'route.ts'), 'utf-8');
    const consoleRoute = fs.readFileSync(path.join(root, 'app', 'admin', 'console', 'route.ts'), 'utf-8');
    const loginRoute = fs.readFileSync(path.join(root, 'app', 'admin', 'login', 'route.ts'), 'utf-8');
    const authApi = fs.readFileSync(path.join(root, 'app', 'api', 'admin', 'auth', 'route.ts'), 'utf-8');
    const auditApi = fs.readFileSync(path.join(root, 'app', 'api', 'admin', 'audit', 'route.ts'), 'utf-8');
    const rootMiddleware = fs.readFileSync(path.join(root, 'middleware.ts'), 'utf-8');
    const loginHtml = fs.readFileSync(path.join(root, 'stitch-designs', 'admin_login.html'), 'utf-8');
    const publicLoginHtml = fs.readFileSync(path.join(root, 'public', 'static', 'admin_login.html'), 'utf-8');
    const consoleHtml = fs.readFileSync(path.join(root, 'stitch-designs', 'superadmin_console.html'), 'utf-8');
    const publicConsoleHtml = fs.readFileSync(path.join(root, 'public', 'static', 'superadmin_console.html'), 'utf-8');
    const themeJs = fs.readFileSync(path.join(root, 'public', 'static', 'platform_theme.js'), 'utf-8');
    const expressServer = fs.readFileSync(path.join(root, 'src', 'server.ts'), 'utf-8');
    const securitySectionPage = fs.readFileSync(path.join(root, 'app', 'admin', 'security', '[section]', 'page.tsx'), 'utf-8');

    expect(adminRoute).toContain('isAdminRequestAuthenticated');
    expect(adminRoute).toContain('/admin/login');
    expect(consoleRoute).toContain('isAdminRequestAuthenticated');
    expect(consoleRoute).toContain('/admin/login');
    expect(loginRoute).toContain('admin_login.html');
    expect(loginRoute).toContain('/admin?tab=security');
    expect(rootMiddleware).toContain('verifyAdminEdgeToken');
    expect(rootMiddleware).toContain('/admin?tab=security');
    expect(expressServer).toContain('isAdminRequestAuthenticated');
    expect(expressServer).toContain('/admin/login');
    expect(expressServer).toContain('/registered-store');
    expect(authApi).toContain('ADMIN_SESSION_COOKIE');
    expect(auditApi).toContain('resolveAdminSession');

    expect(loginHtml).toContain('/api/admin/auth');
    expect(loginHtml).toContain('/api/admin/csrf');
    expect(loginHtml).toContain('/static/sellerhub-logo.svg');
    expect(loginHtml).toContain('SellerHub SuperAdmin');
    expect(loginHtml).toContain('toggleAdminPassVisibility');
    expect(loginHtml).toContain('authThemeToggle');
    expect(loginHtml).toContain('adm-totp');
    expect(loginHtml).not.toContain('href="/admin/security"');
    expect(publicLoginHtml).toBe(loginHtml);

    expect(consoleHtml).toContain('/static/sellerhub-logo.svg');
    expect(consoleHtml).toContain('OS v2.5 • ADMIN');
    expect(consoleHtml).toContain('/api/admin/csrf');
    expect(consoleHtml).toContain('adm-inline-totp');
    expect(consoleHtml).toContain('handleAdminLogout');
    expect(consoleHtml).toContain('verifyAdminSessionOnLoad');
    expect(consoleHtml).toContain('admin-inline-auth-gate');
    expect(consoleHtml).toContain('admin-auth-preload-style');
    expect(consoleHtml).toContain('admin-view-security');
    expect(consoleHtml).toContain('admin-view-features');
    expect(consoleHtml).toContain('admin-view-themes');
    expect(consoleHtml).toContain('admin-view-stores');
    expect(consoleHtml).toContain('/themes?embed=admin');
    expect(consoleHtml).toContain('/features?embed=admin');
    expect(consoleHtml).toContain('/registered-stores?embed=admin');
    expect(consoleHtml).toContain('admin-view-operations');
    expect(consoleHtml).toContain('admin-kyc-tbody');
    expect(consoleHtml).toContain('hydrateAdminDashboardOverview');
    expect(consoleHtml).toContain('toggleGlobalAgentKillSwitch');
    expect(consoleHtml).toContain('toggleAdminMobileSidebar');
    expect(consoleHtml).toContain('font-variant-numeric: tabular-nums');
    expect(consoleHtml).toContain('role="dialog" aria-modal="true"');
    expect(consoleHtml).toContain('prefers-reduced-motion');
    expect(consoleHtml).not.toContain('select-none overflow-x-hidden');
    expect(consoleHtml).not.toContain('button:has(.rounded-full)');
    expect(consoleHtml).toContain('openAdminGuardedSection');
    expect(consoleHtml).toContain('syncAdminEmbedFrameTheme');
    expect(consoleHtml).toContain('admin-embed-mode');
    expect(consoleHtml).toContain('admin-embed-frame-shell');
    expect(consoleHtml).not.toContain('min-h-[760px]');
    expect(consoleHtml).not.toContain('.master-header-capsule nav{overflow-x:auto');
    expect(consoleHtml).toContain('overflow:visible!important;flex-shrink:0!important');
    expect(consoleHtml).not.toContain('location.reload()');
    expect(consoleHtml).not.toContain("var VERSION = '2026-12-14-r19'");
    expect(consoleHtml).not.toContain('bodymovin/6.9.6');
    expect(consoleHtml).toContain('bodymovin/5.12.2');
    expect(themeJs).toContain('window.showSovereignToast');
    expect(consoleHtml).toContain('nav-tab-stores');
    expect(consoleHtml).toContain('nav-tab-ranking');
    expect(consoleHtml).toContain('loadAdminFeaturesCatalog');
    expect(consoleHtml).toContain('loadAdminThemesCatalog');
    expect(consoleHtml).toContain('nav-tab-security');
    expect(consoleHtml).toContain('loadAdminSecurityDashboard');
    expect(consoleHtml).not.toContain('href="/admin/security"');
    const headerSlice = consoleHtml.slice(consoleHtml.indexOf('<header'), consoleHtml.indexOf('</header>'));
    expect(headerSlice).not.toContain('Seller Portal');
    expect(headerSlice).not.toContain('AI Studio');
    expect(headerSlice).toContain("openAdminGuardedSection('features')");
    expect(headerSlice).toContain("openAdminGuardedSection('themes')");
    expect(headerSlice).toContain("openAdminGuardedSection('stores')");
    expect(publicConsoleHtml).toBe(consoleHtml);
    const stitchStoresHtml = fs.readFileSync(path.join(root, 'stitch-designs', 'registered_stores.html'), 'utf-8');
    const publicStoresHtml = fs.readFileSync(path.join(root, 'public', 'static', 'registered_stores.html'), 'utf-8');
    expect(publicStoresHtml).toBe(stitchStoresHtml);
    expect(stitchStoresHtml).toContain("sp.get('theme') === 'dark'");
    expect(stitchStoresHtml).toContain('overflow-x-clip');
    expect(stitchStoresHtml).toContain('window.toggleCardTelemetry');
    expect(stitchStoresHtml).toContain('window.toggleFaq');
    const stitchThemesHtml = fs.readFileSync(path.join(root, 'stitch-designs', 'themes_showcase.html'), 'utf-8');
    const publicThemesHtml = fs.readFileSync(path.join(root, 'public', 'static', 'themes_showcase.html'), 'utf-8');
    expect(publicThemesHtml).toBe(stitchThemesHtml);
    expect(stitchThemesHtml).toContain('overflow-x-clip');
    const stitchFeaturesHtml = fs.readFileSync(path.join(root, 'stitch-designs', 'exclusive_features.html'), 'utf-8');
    const publicFeaturesHtml = fs.readFileSync(path.join(root, 'public', 'static', 'exclusive_features.html'), 'utf-8');
    expect(publicFeaturesHtml).toBe(stitchFeaturesHtml);
    const rendererCode = fs.readFileSync(path.join(root, 'lib', 'stitch-renderer.ts'), 'utf-8');
    expect(rendererCode).toContain('overflow-y: visible !important');
    expect(rendererCode).toContain('overflow-x: clip !important');

    const pkgJson = fs.readFileSync(path.join(root, 'package.json'), 'utf-8');
    expect(pkgJson).toContain('scripts/next-runner.mjs');
    const runnerJs = fs.readFileSync(path.join(root, 'scripts', 'next-runner.mjs'), 'utf-8');
    expect(runnerJs).toContain("env.NODE_ENV = 'production'");
    const adminAuthLib = fs.readFileSync(path.join(root, 'lib', 'auth', 'admin-auth.ts'), 'utf-8');
    expect(adminAuthLib).toContain('resetAdminPasswordWithToken');
    expect(adminAuthLib).not.toContain("return headerToken || cookieToken;");
    const forgotRoute = fs.readFileSync(path.join(root, 'app', 'api', 'admin', 'forgot-passkey', 'route.ts'), 'utf-8');
    expect(forgotRoute).toContain('resetAdminPasswordWithToken');
    const rateLimitRoute = fs.readFileSync(path.join(root, 'app', 'api', 'admin', 'rate-limit', 'route.ts'), 'utf-8');
    expect(rateLimitRoute).toContain('requireAdminApiGate');
    const sanitizeLib = fs.readFileSync(path.join(root, 'lib', 'security', 'sanitize.ts'), 'utf-8');
    expect(sanitizeLib).toContain('foreignObject');
    const prismaSchema = fs.readFileSync(path.join(root, 'prisma', 'schema.prisma'), 'utf-8');
    expect(prismaSchema).toContain('model SellerDomainConfig');
    expect(prismaSchema).toContain('model PublishedArtifact');
    expect(prismaSchema).toContain('model BuyerWallet');
    const settingsSync = fs.readFileSync(path.join(root, 'lib', 'storage', 'supabase-settings-sync.ts'), 'utf-8');
    expect(settingsSync).toContain('syncStoreDomainSettingToSupabase');
    const addressesLib = fs.readFileSync(path.join(root, 'lib', 'data', 'addresses.ts'), 'utf-8');
    expect(addressesLib).toContain('sync_buyer_address');
    expect(addressesLib).not.toContain("'buyer_addresses'");
    const pubRoute = fs.readFileSync(path.join(root, 'app', 'published', '[...slug]', 'route.ts'), 'utf-8');
    expect(pubRoute).toContain('fetchPublishedArtifactFromCloud');
    const migSql = fs.readFileSync(path.join(root, 'migrations', '012_unified_persistence_migration.sql'), 'utf-8');
    expect(migSql).toContain('published_artifacts');
    const storageLib = fs.readFileSync(path.join(root, 'lib', 'storage', 'supabase-storage.ts'), 'utf-8');
    expect(storageLib).toContain('normalizeValidHttpUrl');
    expect(storageLib).toContain('createSafeSupabaseAdmin');
    const expressSupabase = fs.readFileSync(path.join(root, 'src', 'services', 'supabaseService.ts'), 'utf-8');
    expect(expressSupabase).toContain('normalizeValidHttpUrl');

    const apiGuard = fs.readFileSync(path.join(root, 'lib', 'auth', 'admin-api-guard.ts'), 'utf-8');
    expect(apiGuard).toContain('resolveAdminSession');
    for (const ep of ['kyc', 'tickets', 'delivery', 'reviews', 'wallet-payouts', 'warranties', 'privacy-settings', 'policies']) {
      const epCode = fs.readFileSync(path.join(root, 'app', 'api', 'admin', ep, 'route.ts'), 'utf-8');
      expect(epCode).toContain('requireAdminApiGate');
    }
    for (const pg of ['themes', 'theme', 'features', 'registered-stores', 'registered-store']) {
      const pgCode = fs.readFileSync(path.join(root, 'app', pg, 'route.ts'), 'utf-8');
      expect(pgCode).toContain('isAdminRequestAuthenticated');
      expect(pgCode).toContain('embedAdmin');
    }

    expect(themeJs).toContain('/api/admin/csrf');
    expect(themeJs).toContain('admin-login-totp');
    expect(themeJs).toContain('/static/sellerhub-logo.svg');
    expect(securitySectionPage).toContain('/api/admin/audit');
  });

  it('generates and verifies RFC 4648 base32 TOTP secrets, CSRF tokens, and KV rate-limit state', async () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    const key = decodeBase32(secret);
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
    const hmac = crypto.createHmac('sha1', key).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const code = (
      (((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff)) %
      1000000
    )
      .toString()
      .padStart(6, '0');

    expect(verifyTotpToken(secret, code)).toBe(true);
    expect(verifyTotpToken(secret, '000000')).toBe(code === '000000');

    const csrf = generateCsrfToken();
    expect(verifyCsrfToken(csrf)).toBe(true);
    expect(verifyCsrfToken(`${csrf}x`)).toBe(false);

    const kvKey = `test:admin:auth:${Date.now()}`;
    await redis.set(kvKey, '1', 'PX', 5000);
    expect(await redis.get(kvKey)).toBe('1');
    expect(await redis.incr(kvKey)).toBe(2);
    expect(await redis.ttl(kvKey)).toBeGreaterThan(0);
    await redis.del(kvKey);
    expect(await redis.get(kvKey)).toBeNull();
  });

  it('terminates popup table loaders cleanly on empty/error states and builds Premium Membership Registry safely', () => {
    for (const dir of ['stitch-designs', 'public/static']) {
      const html = fs.readFileSync(path.resolve(process.cwd(), dir, 'superadmin_console.html'), 'utf-8');
      expect(html).toContain("hasRows||errShown||emptyMsgShown||busyAttr==='false'");
      expect(html).not.toContain('if(skelShown||empty)window.__admChartLoader');
      expect(html).toContain('.ts-bar-fill');
      expect(html).toContain('AbortController');
      expect(html).toContain('window.openStoreApiStatus');
      const re = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(html)) !== null) {
        if (m[1].trim()) expect(() => new Function(m![1])).not.toThrow();
      }
    }

    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations', '013_premium_memberships_and_kyc.sql'),
      'utf-8'
    );
    expect(migrationSql).toContain('CREATE TABLE IF NOT EXISTS public.premium_memberships');
    expect(migrationSql).toContain('CREATE TABLE IF NOT EXISTS public.seller_kyc_profiles');

    const emptyReg = buildPremiumMembership({ registeredRows: [], kycs: [] });
    expect(emptyReg.rows).toEqual([]);
    expect(emptyReg.stats.stores).toBe(0);

    const populated = buildPremiumMembership({
      registeredRows: [
        {
          storeId: 'artisancrafts',
          slug: 'artisancrafts',
          name: 'ArtisanCrafts by Priya',
          membershipType: 'PRO_MERCHANT',
          membershipLabel: 'Pro Merchant Plan',
          membershipStart: '2026-01-01T00:00:00.000Z',
          membershipExpiry: '2027-01-01T00:00:00.000Z',
          daysRemaining: 200,
          membershipTimesTaken: 1,
          accountStatus: 'ACTIVE',
          kycStatus: 'VERIFIED',
        },
      ],
      kycs: [],
    });
    expect(populated.rows).toHaveLength(1);
    expect(populated.rows[0].payment.status).toBe('OK');
    expect(populated.stats.premiumActive).toBe(1);
  });
});
