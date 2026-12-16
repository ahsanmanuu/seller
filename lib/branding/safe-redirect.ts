import { NextResponse } from 'next/server';
import { isLocalHostname } from './store-url';

export function resolveExternalOriginForRedirect(
  request?: { headers?: { get(name: string): string | null }; url?: string } | null
): string {
  const hdrs = request?.headers;
  const xfHost = hdrs?.get('x-forwarded-host')?.split(',')[0]?.trim() || '';
  const xfHostname = xfHost.split(':')[0] || '';
  const xfProto = hdrs?.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (xfHost && !isLocalHostname(xfHostname)) {
    return `${xfProto || 'https'}://${xfHost}`;
  }
  const rawHost = hdrs?.get('host')?.trim() || '';
  const hostHostname = rawHost.split(':')[0] || '';
  if (rawHost && !isLocalHostname(hostHostname)) {
    return `${xfProto || 'https'}://${rawHost}`;
  }
  if (request?.url) {
    try {
      const u = new URL(request.url);
      if (!isLocalHostname(u.hostname)) return u.origin;
    } catch {}
  }
  const envOriginRaw =
    process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    '';
  const envTrimmed = String(envOriginRaw || '').trim().replace(/\/+$/, '');
  if (envTrimmed) {
    try {
      const u = new URL(envTrimmed);
      if (!isLocalHostname(u.hostname)) return u.origin;
    } catch {}
  }
  return '';
}

/**
 * Safe HTTP redirect helper that NEVER resolves redirects against Render's internal
 * `localhost:10000` container URL. Uses the real external origin (`x-forwarded-host` /
 * `RENDER_EXTERNAL_URL`) or a relative `Location` header in cloud environments, while
 * preserving `new URL(path, request.url)` in standard local dev / Vitest (`localhost:3000`).
 */
export function safeExternalRedirect(
  targetPath: string,
  request?: { headers?: { get(name: string): string | null }; url?: string } | null,
  status = 307,
  extraHeaders?: Record<string, string>
): NextResponse {
  const cleanTarget =
    targetPath.startsWith('http://') || targetPath.startsWith('https://')
      ? targetPath
      : targetPath.startsWith('/')
        ? targetPath
        : `/${targetPath}`;

  const externalOrigin = resolveExternalOriginForRedirect(request);
  if (externalOrigin) {
    const dest = cleanTarget.startsWith('http')
      ? cleanTarget
      : new URL(cleanTarget, externalOrigin).toString();
    return NextResponse.redirect(dest, { status, headers: extraHeaders });
  }

  let isContainerLocal10000 = false;
  if (request?.url) {
    try {
      const u = new URL(request.url);
      isContainerLocal10000 = isLocalHostname(u.hostname) && u.port === '10000';
    } catch {}
  }

  if (isContainerLocal10000 || process.env.RENDER === 'true' || Boolean(process.env.RENDER_SERVICE_ID)) {
    const headers = new Headers(extraHeaders);
    headers.set('Location', cleanTarget);
    return new NextResponse(null, { status, headers });
  }

  if (request?.url && !cleanTarget.startsWith('http')) {
    return NextResponse.redirect(new URL(cleanTarget, request.url), { status, headers: extraHeaders });
  }

  const headers = new Headers(extraHeaders);
  headers.set('Location', cleanTarget);
  return new NextResponse(null, { status, headers });
}
