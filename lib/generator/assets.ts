import fs from 'fs';
import path from 'path';
import {
  buildBrandMonogramSvg,
  isGenericFaviconPlaceholder,
  isSampleArtisanLogoPlaceholder,
  resolveStoreFaviconMimeType,
} from '../branding/store-branding';

export interface GeneratedAssetManifest {
  faviconHref: string;
  faviconMime: string;
  appleTouchIconHref: string;
  fallbackSvgHref: string;
  logoAssetHref: string;
  manifestHref: string;
}

export interface CopyAssetsBrandingOptions {
  storeName?: string;
  storeSlug?: string;
  faviconUrl?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
}

function collectUploadUrls(value: unknown, found: Set<string>, depth = 0): void {
  if (depth > 16 || value == null) return;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/')) {
      found.add(trimmed.startsWith('/') ? trimmed : `/${trimmed}`);
    }
    const embeddedMatches = trimmed.match(/(\/?uploads\/[A-Za-z0-9._\-\/]+)/g);
    if (embeddedMatches) {
      for (const m of embeddedMatches) {
        const clean = m.startsWith('/') ? m : `/${m}`;
        found.add(clean);
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectUploadUrls(item, found, depth + 1);
    return;
  }
  if (typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectUploadUrls(v, found, depth + 1);
    }
  }
}

function extensionFromMimeOrUrl(mime?: string, urlOrPath?: string): string {
  const cleanMime = String(mime || '').toLowerCase().split(';')[0].trim();
  if (cleanMime === 'image/svg+xml') return 'svg';
  if (cleanMime === 'image/png') return 'png';
  if (cleanMime === 'image/jpeg' || cleanMime === 'image/jpg') return 'jpg';
  if (cleanMime === 'image/webp') return 'webp';
  if (cleanMime === 'image/gif') return 'gif';
  if (cleanMime === 'image/avif') return 'avif';
  if (cleanMime === 'image/x-icon' || cleanMime === 'image/vnd.microsoft.icon') return 'ico';

  const cleanPath = String(urlOrPath || '').split('?')[0].split('#')[0].toLowerCase();
  const ext = path.extname(cleanPath).replace(/^\./, '');
  if (['svg', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'ico'].includes(ext)) {
    return ext === 'jpeg' ? 'jpg' : ext;
  }
  return 'png';
}

async function materializeIconToDisk(
  sourceUrl: string,
  imagesDir: string,
  fileStem: string
): Promise<{ fileName: string; mime: string } | null> {
  const trimmed = String(sourceUrl || '').trim();
  if (!trimmed) return null;

  // 1. Base64 or UTF-8 data URI
  const dataMatch = trimmed.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml|gif|avif|x-icon|vnd\.microsoft\.icon);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (dataMatch) {
    try {
      const mimeSub = dataMatch[1].toLowerCase();
      const mime = `image/${mimeSub}`;
      const ext = extensionFromMimeOrUrl(mime, '');
      const buf = Buffer.from(dataMatch[2].replace(/\s+/g, ''), 'base64');
      if (buf.length === 0) return null;
      const fileName = `${fileStem}.${ext}`;
      fs.writeFileSync(path.join(imagesDir, fileName), buf);
      return { fileName, mime };
    } catch {
      return null;
    }
  }
  const svgUtf8Match = trimmed.match(/^data:image\/svg\+xml(?:;charset=utf-?8|;utf8)?,([\s\S]+)$/i);
  if (svgUtf8Match) {
    try {
      const decodedSvg = decodeURIComponent(svgUtf8Match[1]);
      if (!decodedSvg.includes('<svg')) return null;
      const fileName = `${fileStem}.svg`;
      fs.writeFileSync(path.join(imagesDir, fileName), decodedSvg, 'utf-8');
      return { fileName, mime: 'image/svg+xml' };
    } catch {
      return null;
    }
  }

  // 2. Local /uploads/... asset inside public/uploads
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/')) {
    try {
      const cleanRel = trimmed.split('?')[0].replace(/^\/+/, '');
      const publicUploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
      const publicFile = path.resolve(process.cwd(), 'public', cleanRel);
      if (publicFile.startsWith(publicUploadsRoot) && fs.existsSync(publicFile) && !fs.statSync(publicFile).isDirectory()) {
        const ext = extensionFromMimeOrUrl(undefined, publicFile);
        const fileName = `${fileStem}.${ext}`;
        fs.copyFileSync(publicFile, path.join(imagesDir, fileName));
        return { fileName, mime: resolveStoreFaviconMimeType(fileName) };
      }
    } catch {
      return null;
    }
  }

  // 3. Relative assets/... already written in outputDir
  if (trimmed.startsWith('assets/')) {
    const candidate = path.resolve(imagesDir, '..', '..', trimmed);
    if (fs.existsSync(candidate) && !fs.statSync(candidate).isDirectory()) {
      const ext = extensionFromMimeOrUrl(undefined, candidate);
      const fileName = `${fileStem}.${ext}`;
      if (path.resolve(candidate) !== path.resolve(imagesDir, fileName)) {
        fs.copyFileSync(candidate, path.join(imagesDir, fileName));
      }
      return { fileName, mime: resolveStoreFaviconMimeType(fileName) };
    }
  }

  // 4. Remote http(s) URL (best-effort fetch with strict timeout & size guard)
  if ((trimmed.startsWith('https://') || trimmed.startsWith('http://')) && typeof fetch === 'function') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(trimmed, { signal: controller.signal }).finally(() => clearTimeout(timer));
      if (res && res.ok) {
        const ct = res.headers.get('content-type') || '';
        const arr = await res.arrayBuffer();
        const buf = Buffer.from(arr);
        if (buf.length > 0 && buf.length <= 2 * 1024 * 1024 && (ct.startsWith('image/') || /\.(png|jpe?g|webp|svg|ico|gif|avif)(\?|$)/i.test(trimmed))) {
          const ext = extensionFromMimeOrUrl(ct, trimmed);
          const fileName = `${fileStem}.${ext}`;
          fs.writeFileSync(path.join(imagesDir, fileName), buf);
          return { fileName, mime: resolveStoreFaviconMimeType(ct.startsWith('image/') ? `data:${ct.split(';')[0]};base64,` : fileName) };
        }
      }
    } catch {
      // Offline / blocked remote fetch gracefully falls back to keeping remote URL or monogram SVG
    }
  }

  return null;
}

/**
 * Ensures assets directory structure and default images/favicons exist for the published store,
 * generates a branded monogram SVG + resolves custom store logos/favicons,
 * and copies any referenced `/uploads/...` media files into the published bundle.
 */
export async function copyAssets(
  outputDir: string,
  customLogoUrl?: string | null,
  blueprint?: unknown,
  dataSnapshot?: unknown,
  branding?: CopyAssetsBrandingOptions
): Promise<GeneratedAssetManifest> {
  const imagesDir = path.join(outputDir, 'assets', 'images');
  if (!fs.existsSync(imagesDir)) {
    fs.mkdirSync(imagesDir, { recursive: true });
  }

  const bp = (blueprint || {}) as Record<string, any>;
  const snap = (dataSnapshot || {}) as Record<string, any>;
  const storeSlug = String(branding?.storeSlug || bp?.store?.slug || snap?.store?.slug || '').trim();
  const storeName = String(branding?.storeName || bp?.store?.name || snap?.store?.name || storeSlug || 'SellerHub Store').trim();
  const primaryColor = branding?.primaryColor || bp?.theme?.colors?.primary || '#10B981';
  const secondaryColor = branding?.secondaryColor || bp?.theme?.colors?.secondary || '#0F172A';
  const backgroundColor = branding?.backgroundColor || bp?.theme?.colors?.background || '#090D16';

  // Generate an SVG Brand Logo / Crest
  const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <circle cx="50" cy="50" r="46" fill="#0F172A" stroke="#D4AF37" stroke-width="4"/>
  <path d="M50 20 L65 42 L90 45 L70 63 L76 88 L50 74 L24 88 L30 63 L10 45 L35 42 Z" fill="#D4AF37"/>
</svg>`;
  fs.writeFileSync(path.join(imagesDir, 'brand-crest.svg'), logoSvg, 'utf-8');

  // Generate dynamic Store Monogram Favicon SVG (store initials + theme palette)
  const fallbackSvg = buildBrandMonogramSvg({
    storeName,
    storeSlug,
    primaryColor,
    secondaryColor,
    backgroundColor,
  });
  fs.writeFileSync(path.join(imagesDir, 'favicon.svg'), fallbackSvg, 'utf-8');

  // Image Placeholder SVG
  const placeholderSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <rect width="100%" height="100%" fill="#1E293B"/>
  <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#64748B" font-family="sans-serif" font-size="16">${storeName.replace(/[<>&]/g, '') || 'Curated Storefront'}</text>
</svg>`;
  fs.writeFileSync(path.join(imagesDir, 'placeholder.svg'), placeholderSvg, 'utf-8');

  // Resolve real custom logo & custom favicon URL
  const candidateLogoUrl = String(
    (!isSampleArtisanLogoPlaceholder(customLogoUrl, storeSlug) && customLogoUrl) ||
    (!isSampleArtisanLogoPlaceholder(bp?.store?.logoUrl, storeSlug) && bp?.store?.logoUrl) ||
    (!isSampleArtisanLogoPlaceholder(snap?.settings?.logoUrl, storeSlug) && snap?.settings?.logoUrl) ||
    ''
  ).trim();

  const rawFavicon = branding?.faviconUrl ?? bp?.store?.faviconUrl ?? snap?.settings?.faviconUrl;
  const candidateFaviconUrl = !isGenericFaviconPlaceholder(rawFavicon)
    ? String(rawFavicon || '').trim()
    : candidateLogoUrl;

  let logoAssetHref = candidateLogoUrl;
  if (candidateLogoUrl) {
    const materializedLogo = await materializeIconToDisk(candidateLogoUrl, imagesDir, 'custom-logo');
    if (materializedLogo) {
      logoAssetHref = `assets/images/${materializedLogo.fileName}`;
    }
  }

  let faviconHref = 'assets/images/favicon.svg';
  let faviconMime = 'image/svg+xml';
  let appleTouchIconHref = 'assets/images/favicon.svg';

  if (candidateFaviconUrl) {
    const materializedIcon = await materializeIconToDisk(candidateFaviconUrl, imagesDir, 'store-favicon');
    if (materializedIcon) {
      faviconHref = `assets/images/${materializedIcon.fileName}`;
      faviconMime = materializedIcon.mime;
      appleTouchIconHref = faviconHref;
      if (materializedIcon.mime === 'image/svg+xml') {
        try {
          const svgBytes = fs.readFileSync(path.join(imagesDir, materializedIcon.fileName));
          fs.writeFileSync(path.join(imagesDir, 'favicon.svg'), svgBytes);
        } catch {}
      }
    } else if (/^(https?:\/\/|data:image\/)/i.test(candidateFaviconUrl)) {
      faviconHref = candidateFaviconUrl;
      faviconMime = resolveStoreFaviconMimeType(candidateFaviconUrl);
      appleTouchIconHref = candidateFaviconUrl;
    }
  }

  // Write Web App Manifest tailored to this exact store
  const webManifest = {
    name: storeName,
    short_name: storeName.slice(0, 24),
    start_url: 'index.html',
    display: 'standalone',
    theme_color: primaryColor,
    background_color: backgroundColor,
    icons: [
      {
        src: faviconHref,
        sizes: 'any',
        type: faviconMime,
      },
      ...(faviconHref !== 'assets/images/favicon.svg'
        ? [
            {
              src: 'assets/images/favicon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
            },
          ]
        : []),
    ],
  };
  fs.writeFileSync(path.join(outputDir, 'site.webmanifest'), JSON.stringify(webManifest, null, 2), 'utf-8');

  // Copy all referenced `/uploads/...` assets from blueprint & dataSnapshot into published/uploads
  const uploadUrls = new Set<string>();
  collectUploadUrls(customLogoUrl, uploadUrls);
  collectUploadUrls(candidateFaviconUrl, uploadUrls);
  collectUploadUrls(blueprint, uploadUrls);
  collectUploadUrls(dataSnapshot, uploadUrls);

  const publicUploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
  for (const uploadUrl of uploadUrls) {
    try {
      const cleanRel = uploadUrl.split('?')[0].replace(/^\/+/, '');
      const srcFile = path.resolve(process.cwd(), 'public', cleanRel);
      if (!srcFile.startsWith(publicUploadsRoot) || !fs.existsSync(srcFile) || fs.statSync(srcFile).isDirectory()) {
        continue;
      }
      const destFile = path.join(outputDir, cleanRel);
      const destDir = path.dirname(destFile);
      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
      fs.copyFileSync(srcFile, destFile);
    } catch {
      // Ignore inaccessible upload paths
    }
  }

  return {
    faviconHref,
    faviconMime,
    appleTouchIconHref,
    fallbackSvgHref: 'assets/images/favicon.svg',
    logoAssetHref,
    manifestHref: 'site.webmanifest',
  };
}
