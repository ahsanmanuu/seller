import fs from 'fs';
import path from 'path';
import type { StoreBlueprint } from '../schemas/blueprint';
import { prisma } from '../prisma';
import { settingsService } from '../data/settings';
import { sampleSettings } from '../data/binding';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { sanitizeStoreId, validatePathSafety } from '../security/sanitize';
import { copyAssets } from '../generator/assets';
import { generateStoreJs } from '../generator/js';
import {
  escapeHtmlAttr,
  formatBrowserTabTitle,
  isGenericFaviconPlaceholder,
  isLegacyArtisanStore,
  isPlaceholderArtisanBrand,
  isSampleArtisanLogoPlaceholder,
  sanitizeBrandCopy,
} from './store-branding';

export interface SyncStoreBrandingInput {
  storeId?: string;
  storeSlug?: string;
  storeName?: string;
  logoUrl?: string;
  faviconUrl?: string;
  description?: string;
  category?: string;
  primaryColor?: string;
  tagline?: string;
  blueprint?: StoreBlueprint;
  syncBlueprint?: boolean;
  syncPublishedOnDisk?: boolean;
}

function findFirstUploadedLogoOnDisk(storeSlug: string): string {
  try {
    const dir = path.resolve(process.cwd(), 'public', 'uploads', storeSlug, 'logos');
    if (!fs.existsSync(dir)) return '';
    const files = fs
      .readdirSync(dir)
      .filter((f) => /\.(png|jpe?g|webp|svg|gif|avif|ico)$/i.test(f));
    if (files.length === 0) return '';
    return `/uploads/${storeSlug}/logos/${files[0]}`;
  } catch {
    return '';
  }
}

/**
 * Silently updates an already-published storefront directory (`/published/<slug>`)
 * so browser tab title, store logo, favicon, manifest, data snapshots, and runtime JS
 * stay synchronized without breaking existing pages.
 */
export async function syncPublishedStoreDirectoryBranding(
  rawSlugOrId: string,
  overrides?: {
    storeName?: string;
    logoUrl?: string;
    faviconUrl?: string;
    category?: string;
    primaryColor?: string;
    backgroundColor?: string;
    blueprint?: StoreBlueprint;
  }
): Promise<{ updated: boolean; storeSlug: string; pagesUpdated: number }> {
  const safeSlug = sanitizeStoreId(normalizeTenantStoreId(rawSlugOrId, 'artisancrafts'));
  const publishedBase = path.resolve(process.cwd(), 'published');
  let outputDir: string;
  try {
    outputDir = validatePathSafety(publishedBase, path.join(publishedBase, safeSlug));
  } catch {
    return { updated: false, storeSlug: safeSlug, pagesUpdated: 0 };
  }

  if (!fs.existsSync(outputDir) || !fs.statSync(outputDir).isDirectory()) {
    return { updated: false, storeSlug: safeSlug, pagesUpdated: 0 };
  }

  // Load existing on-disk JSON snapshots if present
  const storeJsonPath = path.join(outputDir, 'data', 'store.json');
  const settingsJsonPath = path.join(outputDir, 'data', 'settings.json');
  const manifestPath = path.join(outputDir, 'manifest.json');
  let diskStore: Record<string, any> = {};
  let diskSettings: Record<string, any> = {};
  let diskManifest: Record<string, any> = {};

  try {
    if (fs.existsSync(storeJsonPath)) diskStore = JSON.parse(fs.readFileSync(storeJsonPath, 'utf-8'));
  } catch {}
  try {
    if (fs.existsSync(settingsJsonPath)) diskSettings = JSON.parse(fs.readFileSync(settingsJsonPath, 'utf-8'));
  } catch {}
  try {
    if (fs.existsSync(manifestPath)) diskManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  } catch {}

  const bp = overrides?.blueprint;
  const storeNameCandidate =
    overrides?.storeName ||
    bp?.store?.name ||
    diskManifest.storeName ||
    diskStore.name ||
    diskSettings.storeName ||
    safeSlug;
  const storeName = String(storeNameCandidate).trim() || safeSlug;
  const category = overrides?.category || bp?.store?.category || diskStore.category || '';
  const primaryColor = overrides?.primaryColor || bp?.theme?.colors?.primary || '#10B981';
  const secondaryColor = bp?.theme?.colors?.secondary || '#0F172A';
  const backgroundColor = overrides?.backgroundColor || bp?.theme?.colors?.background || '#090D16';

  const allSyncSections = bp?.pages?.flatMap((p) => p?.sections || []) || [];
  const headerLogo = allSyncSections
    .find((s) => s?.type === 'header' && s?.props?.logoUrl && !isSampleArtisanLogoPlaceholder(s.props.logoUrl, safeSlug))
    ?.props?.logoUrl;
  const footerLogo = allSyncSections
    .find((s) => s?.type === 'footer' && s?.props?.logoUrl && !isSampleArtisanLogoPlaceholder(s.props.logoUrl, safeSlug))
    ?.props?.logoUrl;

  let resolvedLogo =
    overrides?.logoUrl !== undefined
      ? overrides.logoUrl
      : String(
          headerLogo ||
          footerLogo ||
          (!isSampleArtisanLogoPlaceholder(bp?.store?.logoUrl, safeSlug) ? bp?.store?.logoUrl : '') ||
          (!isSampleArtisanLogoPlaceholder(diskSettings.logoUrl, safeSlug) ? diskSettings.logoUrl : '') ||
          (!isSampleArtisanLogoPlaceholder(diskStore.logoUrl, safeSlug) ? diskStore.logoUrl : '') ||
          ''
        ).trim();

  if (!resolvedLogo && overrides?.logoUrl === undefined) {
    resolvedLogo = findFirstUploadedLogoOnDisk(safeSlug);
  }

  const rawFav =
    overrides?.faviconUrl !== undefined
      ? overrides.faviconUrl
      : !isGenericFaviconPlaceholder(bp?.store?.faviconUrl)
        ? bp?.store?.faviconUrl
        : !isGenericFaviconPlaceholder(diskSettings.faviconUrl)
          ? diskSettings.faviconUrl
          : !isGenericFaviconPlaceholder(diskStore.faviconUrl)
            ? diskStore.faviconUrl
            : '';

  const resolvedFavicon = String(!isGenericFaviconPlaceholder(rawFav) ? rawFav : resolvedLogo || '').trim();

  // Persist updated JSON snapshots on disk
  try {
    const dataDir = path.join(outputDir, 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    if (fs.existsSync(storeJsonPath) || Object.keys(diskStore).length > 0) {
      fs.writeFileSync(
        storeJsonPath,
        JSON.stringify(
          {
            ...diskStore,
            id: diskStore.id || safeSlug,
            slug: safeSlug,
            name: storeName,
            ...(category ? { category } : {}),
            logoUrl: resolvedLogo || null,
            faviconUrl: resolvedFavicon || null,
            description: sanitizeBrandCopy(diskStore.description, storeName, safeSlug, category),
          },
          null,
          2
        ),
        'utf-8'
      );
    }
    if (fs.existsSync(settingsJsonPath) || Object.keys(diskSettings).length > 0) {
      fs.writeFileSync(
        settingsJsonPath,
        JSON.stringify(
          {
            ...diskSettings,
            storeId: safeSlug,
            storeName,
            logoUrl: resolvedLogo || '',
            faviconUrl: resolvedFavicon || '',
          },
          null,
          2
        ),
        'utf-8'
      );
    }
  } catch {}

  const assetManifest = await copyAssets(
    outputDir,
    resolvedLogo,
    bp || { store: { id: safeSlug, slug: safeSlug, name: storeName, logoUrl: resolvedLogo, faviconUrl: resolvedFavicon }, theme: { colors: { primary: primaryColor, secondary: secondaryColor, background: backgroundColor } } },
    { store: { ...diskStore, name: storeName, slug: safeSlug, logoUrl: resolvedLogo, faviconUrl: resolvedFavicon }, settings: { ...diskSettings, storeName, logoUrl: resolvedLogo, faviconUrl: resolvedFavicon } },
    {
      storeName,
      storeSlug: safeSlug,
      faviconUrl: resolvedFavicon,
      primaryColor,
      secondaryColor,
      backgroundColor,
    }
  );

  // Refresh client runtime store.js so open/future visits auto-hydrate tab title & favicon
  try {
    const jsDir = path.join(outputDir, 'assets', 'js');
    if (fs.existsSync(jsDir)) {
      fs.writeFileSync(path.join(jsDir, 'store.js'), generateStoreJs(bp), 'utf-8');
    }
  } catch {}

  // Refresh manifest.json
  try {
    if (fs.existsSync(manifestPath)) {
      fs.writeFileSync(
        manifestPath,
        JSON.stringify(
          {
            ...diskManifest,
            storeId: safeSlug,
            storeName,
            logoUrl: resolvedLogo || '',
            faviconUrl: assetManifest.faviconHref,
          },
          null,
          2
        ),
        'utf-8'
      );
    }
  } catch {}

  const versionTag = Date.now();
  const primaryFaviconHref =
    assetManifest.faviconHref.startsWith('http') || assetManifest.faviconHref.startsWith('data:')
      ? assetManifest.faviconHref
      : `${assetManifest.faviconHref}?v=${versionTag}`;
  const fallbackSvgHref = `${assetManifest.fallbackSvgHref}?v=${versionTag}`;
  const appleTouchHref =
    assetManifest.appleTouchIconHref.startsWith('http') || assetManifest.appleTouchIconHref.startsWith('data:')
      ? assetManifest.appleTouchIconHref
      : `${assetManifest.appleTouchIconHref}?v=${versionTag}`;

  const replacementIconBlock =
    primaryFaviconHref === fallbackSvgHref
      ? `<link rel="icon" href="${escapeHtmlAttr(fallbackSvgHref)}" type="image/svg+xml" sizes="any">\n  <link rel="shortcut icon" href="${escapeHtmlAttr(fallbackSvgHref)}">\n  <link rel="apple-touch-icon" href="${escapeHtmlAttr(appleTouchHref)}">`
      : `<link rel="icon" href="${escapeHtmlAttr(fallbackSvgHref)}" type="image/svg+xml">\n  <link rel="icon" href="${escapeHtmlAttr(primaryFaviconHref)}" type="${escapeHtmlAttr(assetManifest.faviconMime)}" sizes="any">\n  <link rel="shortcut icon" href="${escapeHtmlAttr(primaryFaviconHref)}">\n  <link rel="apple-touch-icon" href="${escapeHtmlAttr(appleTouchHref)}">`;

  const htmlFiles = fs.readdirSync(outputDir).filter((f) => f.endsWith('.html'));
  let pagesUpdated = 0;

  for (const fileName of htmlFiles) {
    try {
      const fullPath = path.join(outputDir, fileName);
      let html = fs.readFileSync(fullPath, 'utf-8');
      const isHome = fileName.toLowerCase() === 'index.html';
      const basePageName = fileName
        .replace(/\.html$/i, '')
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

      let nextTitle = '';
      html = html.replace(/<title>([\s\S]*?)<\/title>/i, (_m, inner) => {
        nextTitle = formatBrowserTabTitle({
          pageTitle: String(inner || '').trim(),
          storeName,
          storeSlug: safeSlug,
          pageName: isHome ? 'Home' : basePageName,
          pagePath: isHome ? '/' : `/${fileName}`,
          category,
        });
        return `<title>${escapeHtmlAttr(nextTitle)}</title>`;
      });

      if (!isLegacyArtisanStore(safeSlug)) {
        html = html.replace(/<meta name="description" content="([\s\S]*?)">/i, (_m, inner) => {
          const cleanedDesc = sanitizeBrandCopy(inner, storeName, safeSlug, category) || `${storeName} — Official Store`;
          return `<meta name="description" content="${escapeHtmlAttr(cleanedDesc)}">`;
        });
      }

      // Replace existing icon links cleanly
      html = html.replace(/<link\s+rel="(?:icon|shortcut icon|apple-touch-icon)"[^>]*>\s*/gi, '');
      const syncedAuthLogo = assetManifest.logoAssetHref || resolvedLogo || '';
      const syncedAuthLogoHref =
        syncedAuthLogo && !syncedAuthLogo.startsWith('http') && !syncedAuthLogo.startsWith('data:') && !syncedAuthLogo.startsWith('/')
          ? `${syncedAuthLogo.split('?')[0]}?v=${versionTag}`
          : syncedAuthLogo;
      const storePayload = JSON.stringify({
        name: storeName,
        slug: safeSlug,
        logoUrl: syncedAuthLogoHref,
        faviconUrl: resolvedFavicon || assetManifest.faviconHref,
        primaryColor,
        tabTitle: nextTitle || storeName,
      }).replace(/</g, '\\u003c');

      html = html.replace(/<script>window\.__SOVEREIGN_STORE__\s*=[\s\S]*?<\/script>\s*/gi, '');
      html = html.replace(/<link rel="manifest"[^>]*>\s*/gi, '');
      html = html.replace(/<meta property="og:(?:site_name|title)"[^>]*>\s*/gi, '');
      html = html.replace(/<meta name="(?:application-name|theme-color)"[^>]*>\s*/gi, '');

      const headInject = [
        `<meta name="application-name" content="${escapeHtmlAttr(storeName)}">`,
        `<meta name="theme-color" content="${escapeHtmlAttr(primaryColor)}">`,
        `<meta property="og:site_name" content="${escapeHtmlAttr(storeName)}">`,
        `<meta property="og:title" content="${escapeHtmlAttr(nextTitle || storeName)}">`,
        replacementIconBlock,
        `<link rel="manifest" href="site.webmanifest?v=${versionTag}">`,
        `<script>window.__SOVEREIGN_STORE__ = ${storePayload};</script>`,
      ].join('\n  ');

      html = html.replace(/<\/title>/i, `</title>\n  ${headInject}`);

      // Sync Buyer Auth Modal logo & title across already-published static pages (including upgrading legacy HTML)
      if (html.includes('id="sovereign-auth-modal"') && !html.includes('id="sovereign-auth-logo-wrap"')) {
        const modernAuthLogoBlock = `<div class="flex flex-col items-center gap-2.5">
          <div id="sovereign-auth-logo-wrap" class="${syncedAuthLogoHref ? 'inline-flex' : 'hidden'} px-4 py-2 rounded-2xl bg-white/95 shadow-lg shadow-black/30 ring-1 ring-white/20 items-center justify-center max-w-[220px] min-h-[56px]">
            <img id="sovereign-auth-logo-img" src="${escapeHtmlAttr(syncedAuthLogoHref)}" alt="${escapeHtmlAttr(storeName)} Logo" class="h-10 sm:h-12 w-auto max-w-[190px] object-contain" onerror="var w=document.getElementById('sovereign-auth-logo-wrap');var f=document.getElementById('sovereign-auth-logo-fallback');if(w)w.style.display='none';if(f){f.classList.remove('hidden');f.classList.add('inline-flex');f.style.display='inline-flex';}" />
          </div>
          <div id="sovereign-auth-logo-fallback" class="${syncedAuthLogoHref ? 'hidden' : 'inline-flex'} w-14 h-14 rounded-2xl overflow-hidden bg-slate-900 shadow-lg shadow-emerald-500/25 ring-1 ring-white/15 items-center justify-center">
            <img id="sovereign-auth-crest-img" src="${escapeHtmlAttr(fallbackSvgHref)}" alt="${escapeHtmlAttr(storeName)} Logo" class="w-full h-full object-contain" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" />
            <span class="hidden w-full h-full bg-gradient-to-br from-emerald-500 to-teal-600 text-slate-950 font-heading font-extrabold text-2xl items-center justify-center">${escapeHtmlAttr((storeName || 'S').trim().charAt(0).toUpperCase())}</span>
          </div>
          <div class="space-y-0.5 max-w-full px-4">`;
        html = html.replace(
          /<div class="flex flex-col items-center gap-2\.5">[\s\S]*?<div class="space-y-0\.5 max-w-full px-4">/,
          modernAuthLogoBlock
        );
      } else if (syncedAuthLogoHref) {
        html = html.replace(
          /(id="sovereign-auth-logo-wrap"[^>]*class="[^"]*)hidden([^"]*")/i,
          '$1inline-flex$2'
        );
        html = html.replace(
          /(id="sovereign-auth-logo-img"[^>]*src=")[^"]*(")/i,
          `$1${escapeHtmlAttr(syncedAuthLogoHref)}$2`
        );
        html = html.replace(
          /(id="sovereign-auth-logo-fallback"[^>]*class="[^"]*)inline-flex([^"]*")/i,
          '$1hidden$2'
        );
      } else {
        html = html.replace(
          /(id="sovereign-auth-crest-img"[^>]*src=")[^"]*(")/i,
          `$1${escapeHtmlAttr(fallbackSvgHref)}$2`
        );
      }
      html = html.replace(
        /(<h2[^>]*id="sovereign-auth-title"[^>]*>)[\s\S]*?(<\/h2>)/i,
        `$1${escapeHtmlAttr(storeName)}$2`
      );

      // Replace leaked ArtisanCrafts text inside static header logo text if not artisan store
      if (!isLegacyArtisanStore(safeSlug)) {
        html = html.replace(/>ArtisanCrafts<\/a>/g, `>${escapeHtmlAttr(storeName)}</a>`);
      }

      // Sync stale store logo src inside published <header> and <footer> tags universally
      if (resolvedLogo) {
        const previousCandidates = [
          diskStore?.logoUrl,
          diskSettings?.logoUrl,
          diskManifest?.logoUrl,
        ]
          .map((v) => String(v || '').trim())
          .filter((v) => v && v !== resolvedLogo);
        const safeNextLogo = escapeHtmlAttr(syncedAuthLogoHref || resolvedLogo);
        for (const oldSrc of previousCandidates) {
          html = html.split(`src="${oldSrc}"`).join(`src="${safeNextLogo}"`);
          html = html.split(`src='${oldSrc}'`).join(`src='${safeNextLogo}'`);
        }
        // Also replace any tenant /logos/ asset path in header/footer img tags with the current logo URL
        html = html.replace(
          /(<(?:header|footer)\b[\s\S]*?<\/(?:header|footer)>)/gi,
          (block) =>
            block.replace(
              /(<img\b[^>]*\bsrc=["'])([^"']*\/logos\/[^"']*)(["'][^>]*>)/gi,
              `$1${safeNextLogo}$3`
            )
        );
      }

      fs.writeFileSync(fullPath, html, 'utf-8');
      pagesUpdated++;
    } catch {}
  }

  return { updated: true, storeSlug: safeSlug, pagesUpdated };
}

/**
 * Synchronizes Store Name, Store Logo, Favicon, Category, and Blueprint chrome
 * across Prisma, StoreSettings, data/db.json, Supabase, BlueprintStorage, and Published Storefront HTML/assets.
 */
export async function syncStoreBrandingEverywhere(input: SyncStoreBrandingInput): Promise<{
  storeSlug: string;
  storeName?: string;
  logoUrl?: string;
  faviconUrl?: string;
  publishedSynced: boolean;
}> {
  const targetSlug = normalizeTenantStoreId(
    input.storeSlug || input.storeId || input.blueprint?.store?.slug,
    'artisancrafts'
  );
  const nowIso = new Date().toISOString();
  // Never let a leaked "ArtisanCrafts by Priya" placeholder overwrite another tenant's store name
  const safeInputStoreName =
    input.storeName && !isPlaceholderArtisanBrand(input.storeName, targetSlug)
      ? input.storeName.trim()
      : undefined;

  // 1. Prisma Store
  try {
    if (safeInputStoreName || input.description || input.category) {
      await prisma.store.updateMany({
        where: {
          OR: [
            { id: input.storeId || targetSlug },
            { slug: targetSlug },
          ],
        },
        data: {
          ...(safeInputStoreName ? { name: safeInputStoreName } : {}),
          ...(input.description ? { description: input.description } : {}),
          ...(input.category ? { category: input.category } : {}),
        },
      });
    }
  } catch {}

  // 2. Prisma StoreSettings (allows empty string clearing when explicitly supplied)
  let syncedSettings: any = null;
  try {
    const existingSettings = await settingsService.get(undefined, targetSlug);
    const patch: Record<string, any> = {
      storeId: targetSlug,
      ...(safeInputStoreName !== undefined ? { storeName: safeInputStoreName } : {}),
      ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
      ...(input.faviconUrl !== undefined ? { faviconUrl: input.faviconUrl } : {}),
    };
    if (existingSettings?.id) {
      syncedSettings = await settingsService.update(existingSettings.id, patch);
    } else if (Object.keys(patch).length > 1) {
      const isArtisan = isLegacyArtisanStore(targetSlug);
      syncedSettings = await settingsService.create({
        ...(isArtisan
          ? sampleSettings
          : {
              currency: 'INR',
              locale: 'en-IN',
              email: '',
              phone: '',
              address: '',
              socialLinks: '{}',
              paymentMethods: '["upi","cards","netbanking","cod"]',
              policies: '{}',
              version: 1,
            }),
        id: `settings_${targetSlug}`,
        ...patch,
        storeName: safeInputStoreName || targetSlug,
        logoUrl: input.logoUrl || '',
        faviconUrl: input.faviconUrl || '',
      } as any);
    }
  } catch {}

  // 3. data/db.json store registry
  try {
    const dbJsonPath = path.resolve(process.cwd(), 'data', 'db.json');
    if (fs.existsSync(dbJsonPath)) {
      const db = JSON.parse(fs.readFileSync(dbJsonPath, 'utf-8'));
      if (Array.isArray(db.stores)) {
        const idx = db.stores.findIndex(
          (s: any) => isTenantMatch(s.slug, targetSlug) || isTenantMatch(s.id, targetSlug)
        );
        if (idx !== -1) {
          const existingStore = db.stores[idx];
          const existingSettings = existingStore.settings || {};
          const existingTheme = existingSettings.theme || {};
          const existingBase = existingTheme.baseSettings || {};
          const existingBaseLogo = existingBase.logo || {};

          db.stores[idx] = {
            ...existingStore,
            ...(input.storeName ? { name: input.storeName } : {}),
            ...(input.category ? { category: input.category } : {}),
            ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
            ...(input.faviconUrl !== undefined ? { faviconUrl: input.faviconUrl } : {}),
            settings: {
              ...existingSettings,
              theme: {
                ...existingTheme,
                ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
                baseSettings: {
                  ...existingBase,
                  logo: {
                    ...existingBaseLogo,
                    ...(input.logoUrl !== undefined ? { logo_url: input.logoUrl } : {}),
                    ...(input.faviconUrl !== undefined ? { favicon_url: input.faviconUrl } : {}),
                  },
                },
              },
            },
            updatedAt: nowIso,
          };
          fs.writeFileSync(dbJsonPath, JSON.stringify(db, null, 2), 'utf-8');
        }
      }
    }
  } catch {}

  // 4. BlueprintStorage sync (optional when called from non-blueprint routes like Dashboard Configure or Admin Settings)
  let effectiveBlueprint = input.blueprint;
  if (input.syncBlueprint !== false) {
    try {
      const { blueprintStorage } = await import('../data/blueprint-storage');
      if (!effectiveBlueprint) {
        const bpRes = await blueprintStorage.load({ storeId: targetSlug });
        if (bpRes.success && bpRes.data?.blueprint) {
          effectiveBlueprint = bpRes.data.blueprint;
        }
      }
      if (effectiveBlueprint?.store) {
        const prevStoreName = effectiveBlueprint.store.name;
        const nextStoreName = input.storeName || prevStoreName;
        const nextLogo = input.logoUrl !== undefined ? input.logoUrl : effectiveBlueprint.store.logoUrl;
        const nextFav = input.faviconUrl !== undefined ? input.faviconUrl : effectiveBlueprint.store.faviconUrl;
        effectiveBlueprint = {
          ...effectiveBlueprint,
          store: {
            ...effectiveBlueprint.store,
            name: nextStoreName,
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.category !== undefined ? { category: input.category } : {}),
            ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
            ...(nextLogo !== undefined ? { logoUrl: nextLogo } : {}),
            ...(nextFav !== undefined ? { faviconUrl: nextFav } : {}),
          },
          ...(input.primaryColor && effectiveBlueprint.theme?.colors
            ? {
                theme: {
                  ...effectiveBlueprint.theme,
                  colors: {
                    ...effectiveBlueprint.theme.colors,
                    primary: input.primaryColor,
                  },
                },
              }
            : {}),
          pages: (effectiveBlueprint.pages || []).map((p: any) => {
            const sections = (p.sections || []).map((sec: any) => {
              if (sec.type === 'header' && sec.props) {
                const updatedProps = { ...sec.props };
                if (input.logoUrl !== undefined) updatedProps.logoUrl = input.logoUrl;
                if (
                  input.storeName &&
                  (!updatedProps.logoText ||
                    updatedProps.logoText === prevStoreName ||
                    isPlaceholderArtisanBrand(updatedProps.logoText, targetSlug))
                ) {
                  updatedProps.logoText = input.storeName;
                }
                return { ...sec, props: updatedProps };
              }
              if (sec.type === 'footer' && sec.props) {
                const updatedProps = { ...sec.props };
                if (input.logoUrl !== undefined) updatedProps.logoUrl = input.logoUrl;
                if (
                  input.storeName &&
                  (!updatedProps.brandName ||
                    updatedProps.brandName === prevStoreName ||
                    isPlaceholderArtisanBrand(updatedProps.brandName, targetSlug))
                ) {
                  updatedProps.brandName = input.storeName;
                }
                if (
                  input.storeName &&
                  updatedProps.col1Heading &&
                  (updatedProps.col1Heading === prevStoreName ||
                    isPlaceholderArtisanBrand(updatedProps.col1Heading, targetSlug))
                ) {
                  updatedProps.col1Heading = input.storeName;
                }
                return { ...sec, props: updatedProps };
              }
              return sec;
            });
            const updatedTitle =
              input.storeName && prevStoreName && typeof p.title === 'string' && p.title.includes(prevStoreName)
                ? p.title.replace(prevStoreName, input.storeName)
                : input.storeName && isPlaceholderArtisanBrand(p.title, targetSlug)
                  ? formatBrowserTabTitle({
                      pageTitle: p.title,
                      seoTitle: p.seo?.title,
                      storeName: nextStoreName,
                      storeSlug: targetSlug,
                      pageName: p.name,
                      pagePath: p.path,
                      category: input.category || effectiveBlueprint?.store?.category,
                    })
                  : p.title;
            return {
              ...p,
              title: updatedTitle,
              sections,
            };
          }),
        };

        if (!input.blueprint) {
          await blueprintStorage.save({
            storeId: targetSlug,
            blueprint: effectiveBlueprint,
          });
        }
      }
    } catch {}
  }

  // 5. Supabase dual-write (non-fatal bounded timeout, STRICT merge so _sellerAuth/kyc/membership/domains are never wiped)
  if (isSupabaseConfigured() && supabaseAdmin) {
    try {
      const { safeSupabaseUpsert } = await import('../geo/persist-location');
      await Promise.race([
        (async () => {
          const [stRowRes, ssRowRes] = await Promise.all([
            supabaseAdmin!.from('stores').select('id, settings, preferences').or(`id.eq.${targetSlug},slug.eq.${targetSlug}`).limit(1).maybeSingle(),
            supabaseAdmin!.from('store_settings').select('settings').eq('store_id', targetSlug).limit(1).maybeSingle(),
          ]);
          const cloudStoreId = stRowRes?.data?.id || targetSlug;
          const prevStoreSettings =
            stRowRes?.data?.settings && typeof stRowRes.data.settings === 'object' ? stRowRes.data.settings : {};
          const prevStorePrefs =
            stRowRes?.data?.preferences && typeof stRowRes.data.preferences === 'object' ? stRowRes.data.preferences : {};
          const prevSsSettings =
            ssRowRes?.data?.settings && typeof ssRowRes.data.settings === 'object' ? ssRowRes.data.settings : {};
          const incomingPatch: Record<string, any> = {};
          if (safeInputStoreName !== undefined) incomingPatch.storeName = safeInputStoreName;
          if (input.logoUrl !== undefined) incomingPatch.logoUrl = input.logoUrl || '';
          if (input.faviconUrl !== undefined) incomingPatch.faviconUrl = input.faviconUrl || '';
          if (input.category !== undefined) incomingPatch.category = input.category;
          const prevStoreNameSafe =
            prevStoreSettings.storeName && !isPlaceholderArtisanBrand(prevStoreSettings.storeName, targetSlug)
              ? prevStoreSettings.storeName
              : targetSlug;
          const prevSsNameSafe =
            prevSsSettings.storeName && !isPlaceholderArtisanBrand(prevSsSettings.storeName, targetSlug)
              ? prevSsSettings.storeName
              : targetSlug;
          const mergedStoreJson = {
            ...prevStoreSettings,
            storeName: safeInputStoreName || prevStoreNameSafe,
            ...incomingPatch,
            ...(prevStoreSettings._sellerAuth ? { _sellerAuth: prevStoreSettings._sellerAuth } : {}),
            updatedAt: nowIso,
          };
          const mergedSsJson = {
            ...prevSsSettings,
            storeName: safeInputStoreName || prevSsNameSafe,
            ...incomingPatch,
            ...(prevSsSettings._sellerAuth ? { _sellerAuth: prevSsSettings._sellerAuth } : {}),
            updatedAt: nowIso,
          };
          await Promise.allSettled([
            safeSupabaseUpsert(
              'stores',
              {
                id: cloudStoreId,
                slug: targetSlug,
                name: safeInputStoreName || prevStoreNameSafe || targetSlug,
                ...(input.category ? { category: input.category } : {}),
                ...(input.logoUrl !== undefined ? { logo_url: input.logoUrl || null } : {}),
                ...(input.faviconUrl !== undefined ? { favicon_url: input.faviconUrl || null } : {}),
                settings: mergedStoreJson,
                preferences: {
                  ...prevStorePrefs,
                  ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl || '' } : {}),
                  ...(input.faviconUrl !== undefined ? { faviconUrl: input.faviconUrl || '' } : {}),
                  ...(safeInputStoreName ? { storeName: safeInputStoreName } : {}),
                },
                updated_at: nowIso,
              },
              'id'
            ),
            safeSupabaseUpsert(
              'store_settings',
              {
                store_id: targetSlug,
                settings: mergedSsJson,
                updated_at: nowIso,
              },
              'store_id'
            ),
            supabaseAdmin!
              .from('store_themes')
              .update({
                ...(input.logoUrl !== undefined ? { logo_url: input.logoUrl || null } : {}),
                updated_at: nowIso,
              })
              .eq('store_id', cloudStoreId),
          ]);
        })(),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {}
  }

  // 6. Auto-sync already published directory on disk if present
  let publishedSynced = false;
  if (input.syncPublishedOnDisk !== false) {
    const res = await syncPublishedStoreDirectoryBranding(targetSlug, {
      storeName: input.storeName || effectiveBlueprint?.store?.name,
      logoUrl: input.logoUrl !== undefined ? input.logoUrl : effectiveBlueprint?.store?.logoUrl,
      faviconUrl: input.faviconUrl !== undefined ? input.faviconUrl : effectiveBlueprint?.store?.faviconUrl,
      category: input.category || effectiveBlueprint?.store?.category,
      primaryColor: input.primaryColor || effectiveBlueprint?.theme?.colors?.primary,
      backgroundColor: effectiveBlueprint?.theme?.colors?.background,
      blueprint: effectiveBlueprint,
    });
    publishedSynced = res.updated;
  }

  return {
    storeSlug: targetSlug,
    storeName: input.storeName || effectiveBlueprint?.store?.name,
    logoUrl: input.logoUrl !== undefined ? input.logoUrl : effectiveBlueprint?.store?.logoUrl,
    faviconUrl: input.faviconUrl !== undefined ? input.faviconUrl : effectiveBlueprint?.store?.faviconUrl,
    publishedSynced,
  };
}

/**
 * Repairs all existing published directories on disk (`/published/*`) so
 * every store displays its real store name, logo, and favicon in the browser tab.
 */
export async function repairAllPublishedStoresBranding(): Promise<Array<{ storeSlug: string; pagesUpdated: number }>> {
  const publishedBase = path.resolve(process.cwd(), 'published');
  if (!fs.existsSync(publishedBase)) return [];

  const dirs = fs
    .readdirSync(publishedBase, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const { blueprintStorage } = await import('../data/blueprint-storage');
  const results: Array<{ storeSlug: string; pagesUpdated: number }> = [];

  for (const slug of dirs) {
    try {
      const bpRes = await blueprintStorage.load({ storeId: slug });
      const bp = bpRes.success ? bpRes.data?.blueprint : undefined;
      const dbStore = await prisma.store
        .findFirst({ where: { OR: [{ id: slug }, { slug }] }, select: { name: true, category: true } })
        .catch(() => null);
      const settings = await settingsService.get(undefined, slug).catch(() => null);

      const storeName =
        (bp?.store?.name && !isPlaceholderArtisanBrand(bp.store.name, slug) ? bp.store.name : '') ||
        dbStore?.name ||
        settings?.storeName ||
        slug;

      const allSlugSecs = bp?.pages?.flatMap((p) => p?.sections || []) || [];
      const headerLogo = allSlugSecs
        .find((s) => s?.type === 'header' && s?.props?.logoUrl && !isSampleArtisanLogoPlaceholder(s.props.logoUrl, slug))
        ?.props?.logoUrl as string | undefined;
      const footerLogo = allSlugSecs
        .find((s) => s?.type === 'footer' && s?.props?.logoUrl && !isSampleArtisanLogoPlaceholder(s.props.logoUrl, slug))
        ?.props?.logoUrl as string | undefined;

      const syncRes = await syncPublishedStoreDirectoryBranding(slug, {
        storeName,
        logoUrl: headerLogo || footerLogo || settings?.logoUrl || bp?.store?.logoUrl || undefined,
        faviconUrl: (!isGenericFaviconPlaceholder(settings?.faviconUrl) ? settings?.faviconUrl : undefined) || (!isGenericFaviconPlaceholder(bp?.store?.faviconUrl) ? bp?.store?.faviconUrl : undefined),
        category: dbStore?.category || bp?.store?.category,
        primaryColor: bp?.theme?.colors?.primary,
        backgroundColor: bp?.theme?.colors?.background,
        blueprint: bp,
      });
      if (syncRes.updated) {
        results.push({ storeSlug: slug, pagesUpdated: syncRes.pagesUpdated });
      }
    } catch {}
  }

  return results;
}
