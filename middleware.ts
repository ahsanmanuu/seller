import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ADMIN_SESSION_COOKIE = 'sellerhub_admin_session';
const CSRF_COOKIE_NAME = 'sellerhub_csrf_token';
const CSRF_HEADER_NAME = 'x-csrf-token';
const PUBLIC_ADMIN_PATHS = new Set([
  '/admin/login',
  '/admin/forgot-passkey',
  '/admin/reset-passkey',
]);

// Webhook paths exempt from CSRF validation
const CSRF_EXEMPT_PATHS = new Set([
  '/api/webhooks/payments/cashfree',
  '/api/webhooks/',
  '/api/seller/social-media/webhook',
  // Seller auth & onboarding endpoints must be exempt - they CREATE or finalize the session/store
  '/api/seller/auth/login',
  '/api/seller/auth/register',
  '/api/seller/onboarding/update',
  '/api/seller/onboarding/discard',
  '/api/onboarding/store',
  // Buyer auth, checkout & storefront telemetry endpoints - called by public/static storefronts where HttpOnly CSRF cookie cannot be read
  '/api/storefront/track',
  '/api/buyer/auth/login',
  '/api/buyer/auth/register',
  '/api/auth/buyer/login',
  '/api/auth/buyer/register',
  '/api/buyer/payments',
  '/api/orders',
  '/api/stores/checkout/purchase',
  // Seller store save/publish endpoints - authenticated via seller session cookie
  '/api/store/save',
  '/api/store/publish',
  // Admin auth endpoints - route handler validates CSRF internally
  '/api/admin/auth',
  '/api/admin/csrf',
  '/api/admin/rate-limit',
  '/api/admin/forgot-passkey',
]);

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const SESSION_COOKIE_NAMES = [
  'sellerhub_admin_session',
  'sovereign_buyer_session',
  'sellerhub_seller_session',
  'seller_session',
];

const CSRF_SECRET = process.env.CSRF_SECRET || 'sellerhub-csrf-secret-2026';
const CSRF_TTL_MS = 60 * 60 * 1000; // 1 hour

// Lightweight Edge-safe bot/exploit-scanner shield (allows search engines, health probes, webhooks)
const ABUSIVE_BOT_UA_RE = /\b(sqlmap|nikto|acunetix|nessus|masscan|zgrab|dirbuster|gobuster|wpscan|havij|nmap)\b/i;
const EDGE_RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();
const EDGE_API_LIMIT_PER_MIN = 240;

function checkEdgeRateLimit(ip: string): boolean {
  const now = Date.now();
  if (EDGE_RATE_BUCKETS.size > 2000) {
    EDGE_RATE_BUCKETS.forEach((v, k) => { if (v.resetAt <= now) EDGE_RATE_BUCKETS.delete(k); });
  }
  const cur = EDGE_RATE_BUCKETS.get(ip);
  if (!cur || cur.resetAt <= now) {
    EDGE_RATE_BUCKETS.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  cur.count++;
  return cur.count <= EDGE_API_LIMIT_PER_MIN;
}

// Static built-in custom domain -> published store slug mappings (apex lowercase, no "www.")
const STATIC_CUSTOM_DOMAIN_MAP: Record<string, string> = {
  'dtechcart.in': 'tkart',
};

const CUSTOM_DOMAIN_CACHE_TTL_MS = 60_000;
let customDomainCacheAt = 0;
let customDomainCache = new Map<string, string>();

const RESERVED_PLATFORM_PREFIXES = [
  '/api/',
  '/_next/',
  '/static/',
  '/uploads/',
  '/published/',
  '/store/',
  '/seller',
  '/admin',
  '/builder',
  '/preview',
  '/user',
  '/login',
  '/onboarding',
  '/health',
  '/track',
];

function isPlatformHost(bareHost: string): boolean {
  if (!bareHost) return true;
  if (bareHost === 'localhost' || bareHost === '127.0.0.1' || bareHost === '0.0.0.0') return true;
  if (bareHost.endsWith('.onrender.com') || bareHost.endsWith('.vercel.app')) return true;
  if (bareHost === 'sellerhub.in' || bareHost.endsWith('.sellerhub.in')) return true;
  return false;
}

function parseEnvDomainMap(): Record<string, string> {
  const raw = String(process.env.CUSTOM_DOMAIN_MAP || '').trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        const hostKey = String(k || '').trim().toLowerCase().replace(/^www\./, '');
        const slugVal = String(v || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
        if (hostKey && slugVal) out[hostKey] = slugVal;
      }
      return out;
    }
  } catch {
    const out: Record<string, string> = {};
    for (const pair of raw.split(',')) {
      const [k, v] = pair.split('=');
      const hostKey = String(k || '').trim().toLowerCase().replace(/^www\./, '');
      const slugVal = String(v || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      if (hostKey && slugVal) out[hostKey] = slugVal;
    }
    return out;
  }
  return {};
}

async function resolveCustomDomainSlug(effectiveHost: string): Promise<string | null> {
  const bareHost = String(effectiveHost || '')
    .split(',')[0]
    .trim()
    .split(':')[0]
    .toLowerCase()
    .replace(/^www\./, '');
  if (isPlatformHost(bareHost)) return null;

  const envMap = parseEnvDomainMap();
  if (envMap[bareHost]) return envMap[bareHost];
  if (STATIC_CUSTOM_DOMAIN_MAP[bareHost]) return STATIC_CUSTOM_DOMAIN_MAP[bareHost];

  const now = Date.now();
  if (now - customDomainCacheAt < CUSTOM_DOMAIN_CACHE_TTL_MS && customDomainCache.has(bareHost)) {
    return customDomainCache.get(bareHost) || null;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return null;

  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 1500);
    const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/store_domains?select=domain_name,store_id&domain_type=eq.CUSTOM`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      signal: ac.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) return customDomainCache.get(bareHost) || null;
    const rows = (await res.json()) as Array<{ domain_name?: string; store_id?: string }>;
    const next = new Map<string, string>();
    for (const r of rows || []) {
      const dom = String(r?.domain_name || '').trim().toLowerCase().replace(/^www\./, '');
      const slug = String(r?.store_id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      if (dom && slug) next.set(dom, slug);
    }
    customDomainCache = next;
    customDomainCacheAt = now;
    return customDomainCache.get(bareHost) || null;
  } catch {
    return customDomainCache.get(bareHost) || null;
  }
}

// Web Crypto API helpers for edge runtime compatibility
async function getHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  return crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function generateCsrfToken(): Promise<string> {
  const timestamp = Date.now();
  const randomBytes = crypto.getRandomValues(new Uint8Array(16));
  const random = Array.from(randomBytes).map(b => b.toString(16).padStart(2, '0')).join('');
  const payload = `${timestamp}.${random}`;
  
  const key = await getHmacKey(CSRF_SECRET);
  const encoder = new TextEncoder();
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  const sig = Array.from(new Uint8Array(sigBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  
  return `${payload}.${sig}`;
}

async function verifyCsrfToken(token: string): Promise<boolean> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payload = `${parts[0]}.${parts[1]}`;
    const sig = parts[2];
    
    const key = await getHmacKey(CSRF_SECRET);
    const encoder = new TextEncoder();
    const expectedBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
    const expected = Array.from(new Uint8Array(expectedBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    
    // Timing-safe comparison
    if (expected.length !== sig.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) {
      diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
    }
    if (diff !== 0) return false;
    
    const timestamp = parseInt(parts[0], 10);
    if (Date.now() - timestamp > CSRF_TTL_MS) return false;
    return true;
  } catch {
    return false;
  }
}

function base64UrlToUint8Array(b64url: string): Uint8Array {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const base64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function isCsrfExempt(pathname: string): boolean {
  const exemptPaths = Array.from(CSRF_EXEMPT_PATHS);
  for (const exemptPath of exemptPaths) {
    if (pathname.startsWith(exemptPath)) return true;
  }
  return false;
}

function createCsrfErrorResponse(): NextResponse {
  const response = NextResponse.json(
    {
      success: false,
      message: 'Invalid CSRF token',
      error: { code: 'CSRF_INVALID', message: 'Invalid CSRF token' },
    },
    { status: 403 }
  );
  return response;
}

async function verifyAdminEdgeToken(token?: string): Promise<boolean> {
  try {
    const raw = String(token || '').trim();
    if (!raw.startsWith('sh_adm_')) return false;
    const rest = raw.slice('sh_adm_'.length);
    const dot = rest.indexOf('.');
    if (dot <= 0) return false;
    const encoded = rest.slice(0, dot);
    const sig = rest.slice(dot + 1);

    const secret =
      process.env.ADMIN_AUTH_SECRET ||
      process.env.ADMIN_API_TOKEN ||
      process.env.SELLER_AUTH_SECRET ||
      'sovereign_admin_auth_secret_key_2026';

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
    const expected = uint8ArrayToBase64Url(new Uint8Array(mac));
    if (expected.length !== sig.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
    if (diff !== 0) return false;

    const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(encoded));
    const payload = JSON.parse(payloadJson) as { email?: string; exp?: number };
    return Boolean(payload?.email && typeof payload?.exp === 'number' && payload.exp > Date.now());
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const method = request.method;

  // Skip middleware for static assets, images, and public files (but NOT /api/ anymore)
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/static/') ||
    pathname.startsWith('/public/') ||
    pathname === '/favicon.ico' ||
    pathname.match(/\.(ico|png|jpg|jpeg|gif|svg|webp|avif|css|js|woff|woff2|ttf|eot)$/)
  ) {
    return NextResponse.next();
  }

  // Block known exploit/vulnerability scanners & burst-limit abusive IPs on /api/*
  const userAgent = request.headers.get('user-agent') || '';
  if (userAgent && ABUSIVE_BOT_UA_RE.test(userAgent)) {
    return new NextResponse('Forbidden', { status: 403 });
  }
  if (
    pathname.startsWith('/api/') &&
    !pathname.startsWith('/api/health') &&
    !pathname.startsWith('/api/ready') &&
    !pathname.startsWith('/api/webhooks/') &&
    !pathname.startsWith('/api/realtime/')
  ) {
    const clientIp = String(request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'local')
      .split(',')[0]
      .trim();
    if (!checkEdgeRateLimit(clientIp)) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please slow down.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }
  }

  // Robust HTTPS detection for production (Render, Vercel, etc.)
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const host = request.headers.get('host') || '';
  const isLocalhost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const isHttps = forwardedProto === 'https' || 
                  request.nextUrl.protocol === 'https:' || 
                  (!isLocalhost && forwardedProto !== 'http');

  // CSRF protection for API routes
  if (pathname.startsWith('/api/')) {
    // Handle CSRF token generation endpoint
    if (pathname === '/api/csrf-token' && method === 'GET') {
      const existingToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
      const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';
      const isExistingValid = !forceRefresh && existingToken ? await verifyCsrfToken(existingToken) : false;
      const csrfToken = isExistingValid && existingToken ? existingToken : await generateCsrfToken();
      const response = NextResponse.json({ success: true, token: csrfToken });
      response.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
        httpOnly: true,
        secure: isHttps,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60, // 1 hour
      });
      return response;
    }

    // Validate CSRF for mutating methods on /api/* routes (except exempt paths)
    if (MUTATING_METHODS.has(method) && !isCsrfExempt(pathname)) {
      const secFetchSite = (request.headers.get('sec-fetch-site') || '').toLowerCase();
      const originHeader = request.headers.get('origin');
      const expectedOrigin = request.nextUrl.origin;
      const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
      const effectiveHost = forwardedHost || host;
      const proxyOrigin = effectiveHost ? `${isHttps ? 'https' : 'http'}://${effectiveHost}` : '';
      const isAllowedOrigin =
        !originHeader ||
        originHeader === expectedOrigin ||
        (Boolean(proxyOrigin) && originHeader === proxyOrigin) ||
        originHeader === `http://${effectiveHost}` ||
        originHeader === `https://${effectiveHost}`;

      // Hard block cross-site browser mutations unless explicitly Bearer-authenticated
      const authHeader = request.headers.get('authorization') || '';
      const hasBearerAuth = /^Bearer\s+\S+/i.test(authHeader);

      if (secFetchSite === 'cross-site' && !hasBearerAuth) {
        return createCsrfErrorResponse();
      }
      if (!isAllowedOrigin && !hasBearerAuth) {
        return createCsrfErrorResponse();
      }

      const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
      const headerToken = request.headers.get(CSRF_HEADER_NAME);

      const tokenValid = cookieToken ? await verifyCsrfToken(cookieToken) : false;
      const matchesCsrf = Boolean(cookieToken && headerToken && cookieToken === headerToken && tokenValid);

      const hasAnySessionCookie = SESSION_COOKIE_NAMES.some((name) =>
        Boolean(request.cookies.get(name)?.value)
      );

      // Require double-submit CSRF token whenever a session cookie or CSRF cookie is present
      // (unless stateless Bearer auth is used).
      if (!hasBearerAuth && !matchesCsrf) {
        if (hasAnySessionCookie || cookieToken) {
          return createCsrfErrorResponse();
        }
      }
    }

    // For non-mutating methods or exempt paths, continue to next middleware/handler
    return NextResponse.next();
  }

  // Ensure every page visit receives a valid double-submit csrf_token cookie on GET
  const ensureCsrfCookie = async (res: NextResponse): Promise<NextResponse> => {
    const existingCsrf = method === 'GET' ? request.cookies.get(CSRF_COOKIE_NAME)?.value : undefined;
    const isCsrfValid = existingCsrf ? await verifyCsrfToken(existingCsrf) : false;
    if (method === 'GET' && !isCsrfValid) {
      res.cookies.set(CSRF_COOKIE_NAME, await generateCsrfToken(), {
        httpOnly: true,
        secure: isHttps,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60, // 1 hour
      });
    }
    return res;
  };

  // Enforce server-side authentication on all protected /admin pages (including /admin/security/*)
  if ((pathname === '/admin' || pathname.startsWith('/admin/')) && !PUBLIC_ADMIN_PATHS.has(pathname)) {
    const cookieToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const valid = await verifyAdminEdgeToken(cookieToken);
    if (!valid) {
      const targetNext =
        pathname === '/admin/security' || pathname.startsWith('/admin/security/')
          ? '/admin?tab=security'
          : `${pathname}${search || ''}`;
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('next', targetNext);
      return NextResponse.redirect(loginUrl);
    }
    if (pathname === '/admin/security') {
      return NextResponse.redirect(new URL('/admin?tab=security', request.url));
    }
    if (pathname === '/admin/security/audit') {
      return NextResponse.redirect(new URL('/admin?tab=security&section=audit', request.url));
    }
  }

  // Multi-tenant custom domain routing (e.g. dtechcart.in -> clean root "/" with internal rewrite to /published/tkart/index.html)
  const effectivePageHost = request.headers.get('x-forwarded-host') || host;
  const barePageHost = String(effectivePageHost || '')
    .split(',')[0]
    .trim()
    .split(':')[0]
    .toLowerCase();
  const isCustomHost = !isPlatformHost(barePageHost.replace(/^www\./, ''));
  if (isCustomHost) {
    const mappedSlug = await resolveCustomDomainSlug(effectivePageHost);
    if (mappedSlug) {
      const originProto = isHttps ? 'https' : 'http';
      const canonicalHost = barePageHost || host;
      const toCleanCustomPath = (rawSub: string): string => {
        const cleaned = String(rawSub || '').replace(/^\/+|\/+$/g, '');
        if (!cleaned || /^index(?:\.html?)?$/i.test(cleaned)) return '/';
        return `/${cleaned.replace(/\.html?$/i, '')}`;
      };

      // 1. Permanently redirect ugly /published/<slug>/... HTML URLs to clean custom-domain paths (keep assets/data untouched!)
      const pubMatch = pathname.match(/^\/published\/([^/]+)(?:\/(.*))?$/i);
      if (pubMatch) {
        const urlSlug = pubMatch[1];
        const rest = String(pubMatch[2] || '').replace(/^\/+/, '');
        const isAssetOrData =
          rest.toLowerCase().startsWith('assets/') ||
          rest.toLowerCase().startsWith('data/') ||
          Boolean(rest.match(/\.(css|js|mjs|json|webmanifest|xml|txt|svg|png|jpg|jpeg|webp|gif|avif|ico|mp4|webm|mov|woff|woff2|ttf)$/i));
        if (!isAssetOrData && urlSlug.toLowerCase() === mappedSlug.toLowerCase()) {
          const cleanPath = toCleanCustomPath(rest);
          return NextResponse.redirect(
            new URL(`${cleanPath}${search || ''}`, `${originProto}://${canonicalHost}`),
            308
          );
        }
      }

      // 2. Permanently redirect ugly /store/<slug>/... URLs on the custom domain to clean paths
      const storeMatch = pathname.match(/^\/store\/([^/]+)(?:\/(.*))?$/i);
      if (storeMatch && storeMatch[1].toLowerCase() === mappedSlug.toLowerCase()) {
        const cleanPath = toCleanCustomPath(storeMatch[2] || '');
        return NextResponse.redirect(
          new URL(`${cleanPath}${search || ''}`, `${originProto}://${canonicalHost}`),
          308
        );
      }

      // 3. Redirect /index or /index.html on custom domain to clean "/"
      if (pathname === '/index' || pathname === '/index.html') {
        return NextResponse.redirect(
          new URL(`/${search || ''}`, `${originProto}://${canonicalHost}`),
          308
        );
      }

      // 4. Rewrite clean custom-domain page routes internally while keeping the browser URL spotless
      const isReservedPlatformPath = RESERVED_PLATFORM_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(prefix)
      );
      if (!isReservedPlatformPath) {
        let targetPath = '';
        if (pathname === '/') {
          targetPath = `/published/${mappedSlug}/index.html`;
        } else if (pathname.startsWith('/product/') || pathname === '/collections' || pathname.startsWith('/collections/')) {
          targetPath = `/store/${mappedSlug}${pathname}`;
        } else {
          const cleanSub = pathname.replace(/^\/+/, '');
          targetPath = `/published/${mappedSlug}/${cleanSub}`;
        }
        const targetUrl = new URL(`${targetPath}${search || ''}`, request.url);
        const reqHeaders = new Headers(request.headers);
        reqHeaders.set('x-sh-custom-domain-host', canonicalHost);
        reqHeaders.set('x-sh-custom-domain-slug', mappedSlug);
        return await ensureCsrfCookie(
          NextResponse.rewrite(targetUrl, { request: { headers: reqHeaders } })
        );
      }
    }
  }

  // Handle /index or root-level .html store pages (e.g. /index.html, /shop.html, /cart.html)
  if (
    pathname === '/index' ||
    (pathname.endsWith('.html') &&
      !pathname.startsWith('/preview') &&
      !pathname.startsWith('/published') &&
      !pathname.startsWith('/static'))
  ) {
    const cleanPath = pathname === '/index' ? '/index.html' : pathname;
    const targetUrl = new URL(`/preview${cleanPath}`, request.url);
    return await ensureCsrfCookie(NextResponse.rewrite(targetUrl));
  }

  return await ensureCsrfCookie(NextResponse.next());
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - static (local static files)
     * - favicon.ico (favicon file)
     * - Public file extensions
     * Note: /api/ routes are now handled by middleware for CSRF protection
     */
    '/((?!_next/static|_next/image|static|favicon.ico|.*\\.(?:ico|png|jpg|jpeg|gif|svg|webp|avif|css|js|woff|woff2|ttf|eot)$).*)',
  ],
};
