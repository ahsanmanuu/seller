import type { StoreBlueprint } from '../schemas/blueprint';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';

export function isLegacyArtisanStore(storeSlugOrId?: string | null): boolean {
  if (!storeSlugOrId) return false;
  return isTenantMatch('artisancrafts', storeSlugOrId);
}

export function isGenericFaviconPlaceholder(url?: string | null): boolean {
  const clean = String(url || '').trim();
  if (!clean) return true;
  const lower = clean.toLowerCase();
  return (
    lower === '/favicon.ico' ||
    lower === 'favicon.ico' ||
    lower === 'assets/images/favicon.svg' ||
    lower === '/assets/images/favicon.svg'
  );
}

export function isSampleArtisanLogoPlaceholder(url?: string | null, storeSlug?: string | null): boolean {
  if (!url || isLegacyArtisanStore(storeSlug)) return false;
  const clean = String(url).trim().toLowerCase();
  return clean === '/assets/logo.svg' || clean.endsWith('/assets/logo.svg');
}

export function isPlaceholderArtisanBrand(text?: string | null, storeSlug?: string | null): boolean {
  if (!text || isLegacyArtisanStore(storeSlug)) return false;
  const lower = text.toLowerCase().trim();
  return (
    lower.includes('artisancrafts') ||
    lower.includes('artisan crafts') ||
    lower.includes('artisanhub') ||
    lower.includes('priya@artisancrafts') ||
    lower.includes('by priya') ||
    lower === 'sovereign store' ||
    lower === 'sovereign artisan store' ||
    lower === 'sovereign heritage crafts' ||
    lower === 'my store'
  );
}

export function formatStoreSlugAsName(storeSlug?: string | null): string {
  const clean = String(storeSlug || '')
    .trim()
    .replace(/^store[_-]/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!clean) return 'Online Store';
  return clean.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Replaces leaked ArtisanCrafts brand references in text/descriptions/titles
 * when operating on any non-Artisan tenant store.
 */
export function sanitizeBrandCopy(
  rawText: string | undefined | null,
  storeName: string,
  storeSlug?: string | null,
  category?: string
): string {
  const trimmed = String(rawText || '').trim();
  const safeStoreName = String(storeName || storeSlug || 'SellerHub Store').trim() || 'SellerHub Store';
  if (!trimmed) return '';
  if (isLegacyArtisanStore(storeSlug)) return trimmed;

  const isLegacyTemplateDesc =
    /sovereign marketplace for royal heritage indian brassware/i.test(trimmed) ||
    /explore authentic gi-tagged brassware, banarasi silks, and tribal decor/i.test(trimmed);
  if (isLegacyTemplateDesc) {
    return category
      ? `${safeStoreName} — Curated ${category} storefront.`
      : `${safeStoreName} — Official curated online storefront.`;
  }

  return trimmed
    .replace(/ArtisanCrafts by Priya/gi, safeStoreName)
    .replace(/ArtisanCrafts/gi, safeStoreName)
    .replace(/Artisan Crafts/gi, safeStoreName)
    .replace(/ArtisanHub/gi, safeStoreName)
    .replace(/SellerHub Artisan Store/gi, safeStoreName)
    .replace(/SellerHub Heritage Crafts/gi, safeStoreName)
    .replace(/SellerHub Store/gi, safeStoreName);
}

const GENERIC_HOME_PATTERNS = [
  /^home$/i,
  /^home\s*[-|—]\s*/i,
  /handcrafted royal brassware & handloom/i,
  /generational indian artistry/i,
];

/**
 * Computes a clean, store-branded browser tab title where the active store name
 * always appears clearly on published and preview pages.
 */
export function formatBrowserTabTitle(params: {
  pageTitle?: string | null;
  seoTitle?: string | null;
  storeName: string;
  storeSlug?: string | null;
  pageName?: string | null;
  pagePath?: string | null;
  category?: string | null;
}): string {
  const safeStoreName = String(params.storeName || params.storeSlug || 'SellerHub Store').trim() || 'SellerHub Store';
  const rawCandidate = String(params.seoTitle || params.pageTitle || '').trim();
  const sanitized = sanitizeBrandCopy(rawCandidate, safeStoreName, params.storeSlug, params.category || undefined);

  const isHome = params.pagePath === '/' || params.pagePath === '/index.html' || params.pageName?.toLowerCase() === 'home';
  const storeLower = safeStoreName.toLowerCase();

  if (sanitized && !isLegacyArtisanStore(params.storeSlug)) {
    const looksGenericSample =
      isPlaceholderArtisanBrand(rawCandidate, params.storeSlug) &&
      GENERIC_HOME_PATTERNS.some((rx) => rx.test(rawCandidate));

    if (looksGenericSample && isHome) {
      return params.category
        ? `${safeStoreName} — ${params.category}`
        : `${safeStoreName} — Official Store`;
    }

    if (sanitized.toLowerCase().includes(storeLower)) {
      return sanitized;
    }

    if (isHome) {
      if (GENERIC_HOME_PATTERNS.some((rx) => rx.test(sanitized))) {
        return params.category
          ? `${safeStoreName} — ${params.category}`
          : `${safeStoreName} — Official Store`;
      }
      return `${safeStoreName} — ${sanitized}`;
    }

    return `${safeStoreName} — ${sanitized}`;
  }

  if (sanitized && isLegacyArtisanStore(params.storeSlug)) {
    return sanitized;
  }

  const label = String(params.pageName || '').trim();
  if (isHome || !label || label.toLowerCase() === 'home') {
    return params.category
      ? `${safeStoreName} — ${params.category}`
      : `${safeStoreName} — Official Store`;
  }
  return `${safeStoreName} — ${label}`;
}

/**
 * Derives 1–2 crisp uppercase initials for a store monogram favicon.
 */
export function getStoreMonogram(storeName?: string | null, storeSlug?: string | null): string {
  const source = String(storeName || storeSlug || 'ST')
    .replace(/[^a-zA-Z0-9\s-]+/g, ' ')
    .trim();
  if (!source) return 'ST';
  const words = source.split(/[\s-]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const cleanWord = words[0] || source;
  return cleanWord.slice(0, 2).toUpperCase();
}

function normalizeHexColor(color?: string | null, fallback = '#10B981'): string {
  const clean = String(color || '').trim();
  return /^#[0-9a-f]{3,8}$/i.test(clean) ? clean : fallback;
}

/**
 * Generates a high-contrast, modern SVG monogram favicon tailored to the store's
 * initials and theme palette (replaces the legacy hardcoded 'S' icon).
 */
export function buildBrandMonogramSvg(params: {
  storeName?: string | null;
  storeSlug?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  backgroundColor?: string | null;
}): string {
  const initials = escapeHtmlAttr(getStoreMonogram(params.storeName, params.storeSlug));
  const primary = normalizeHexColor(params.primaryColor, '#10B981');
  const secondary = normalizeHexColor(params.secondaryColor, '#0F172A');
  const bg = normalizeHexColor(params.backgroundColor, '#090D16');
  const fontSize = initials.length > 1 ? 24 : 30;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="100%" stop-color="${secondary}"/>
    </linearGradient>
    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${primary}"/>
      <stop offset="100%" stop-color="#F8FAFC"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#bgGrad)" stroke="url(#ringGrad)" stroke-width="3.5"/>
  <text x="32" y="40" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="${fontSize}" font-weight="800" letter-spacing="1" fill="${primary}" text-anchor="middle">${initials}</text>
</svg>`;
}

export function buildBrandMonogramDataUri(params: {
  storeName?: string | null;
  storeSlug?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  backgroundColor?: string | null;
}): string {
  const svg = buildBrandMonogramSvg(params);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function normalizeStoreLogoHref(
  rawUrl?: string | null,
  storeSlug?: string | null
): string {
  const clean = String(rawUrl || '').trim();
  if (!clean || clean === 'null' || clean === 'undefined') return '';
  if (isSampleArtisanLogoPlaceholder(clean, storeSlug)) return '';
  if (/^(https?:\/\/|data:|blob:|\/|assets\/)/i.test(clean)) return clean;
  if (/^uploads\//i.test(clean)) return `/${clean}`;
  return clean;
}

export interface ResolvedStoreAuthBrand {
  storeSlug: string;
  storeName: string;
  logoUrl: string;
  monogramSvgUri: string;
  monogramInitials: string;
  primaryColor: string;
}

/**
 * Resolves store name, custom uploaded/header/settings logo URL, and fallback
 * SVG monogram crest for Builder & Store Preview auth modals/portals without
 * leaking placeholder ArtisanCrafts assets onto other tenant stores.
 */
export function resolveStoreAuthBrand(params: {
  blueprint?: Partial<StoreBlueprint> | null;
  currentPageId?: string | null;
  previewData?: {
    store?: Record<string, any> | null;
    settings?: Record<string, any> | null;
  } | null;
  explicitStoreId?: string | null;
  explicitStoreName?: string | null;
  explicitLogoUrl?: string | null;
}): ResolvedStoreAuthBrand {
  const {
    blueprint,
    currentPageId,
    previewData,
    explicitStoreId,
    explicitStoreName,
    explicitLogoUrl,
  } = params;

  const storeSlug = normalizeTenantStoreId(
    explicitStoreId ||
      previewData?.store?.slug ||
      previewData?.settings?.storeId ||
      blueprint?.store?.slug ||
      (blueprint?.store as any)?.id,
    'artisancrafts'
  );

  const nameCandidates = [
    explicitStoreName,
    blueprint?.store?.name,
    previewData?.store?.name,
    previewData?.settings?.storeName,
  ];
  const nonPlaceholderName = nameCandidates
    .map((c) => String(c || '').trim())
    .find((c) => c && !isPlaceholderArtisanBrand(c, storeSlug));
  const fallbackRawName = nameCandidates
    .map((c) => String(c || '').trim())
    .find(Boolean);
  const storeName =
    nonPlaceholderName ||
    (isLegacyArtisanStore(storeSlug) ? fallbackRawName : formatStoreSlugAsName(storeSlug)) ||
    fallbackRawName ||
    'Online Store';

  const pages = Array.isArray(blueprint?.pages) ? blueprint.pages : [];
  const activePage = currentPageId ? pages.find((p) => p?.id === currentPageId) : undefined;
  const activeHeaderLogo = activePage?.sections?.find((s) => s?.type === 'header')?.props?.logoUrl;
  const anyHeaderLogo = pages
    .flatMap((p) => p?.sections || [])
    .find(
      (s) =>
        s?.type === 'header' &&
        normalizeStoreLogoHref(s?.props?.logoUrl as string, storeSlug) !== ''
    )?.props?.logoUrl;
  const anyFooterLogo = pages
    .flatMap((p) => p?.sections || [])
    .find(
      (s) =>
        s?.type === 'footer' &&
        normalizeStoreLogoHref(s?.props?.logoUrl as string, storeSlug) !== ''
    )?.props?.logoUrl;

  const logoCandidates = [
    explicitLogoUrl,
    activeHeaderLogo,
    anyHeaderLogo,
    blueprint?.store?.logoUrl,
    previewData?.store?.logoUrl,
    previewData?.settings?.logoUrl,
    anyFooterLogo,
  ];

  let logoUrl = '';
  for (const candidate of logoCandidates) {
    const normalized = normalizeStoreLogoHref(candidate as string, storeSlug);
    if (normalized) {
      logoUrl = normalized;
      break;
    }
  }

  const primaryColor = blueprint?.theme?.colors?.primary || '#10B981';
  const secondaryColor = blueprint?.theme?.colors?.secondary || '#0F172A';
  const backgroundColor = blueprint?.theme?.colors?.background || '#090D16';

  return {
    storeSlug,
    storeName,
    logoUrl,
    monogramSvgUri: buildBrandMonogramDataUri({
      storeName,
      storeSlug,
      primaryColor,
      secondaryColor,
      backgroundColor,
    }),
    monogramInitials: getStoreMonogram(storeName, storeSlug),
    primaryColor,
  };
}

export function resolveStoreFaviconMimeType(urlOrPath?: string | null): string {
  const clean = String(urlOrPath || '').trim().toLowerCase().split('?')[0].split('#')[0];
  if (clean.startsWith('data:image/')) {
    const semi = clean.indexOf(';');
    return semi > 5 ? clean.slice(5, semi) : 'image/png';
  }
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.gif')) return 'image/gif';
  if (clean.endsWith('.avif')) return 'image/avif';
  if (clean.endsWith('.ico')) return 'image/x-icon';
  return 'image/png';
}

export interface ResolvedBlueprintBrandAssets {
  storeName: string;
  storeSlug: string;
  logoUrl: string;
  faviconUrl: string;
  effectiveTabIconUrl: string;
  primaryColor: string;
  backgroundColor: string;
  category: string;
}

export function resolveBlueprintBrandAssets(
  blueprint: StoreBlueprint,
  settings?: Record<string, any> | null
): ResolvedBlueprintBrandAssets {
  const storeSlug = normalizeTenantStoreId(
    blueprint?.store?.slug || (blueprint?.store as any)?.id || settings?.storeId,
    'artisancrafts'
  );
  const storeName =
    String(
      (!isPlaceholderArtisanBrand(blueprint?.store?.name, storeSlug) && blueprint?.store?.name) ||
      (!isPlaceholderArtisanBrand(settings?.storeName, storeSlug) && settings?.storeName) ||
      blueprint?.store?.name ||
      storeSlug
    ).trim() || storeSlug;

  const pages = Array.isArray(blueprint?.pages) ? blueprint.pages : [];
  const headerWithLogo = pages
    .flatMap((p) => p?.sections || [])
    .find((s) => s?.type === 'header' && s?.props?.logoUrl && !isSampleArtisanLogoPlaceholder(s.props.logoUrl, storeSlug));
  const footerWithLogo = pages
    .flatMap((p) => p?.sections || [])
    .find((s) => s?.type === 'footer' && s?.props?.logoUrl && !isSampleArtisanLogoPlaceholder(s.props.logoUrl, storeSlug));

  const rawStoreLogo =
    !isSampleArtisanLogoPlaceholder(blueprint?.store?.logoUrl, storeSlug)
      ? blueprint?.store?.logoUrl
      : '';
  const rawSettingsLogo =
    !isSampleArtisanLogoPlaceholder(settings?.logoUrl, storeSlug)
      ? settings?.logoUrl
      : '';

  const logoUrl = String(
    headerWithLogo?.props?.logoUrl ||
    rawStoreLogo ||
    rawSettingsLogo ||
    footerWithLogo?.props?.logoUrl ||
    ''
  ).trim();

  const rawBpFavicon = isGenericFaviconPlaceholder(blueprint?.store?.faviconUrl)
    ? ''
    : String(blueprint?.store?.faviconUrl || '').trim();
  const rawSettingsFavicon = isGenericFaviconPlaceholder(settings?.faviconUrl)
    ? ''
    : String(settings?.faviconUrl || '').trim();

  const faviconUrl = rawBpFavicon || rawSettingsFavicon || logoUrl || '';
  const effectiveTabIconUrl = faviconUrl || logoUrl || '';

  return {
    storeName,
    storeSlug,
    logoUrl,
    faviconUrl,
    effectiveTabIconUrl,
    primaryColor: blueprint?.theme?.colors?.primary || '#10B981',
    backgroundColor: blueprint?.theme?.colors?.background || '#090D16',
    category: blueprint?.store?.category || 'General',
  };
}
