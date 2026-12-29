export function isLocalHostname(hostname: string): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/i.test(String(hostname || '').trim());
}

export function isPlatformStoreHostname(hostname: string): boolean {
  const bare = String(hostname || '').trim().toLowerCase().split(':')[0].replace(/^www\./, '');
  if (!bare || isLocalHostname(bare)) return true;
  if (bare.endsWith('.onrender.com') || bare.endsWith('.vercel.app')) return true;
  if (bare === 'sellerhub.in' || bare.endsWith('.sellerhub.in')) return true;
  return false;
}

function cleanCustomPagePath(rawPage?: string): string {
  const p = cleanPage(rawPage).replace(/\.html?$/i, '');
  if (!p || p.toLowerCase() === 'index') return '/';
  return `/${p}`;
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
 * - On a custom domain (explicit `options.customDomain`, browser origin, or request host),
 *   ALWAYS returns clean root URLs (`https://dtechcart.in/` or `https://dtechcart.in/shop`).
 * - On platform hosts (localhost / Render), routes through `/published/<slug>/<page>`.
 */
export function resolvePublishedStoreUrl(
  storeSlug: string,
  options?: {
    request?: { headers?: { get(name: string): string | null }; url?: string } | null;
    page?: string;
    port?: number;
    customDomain?: string | null;
  }
): string {
  const slug = cleanSlug(storeSlug);
  const page = options?.page ? cleanPage(options.page) : 'index.html';
  const relativePublished = `/published/${slug}/${page}`;

  // Explicit custom domain configured for this store
  const explicitCustom = String(options?.customDomain || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (explicitCustom && !isPlatformStoreHostname(explicitCustom)) {
    return `https://${explicitCustom}${cleanCustomPagePath(page)}`;
  }

  // Browser context: clean root path on custom domains, /published/<slug>/<page> on platform hosts
  if (typeof window !== 'undefined' && window.location) {
    if (!isPlatformStoreHostname(window.location.hostname)) {
      return `${window.location.origin}${cleanCustomPagePath(page)}`;
    }
    return `${window.location.origin}${relativePublished}`;
  }

  // Server request origin context (e.g. Render https://seller-j37x.onrender.com or custom domain https://dtechcart.in)
  const reqOrigin = getRequestOrigin(options?.request);
  if (reqOrigin) {
    try {
      const u = new URL(reqOrigin);
      if (!isPlatformStoreHostname(u.hostname)) {
        return `${u.origin}${cleanCustomPagePath(page)}`;
      }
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
