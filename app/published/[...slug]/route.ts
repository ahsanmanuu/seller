import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { validatePathSafety } from '@/lib/security/sanitize';
import { getTenantStoreAliases, normalizeTenantStoreId } from '@/lib/security/tenant';
import { fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';
import {
  normalizePublishedHtmlLinks,
  resolvePublishedPageTarget,
  resolveUnifiedUserPortalRoute,
} from '@/lib/branding/published-links';
import { rehydratePublishedStoreIfNeeded } from '@/lib/generator/rehydrate';

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function isStaticAssetRequest(relInsideStore: string): boolean {
  const clean = relInsideStore.replace(/^\/+/, '').toLowerCase();
  if (clean.startsWith('assets/') || clean.startsWith('data/')) return true;
  const ext = path.extname(clean);
  return Boolean(ext && ext !== '.html' && ext !== '.htm');
}

async function readCandidateBuffer(
  baseDir: string,
  storeAliases: string[],
  candidateFiles: string[]
): Promise<{ buffer: Buffer; matchedRel: string; matchedSlug: string } | null> {
  // 1. Check local disk across store aliases & candidate filenames
  for (const alias of storeAliases) {
    for (const rel of candidateFiles) {
      const candidatePath = path.join(baseDir, alias, rel);
      validatePathSafety(baseDir, candidatePath);
      if (fs.existsSync(candidatePath) && !fs.statSync(candidatePath).isDirectory()) {
        return {
          buffer: fs.readFileSync(candidatePath),
          matchedRel: rel,
          matchedSlug: alias,
        };
      }
    }
  }

  // 2. Fallback to Supabase Storage cloud artifacts across aliases & candidate filenames
  for (const rel of candidateFiles) {
    for (const alias of storeAliases) {
      const cloudBuf = await fetchPublishedArtifactFromCloud(alias, rel);
      if (cloudBuf) {
        return {
          buffer: cloudBuf,
          matchedRel: rel,
          matchedSlug: alias,
        };
      }
    }
  }

  return null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> | { slug: string[] } }
) {
  try {
    const resolved = await Promise.resolve(params);
    const slugParts = (resolved.slug || []).filter(Boolean);
    if (slugParts.length === 0) {
      return new NextResponse('Store Not Found', { status: 404 });
    }

    const baseDir = path.resolve(process.cwd(), 'published');
    const rawStoreSegment = slugParts[0];

    // Redirect bare `/published/<slug>` (no trailing file) to `/published/<slug>/index.html`
    // so relative CSS/JS/asset URLs and HTML MIME types resolve identically on local disk and Render cloud storage.
    if (slugParts.length === 1 && !path.extname(rawStoreSegment)) {
      const targetUrl = new URL(`/published/${rawStoreSegment}/index.html`, 'http://localhost');
      request.nextUrl.searchParams.forEach((val, key) => {
        targetUrl.searchParams.set(key, val);
      });
      return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}`, request, 307);
    }

    const relInsideStore = slugParts.slice(1).join('/') || 'index.html';
    const canonicalGuess = normalizeTenantStoreId(rawStoreSegment, rawStoreSegment);
    const storeAliases = Array.from(
      new Set([rawStoreSegment, canonicalGuess, ...getTenantStoreAliases(rawStoreSegment)])
    ).filter(Boolean);

    // If this is a page request without `.html` (e.g. `/published/<slug>/shop`, `/published/<slug>/story`,
    // `/published/<slug>/about`, `/published/<slug>/contact`, `/published/<slug>/product/123`)
    // OR has a trailing slash (`/published/<slug>/shop/`), redirect 307 to the canonical `.html` file
    // so relative `assets/css/store.css`, `assets/js/store.js`, and store.js pathname checks all succeed.
    if (!isStaticAssetRequest(relInsideStore)) {
      const userPortalView = resolveUnifiedUserPortalRoute(relInsideStore);
      const lastRawSeg = slugParts[slugParts.length - 1] || '';
      if (userPortalView && !/\.html?$/i.test(lastRawSeg)) {
        const canonicalUserSlug = normalizeTenantStoreId(rawStoreSegment, rawStoreSegment);
        const userUrl = new URL(`/user/${userPortalView}`, 'http://localhost');
        userUrl.searchParams.set('store', canonicalUserSlug);
        request.nextUrl.searchParams.forEach((val, key) => {
          if (!userUrl.searchParams.has(key)) userUrl.searchParams.set(key, val);
        });
        return safeExternalRedirect(`${userUrl.pathname}${userUrl.search}`, request, 307);
      }

      const resolvedTarget = resolvePublishedPageTarget(relInsideStore);
      const lastSeg = slugParts[slugParts.length - 1] || '';
      const hasHtmlExt = /\.html?$/i.test(lastSeg);
      const hasTrailingSlash = request.nextUrl.pathname.endsWith('/');

      if (!hasHtmlExt || hasTrailingSlash) {
        const targetUrl = new URL(`/published/${rawStoreSegment}/${resolvedTarget.fileName}`, 'http://localhost');
        request.nextUrl.searchParams.forEach((val, key) => {
          targetUrl.searchParams.set(key, val);
        });
        if (resolvedTarget.queryAdditions) {
          for (const [k, v] of Object.entries(resolvedTarget.queryAdditions)) {
            if (!targetUrl.searchParams.has(k)) {
              targetUrl.searchParams.set(k, v);
            }
          }
        }
        const hash = resolvedTarget.hash || '';
        return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}${hash}`, request, 307);
      }

      const candidateFiles = Array.from(
        new Set([resolvedTarget.fileName, relInsideStore, ...resolvedTarget.fallbackFiles])
      ).filter(Boolean);

      let found = await readCandidateBuffer(baseDir, storeAliases, candidateFiles);

      // Self-heal on Render sleep/cold start or partial upload: rehydrate published store bundle from blueprint/Supabase
      if (!found) {
        const rehydrateRes = await rehydratePublishedStoreIfNeeded({
          storeSlug: rawStoreSegment,
          missingRelativePath: resolvedTarget.fileName,
          request,
        });
        if (rehydrateRes.rehydrated) {
          const refreshedAliases = Array.from(
            new Set([rehydrateRes.canonicalSlug, ...storeAliases])
          ).filter(Boolean);
          found = await readCandidateBuffer(baseDir, refreshedAliases, candidateFiles);
        }
      }

      if (!found) {
        return new NextResponse(`File not found: ${path.join(rawStoreSegment, relInsideStore)}`, {
          status: 404,
        });
      }

      // Normalize legacy internal links (e.g. `/shop`, `/story`, `/about`) & inject live compliance/realtime scripts
      let html = normalizePublishedHtmlLinks(found.buffer.toString('utf-8'), found.matchedSlug || rawStoreSegment);
      // Guard older published bundles against ReferenceError when Tailwind CDN is slow or blocked
      if (html.includes('tailwind.config =') && !html.includes('window.tailwind = window.tailwind')) {
        html = html.replace(/tailwind\.config\s*=/, 'window.tailwind = window.tailwind || {};\n    tailwind.config =');
      }
      const snippets: string[] = [];
      if (!html.includes('cookie-consent.js')) {
        snippets.push('<script src="/static/cookie-consent.js" defer></script>');
      }
      if (!html.includes('realtime-sync.js')) {
        snippets.push('<script src="/static/realtime-sync.js" defer></script>');
      }
      if (snippets.length > 0) {
        const block = `${snippets.join('\n  ')}\n</body>`;
        html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, block) : `${html}\n${snippets.join('\n')}`;
      }

      return new NextResponse(new Uint8Array(Buffer.from(html, 'utf-8')), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          Pragma: 'no-cache',
        },
      });
    }

    // Static asset / data snapshot request (assets/css/..., assets/js/..., data/..., favicon.svg, manifest.json)
    const candidatePath = path.join(baseDir, rawStoreSegment, relInsideStore);
    validatePathSafety(baseDir, candidatePath);

    let foundAsset = await readCandidateBuffer(baseDir, storeAliases, [relInsideStore]);
    if (!foundAsset) {
      const rehydrateRes = await rehydratePublishedStoreIfNeeded({
        storeSlug: rawStoreSegment,
        missingRelativePath: relInsideStore,
        request,
      });
      if (rehydrateRes.rehydrated) {
        const refreshedAliases = Array.from(
          new Set([rehydrateRes.canonicalSlug, ...storeAliases])
        ).filter(Boolean);
        foundAsset = await readCandidateBuffer(baseDir, refreshedAliases, [relInsideStore]);
      }
    }

    if (!foundAsset) {
      return new NextResponse(`File not found: ${path.join(rawStoreSegment, relInsideStore)}`, {
        status: 404,
      });
    }

    const ext = path.extname(foundAsset.matchedRel || relInsideStore).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';

    return new NextResponse(new Uint8Array(foundAsset.buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        Pragma: 'no-cache',
      },
    });
  } catch (err: any) {
    return new NextResponse(`Access Denied: ${err.message}`, { status: 403 });
  }
}
