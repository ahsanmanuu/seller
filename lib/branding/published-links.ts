import { getTenantStoreAliases, isTenantMatch } from '@/lib/security/tenant';

export interface ResolvedPublishedTarget {
  fileName: string;
  hash?: string;
  queryAdditions?: Record<string, string>;
  fallbackFiles: string[];
  unifiedUserView?: string;
}

const UNIFIED_USER_ROUTE_MAP: Record<string, string> = {
  dashboard: 'dashboard',
  'user-dashboard': 'dashboard',
  'my-account': 'dashboard',
  orders: 'orders',
  'my-orders': 'orders',
  tickets: 'tickets',
  'support-tickets': 'tickets',
  warranty: 'warranty',
  warranties: 'warranty',
  wallet: 'wallet',
  reviews: 'reviews',
  feedback: 'reviews',
  profile: 'profile',
  addresses: 'address-book',
  'address-book': 'address-book',
};

/**
 * Resolves a sub-path inside `/published/<slug>/...` or `/store/<slug>/...` to a unified
 * Landing Page user portal path (`/user/dashboard`, `/user/orders`, etc.) when applicable.
 */
export function resolveUnifiedUserPortalRoute(rawPath: string): string | null {
  const clean = String(rawPath || '')
    .split('#')[0]
    .split('?')[0]
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.html?$/i, '')
    .toLowerCase();
  if (!clean) return null;
  if (clean.startsWith('user/')) {
    const sub = clean.slice('user/'.length);
    return UNIFIED_USER_ROUTE_MAP[sub] || (sub === 'user' ? 'dashboard' : null);
  }
  return UNIFIED_USER_ROUTE_MAP[clean] || null;
}

const ALIAS_TO_FILE: Record<string, { fileName: string; hash?: string; fallbacks?: string[] }> = {
  '': { fileName: 'index.html' },
  home: { fileName: 'index.html' },
  index: { fileName: 'index.html' },
  shop: { fileName: 'shop.html' },
  products: { fileName: 'shop.html' },
  'product-list': { fileName: 'shop.html' },
  catalog: { fileName: 'shop.html' },
  collections: { fileName: 'shop.html' },
  collection: { fileName: 'shop.html' },
  about: { fileName: 'about.html' },
  'about-us': { fileName: 'about.html' },
  atelier: { fileName: 'about.html', fallbacks: ['story.html'] },
  story: { fileName: 'story.html', fallbacks: ['about.html'] },
  'our-story': { fileName: 'story.html', fallbacks: ['about.html'] },
  heritage: { fileName: 'story.html', fallbacks: ['about.html'] },
  'brand-story': { fileName: 'story.html', fallbacks: ['about.html'] },
  contact: { fileName: 'contact.html' },
  'contact-us': { fileName: 'contact.html' },
  concierge: { fileName: 'contact.html' },
  support: { fileName: 'contact.html' },
  faq: { fileName: 'faq.html' },
  faqs: { fileName: 'faq.html' },
  help: { fileName: 'faq.html' },
  cart: { fileName: 'cart.html' },
  bag: { fileName: 'cart.html' },
  'shopping-bag': { fileName: 'cart.html' },
  checkout: { fileName: 'checkout.html' },
  product: { fileName: 'product.html' },
  login: { fileName: 'login.html' },
  signin: { fileName: 'login.html' },
  'sign-in': { fileName: 'login.html' },
  register: { fileName: 'register.html' },
  signup: { fileName: 'register.html' },
  'sign-up': { fileName: 'register.html' },
  account: { fileName: 'account.html' },
  profile: { fileName: 'account.html', hash: '#profile' },
  orders: { fileName: 'account.html', hash: '#orders' },
  wallet: { fileName: 'account.html', hash: '#wallet' },
  addresses: { fileName: 'account.html', hash: '#addresses' },
  wishlist: { fileName: 'wishlist.html', fallbacks: ['account.html'], hash: '' },
  saved: { fileName: 'wishlist.html', fallbacks: ['account.html'], hash: '' },
  privacy: { fileName: 'privacy.html' },
  'privacy-policy': { fileName: 'privacy.html' },
  terms: { fileName: 'terms.html' },
  'terms-of-service': { fileName: 'terms.html' },
  'terms-and-conditions': { fileName: 'terms.html' },
  'transit-insurance': { fileName: 'transit-insurance.html' },
  shipping: { fileName: 'transit-insurance.html' },
  'shipping-policy': { fileName: 'transit-insurance.html' },
  'custom-policy': { fileName: 'custom-policy.html' },
};

const PLATFORM_PREFIXES = new Set([
  'api',
  'admin',
  'builder',
  'preview',
  'published',
  'store',
  'static',
  'uploads',
  'assets',
  '_next',
]);

/**
 * Resolves a sub-page slug/path inside a published store into canonical `.html` filenames and fallback candidates.
 */
export function resolvePublishedPageTarget(rawPath: string): ResolvedPublishedTarget {
  const clean = String(rawPath || '')
    .split('#')[0]
    .split('?')[0]
    .replace(/^\/+|\/+$/g, '')
    .replace(/\\/g, '/');

  if (!clean) {
    return { fileName: 'index.html', fallbackFiles: [] };
  }

  // Dynamic nested product or collection paths: product/<id>, collections/<id>
  const parts = clean.split('/').filter(Boolean);
  if (parts.length >= 2) {
    const head = parts[0].toLowerCase();
    const rest = parts.slice(1).join('/');
    if (head === 'product' || head === 'products') {
      return {
        fileName: 'product.html',
        queryAdditions: { id: rest },
        fallbackFiles: ['shop.html'],
      };
    }
    if (head === 'collections' || head === 'collection' || head === 'category') {
      return {
        fileName: 'shop.html',
        queryAdditions: { collection: rest },
        fallbackFiles: [],
      };
    }
    if (head === 'pages' && parts.length === 2) {
      const slug = parts[1].replace(/\.html$/i, '').toLowerCase();
      const alias = ALIAS_TO_FILE[slug];
      if (alias) {
        return {
          fileName: alias.fileName,
          hash: alias.hash,
          fallbackFiles: alias.fallbacks || [],
        };
      }
      return {
        fileName: `${slug}.html`,
        fallbackFiles: ['index.html'],
      };
    }
  }

  // Exact filename with .html
  if (/\.html?$/i.test(clean)) {
    const normalizedHtml = clean.replace(/\.htm$/i, '.html');
    const stem = normalizedHtml.replace(/\.html$/i, '').toLowerCase();
    const alias = ALIAS_TO_FILE[stem];
    const fallbacks = [...(alias?.fallbacks || [])];
    if (alias && alias.fileName !== normalizedHtml && !fallbacks.includes(alias.fileName)) {
      fallbacks.unshift(alias.fileName);
    }
    return {
      fileName: normalizedHtml,
      fallbackFiles: fallbacks,
    };
  }

  const lower = clean.toLowerCase();
  const alias = ALIAS_TO_FILE[lower];
  if (alias) {
    const fallbacks = [...(alias.fallbacks || [])];
    const directHtml = `${lower}.html`;
    if (directHtml !== alias.fileName && !fallbacks.includes(directHtml)) {
      fallbacks.push(directHtml);
    }
    return {
      fileName: alias.fileName,
      hash: alias.hash,
      fallbackFiles: fallbacks,
    };
  }

  // Single custom slug (e.g. "e2e-custom-warranty" or "bridal-collection")
  const safeCustom = clean
    .replace(/[^a-z0-9._/-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  return {
    fileName: `${safeCustom || 'index'}.html`,
    fallbackFiles: [],
  };
}

/**
 * Rewrites internal storefront hrefs inside generated static HTML so clicking `/shop`, `/story`, `/about`,
 * `/contact`, `/faq`, `/wishlist`, `/cart`, `/checkout`, `/product/<id>`, etc. navigates to the published
 * store's `.html` sibling pages instead of hitting root-relative Next.js 404 routes on Render.
 */
export function normalizePublishedInternalHref(
  rawHref: string,
  storeSlug?: string,
  knownPageFiles?: Set<string>
): string {
  const href = String(rawHref || '').trim();
  if (!href) return href;

  // Preserve anchors, mail/tel/js/data protocols, and query-only links
  if (
    href.startsWith('#') ||
    href.startsWith('?') ||
    /^(mailto:|tel:|javascript:|data:|blob:)/i.test(href)
  ) {
    return href;
  }

  // Rewrite legacy localhost:4100/store/<slug>/... or http(s)://.../published/<storeSlug>/<page>
  if (/^https?:\/\//i.test(href) || href.startsWith('//')) {
    try {
      const parsed = new URL(href.startsWith('//') ? `https:${href}` : href);
      const isLocalStoreOrigin =
        parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      if (isLocalStoreOrigin && storeSlug) {
        const segs = parsed.pathname.split('/').filter(Boolean);
        if (segs.length >= 1) {
          const maybeAlias =
            segs[0] === 'published' || segs[0] === 'store' ? segs[1] : segs[0];
          const restSegs =
            segs[0] === 'published' || segs[0] === 'store' ? segs.slice(2) : segs.slice(1);
          const aliases = getTenantStoreAliases(storeSlug);
          if (maybeAlias && aliases.some((a) => isTenantMatch(a, maybeAlias))) {
            const sub = restSegs.join('/') || 'index.html';
            const resolved = resolvePublishedPageTarget(sub);
            const params = new URLSearchParams(parsed.search);
            if (resolved.queryAdditions) {
              for (const [k, v] of Object.entries(resolved.queryAdditions)) {
                if (!params.has(k)) params.set(k, v);
              }
            }
            const qs = params.toString() ? `?${params.toString()}` : '';
            const hash = parsed.hash || resolved.hash || '';
            return `${resolved.fileName}${qs}${hash}`;
          }
        }
      }
    } catch { }
    return href;
  }

  // Split query and hash cleanly
  const hashIdx = href.indexOf('#');
  const hashPart = hashIdx >= 0 ? href.slice(hashIdx) : '';
  const withoutHash = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
  const qIdx = withoutHash.indexOf('?');
  const queryPart = qIdx >= 0 ? withoutHash.slice(qIdx) : '';
  const pathPart = (qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash).trim();

  if (!pathPart) return href;

  // Keep relative assets, images, manifests untouched
  if (
    pathPart.startsWith('assets/') ||
    pathPart.startsWith('./assets/') ||
    pathPart.endsWith('.css') ||
    pathPart.endsWith('.js') ||
    pathPart.endsWith('.json') ||
    pathPart.endsWith('.svg') ||
    pathPart.endsWith('.png') ||
    pathPart.endsWith('.jpg') ||
    pathPart.endsWith('.jpeg') ||
    pathPart.endsWith('.webp') ||
    pathPart.endsWith('.ico') ||
    pathPart.endsWith('.webmanifest')
  ) {
    return href;
  }

  // Rewrite `/published/<sameStore>/<subpage>` (with or without `.html`)
  if (pathPart.startsWith('/published/')) {
    const segs = pathPart.split('/').filter(Boolean);
    if (segs.length === 2) {
      return `index.html${queryPart}${hashPart}`;
    }
    if (segs.length >= 3 && storeSlug && isTenantMatch(segs[1], storeSlug)) {
      const sub = segs.slice(2).join('/');
      if (sub.startsWith('assets/')) return `${sub}${queryPart}${hashPart}`;
      const resolved = resolvePublishedPageTarget(sub);
      return mergeResolvedTarget(resolved, queryPart, hashPart);
    }
    if (segs.length >= 3 && !path.posixExt(segs[segs.length - 1])) {
      const sub = segs.slice(2).join('/');
      const resolved = resolvePublishedPageTarget(sub);
      return `/published/${segs[1]}/${resolved.fileName}${queryPart}${hashPart || resolved.hash || ''}`;
    }
    return href;
  }

  // Rewrite `/store/<storeSlug>/<subpage>` to `.html` when referring to the same published store
  if (pathPart.startsWith('/store/')) {
    const segs = pathPart.split('/').filter(Boolean);
    if (segs.length === 2 && storeSlug && isTenantMatch(segs[1], storeSlug)) {
      return `index.html${queryPart}${hashPart}`;
    }
    if (segs.length >= 3 && storeSlug && isTenantMatch(segs[1], storeSlug)) {
      const resolved = resolvePublishedPageTarget(segs.slice(2).join('/'));
      return mergeResolvedTarget(resolved, queryPart, hashPart);
    }
    return href;
  }

  // Root-relative path starting with `/` (e.g. `/`, `/shop`, `/story`, `/about`, `/contact`, `/faq`)
  if (pathPart.startsWith('/')) {
    if (pathPart === '/') {
      return `index.html${queryPart}${hashPart}`;
    }
    const cleanLead = pathPart.replace(/^\/+/, '');
    const firstSeg = cleanLead.split('/')[0]?.toLowerCase() || '';
    if (PLATFORM_PREFIXES.has(firstSeg)) {
      return href;
    }

    const cleanStem = cleanLead.replace(/\/+$/, '').toLowerCase();
    const isKnownAlias = Object.prototype.hasOwnProperty.call(ALIAS_TO_FILE, cleanStem);
    const isDynamicStorePath =
      cleanStem.startsWith('product/') ||
      cleanStem.startsWith('products/') ||
      cleanStem.startsWith('collections/') ||
      cleanStem.startsWith('collection/') ||
      cleanStem.startsWith('pages/');
    const resolved = resolvePublishedPageTarget(cleanLead);
    const isKnownCustomFile = knownPageFiles
      ? knownPageFiles.has(resolved.fileName.toLowerCase()) ||
        knownPageFiles.has(cleanLead.replace(/\.html$/i, '').toLowerCase() + '.html')
      : false;

    if (isKnownAlias || isDynamicStorePath || isKnownCustomFile || cleanLead.endsWith('.html')) {
      return mergeResolvedTarget(resolved, queryPart, hashPart);
    }

    // Any single-segment path like `/heritage-crafts` inside a published storefront is treated as a sub-page `.html`
    if (!cleanLead.includes('/')) {
      return mergeResolvedTarget(resolved, queryPart, hashPart);
    }
    return href;
  }

  // Relative extensionless href like `story` or `shop` or `about`
  if (!pathPart.includes('.') && !pathPart.startsWith('./') && !pathPart.startsWith('../')) {
    const lower = pathPart.replace(/\/+$/, '').toLowerCase();
    if (
      Object.prototype.hasOwnProperty.call(ALIAS_TO_FILE, lower) ||
      (knownPageFiles && knownPageFiles.has(`${lower}.html`))
    ) {
      const resolved = resolvePublishedPageTarget(lower);
      return mergeResolvedTarget(resolved, queryPart, hashPart);
    }
  }

  return href;
}

const path = {
  posixExt(seg: string): string {
    const idx = seg.lastIndexOf('.');
    return idx > 0 ? seg.slice(idx) : '';
  },
};

function mergeResolvedTarget(
  resolved: ResolvedPublishedTarget,
  queryPart: string,
  hashPart: string
): string {
  let finalQuery = queryPart;
  if (resolved.queryAdditions && Object.keys(resolved.queryAdditions).length > 0) {
    const params = new URLSearchParams(queryPart.startsWith('?') ? queryPart.slice(1) : queryPart);
    for (const [k, v] of Object.entries(resolved.queryAdditions)) {
      if (!params.has(k)) params.set(k, v);
    }
    const str = params.toString();
    finalQuery = str ? `?${str}` : '';
  }
  const finalHash = hashPart || resolved.hash || '';
  return `${resolved.fileName}${finalQuery}${finalHash}`;
}

/**
 * Rewrites all internal anchor `href="..."` attributes inside rendered storefront HTML.
 */
export function normalizePublishedHtmlLinks(
  html: string,
  storeSlug?: string,
  knownPageFiles?: Set<string>
): string {
  if (!html || typeof html !== 'string') return html;
  return html.replace(/(<a\b[^>]*?\bhref=)(["'])([^"']*)(\2)/gi, (match, prefix, quote, rawHref, closeQuote) => {
    const rewritten = normalizePublishedInternalHref(rawHref, storeSlug, knownPageFiles);
    if (rewritten === rawHref) return match;
    return `${prefix}${quote}${rewritten}${closeQuote}`;
  });
}
