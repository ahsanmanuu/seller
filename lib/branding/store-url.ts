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
    process.env.NEXT_PUBLIC_PUBLISHED_BASE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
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
 * - On Render / any non-localhost host / NEXT_PUBLIC_PUBLISHED_BASE_URL:
 *   `<origin>/published/<slug>/<page>` (or relative `/published/<slug>/<page>`)
 *   so clicking a published storefront on Render never hits `localhost:4100` (`ERR_CONNECTION_REFUSED`).
 * - Locally (`localhost` / `127.0.0.1` and not RENDER): `http://localhost:<port>/<slug>`.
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
  const page = options?.page ? cleanPage(options.page) : '';
  const port = Number(options?.port || 4100);

  // Browser context
  if (typeof window !== 'undefined' && window.location) {
    if (!isLocalHostname(window.location.hostname)) {
      return `${window.location.origin}/published/${slug}/${page || 'index.html'}`;
    }
    return `http://localhost:${port}/${slug}${page && page !== 'index.html' ? `/${page}` : ''}`;
  }

  // Server request origin context (e.g. Render https://seller-j37x.onrender.com)
  const reqOrigin = getRequestOrigin(options?.request);
  if (reqOrigin) {
    try {
      const u = new URL(reqOrigin);
      if (!isLocalHostname(u.hostname)) {
        return `${u.origin}/published/${slug}/${page || 'index.html'}`;
      }
    } catch {}
  }

  // Explicit production env (Render sets RENDER_EXTERNAL_URL and RENDER=true)
  const cloudBase = normalizeExplicitCloudBase();
  if (cloudBase) {
    return `${cloudBase}/published/${slug}/${page || 'index.html'}`;
  }
  if (process.env.RENDER === 'true' || process.env.RENDER_SERVICE_ID) {
    return `/published/${slug}/${page || 'index.html'}`;
  }

  return `http://localhost:${port}/${slug}${page && page !== 'index.html' ? `/${page}` : ''}`;
}

/**
 * Sanitizes any persisted URL (including legacy `http://localhost:4100/<slug>` strings
 * saved in DB/localStorage) so remote/Render sessions never open `localhost:4100`.
 */
export function normalizePublishedStoreHref(
  rawUrl: string | undefined | null,
  storeSlug: string,
  page = 'index.html'
): string {
  const fallback = resolvePublishedStoreUrl(storeSlug, { page });
  const raw = String(rawUrl || '').trim();
  if (!raw) return fallback;

  const isLocalClient =
    typeof window !== 'undefined' && window.location
      ? isLocalHostname(window.location.hostname)
      : process.env.RENDER !== 'true' && !normalizeExplicitCloudBase();

  const localMatch = raw.match(/^https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?\/([^?#\s]+)(.*)$/i);
  if (localMatch && !isLocalClient) {
    const tailParts = localMatch[1].split('/').filter(Boolean);
    const extractedSlug = cleanSlug(tailParts[0] || storeSlug);
    const extractedPage = tailParts.slice(1).join('/') || page || 'index.html';
    const suffix = localMatch[2] || '';
    const baseOrigin =
      typeof window !== 'undefined' && window.location && !isLocalHostname(window.location.hostname)
        ? window.location.origin
        : normalizeExplicitCloudBase();
    return `${baseOrigin}/published/${extractedSlug}/${extractedPage}${suffix}`;
  }
  return raw;
}
