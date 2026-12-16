import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ADMIN_SESSION_COOKIE = 'sellerhub_admin_session';
const PUBLIC_ADMIN_PATHS = new Set([
  '/admin/login',
  '/admin/forgot-passkey',
  '/admin/reset-passkey',
]);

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

  // Skip middleware for static assets, images, and public files
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/static/') ||
    pathname.startsWith('/public/') ||
    pathname === '/favicon.ico' ||
    pathname.startsWith('/api/') ||
    pathname.match(/\.(ico|png|jpg|jpeg|gif|svg|webp|avif|css|js|woff|woff2|ttf|eot)$/)
  ) {
    return NextResponse.next();
  }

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
    return NextResponse.rewrite(targetUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - static (local static files)
     * - favicon.ico (favicon file)
     * - Public file extensions
     */
    '/((?!api|_next/static|_next/image|static|favicon.ico|.*\\.(?:ico|png|jpg|jpeg|gif|svg|webp|avif|css|js|woff|woff2|ttf|eot)$).*)',
  ],
};
