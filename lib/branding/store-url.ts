export function isLocalHostname(hostname: string): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/i.test(String(hostname || '').trim());
}

function cleanSlug(rawSlug: string): string {
  return String(rawSlug || 'artisancrafts')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '') || 'artisancrafts';
}

function cleanPage(rawPage?: string): string {
  const trimmed = String(rawPage || '').trim().replace(/^\/+/, '');
  return trimmed || 'index.html';
}

export function getRequestOrigin(
  request?: { headers?: { get(name: string): string | null }; url?: string } | null
): string {
  const hdrs = request?.headers;
  const xfHost = hdrs?.get('x-forwarded-host')?.split(',')[0]?.trim();
  const rawHost = xfHost || hdrs?.get('host')?.trim() || '';
  if (rawHost) {
    const hostname = rawHost.split(':')[0] || '';
    const xfProto = hdrs?.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const proto = xfProto || (isLocalHostname(hostname) ? 'http' : 'https');
    return `${proto}://${rawHost}`;
  }
  if (request?.url) {
    try {
      const u = new URL(request.url);
      return u.origin;
    } catch {}
  }
  return '';
}

function normalizeExplicitCloudBase(): string {
  const raw =
    process.env.RENDER_EXTERNAL_URL ||
    process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    '';
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    return isLocalHostname(u.hostname) ? '' : u.origin;
  } catch {
    return '';
  }
}

/**
 * Resolves the browser-accessible live storefront URL for a store slug:
 * - Always routes through the running Next.js app's unified `/published/<slug>/<page>`
 *   endpoint on the current origin (both locally, e.g. `http://localhost:3000/published/<slug>/index.html`,
 *   and on Render, e.g. `https://seller-j37x.onrender.com/published/<slug>/index.html`),
 *   so published & future-published stores never hit an unstarted `localhost:4100` server (`ERR_CONNECTION_REFUSED`).
 */
export function resolvePublishedStoreUrl(
  storeSlug: string,
  options?: {
    request?: { headers?: { get(name: string): string | null }; url?: string } | null;
    page?: string;
    port?: number;
  }
): string {
  const slug = cleanSlug(storeSlug);
  const page = options?.page ? cleanPage(options.page) : 'index.html';
  const relativePublished = `/published/${slug}/${page}`;

  // Browser context: always bind to the active origin (works on localhost:3000, 127.0.0.1, Render, custom domains)
  if (typeof window !== 'undefined' && window.location) {
    return `${window.location.origin}${relativePublished}`;
  }

  // Server request origin context (e.g. Render https://seller-j37x.onrender.com or local http://localhost:3000)
  const reqOrigin = getRequestOrigin(options?.request);
  if (reqOrigin) {
    try {
      const u = new URL(reqOrigin);
      const isInternalRenderLoopback =
        isLocalHostname(u.hostname) &&
        (process.env.RENDER === 'true' || Boolean(process.env.RENDER_SERVICE_ID) || u.port === '10000' || u.port === '4100');
      if (!isInternalRenderLoopback) {
        return `${u.origin}${relativePublished}`;
      }
    } catch {}
  }

  // Explicit production env (Render sets RENDER_EXTERNAL_URL and RENDER=true)
  const cloudBase = normalizeExplicitCloudBase();
  if (cloudBase) {
    return `${cloudBase}${relativePublished}`;
  }

  return relativePublished;
}

/**
 * Sanitizes any persisted URL (including legacy `http://localhost:4100/<slug>` strings
 * saved in DB/localStorage) so both local & Render sessions open the unified `/published/<slug>/...` route.
 */
export function normalizePublishedStoreHref(
  rawUrl: string | undefined | null,
  storeSlug: string,
  page = 'index.html'
): string {
  const fallback = resolvePublishedStoreUrl(storeSlug, { page });
  const raw = String(rawUrl || '').trim();
  if (!raw) return fallback;

  const hasWindow = typeof window !== 'undefined' && Boolean(window.location);
  const isLocalClient = hasWindow
    ? isLocalHostname(window.location.hostname)
    : process.env.RENDER !== 'true' && !normalizeExplicitCloudBase();
  const activePort = hasWindow ? String(window.location.port || '') : '';

  const localMatch = raw.match(/^https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::(\d+))?\/([^?#\s]*)(.*)$/i);
  if (localMatch) {
    const rawPort = String(localMatch[1] || '');
    const tailStr = String(localMatch[2] || '');
    const suffix = localMatch[3] || '';
    const isAlreadyPublishedRoute = /^published\//i.test(tailStr);
    const shouldRewrite =
      !isLocalClient ||
      rawPort === '4100' ||
      rawPort === '10000' ||
      !isAlreadyPublishedRoute ||
      (activePort && rawPort && rawPort !== activePort);

    if (shouldRewrite) {
      const tailParts = tailStr.replace(/^published\//i, '').split('/').filter(Boolean);
      const extractedSlug = cleanSlug(tailParts[0] || storeSlug);
      const extractedPage = tailParts.slice(1).join('/') || page || 'index.html';
      const baseOrigin = hasWindow
        ? window.location.origin
        : normalizeExplicitCloudBase();
      return `${baseOrigin}/published/${extractedSlug}/${extractedPage}${suffix}`;
    }
  }
  return raw;
}
