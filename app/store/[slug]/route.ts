import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { prisma } from '@/lib/prisma';
import { sanitizeStoreId } from '@/lib/security/sanitize';
import { getTenantStoreAliases } from '@/lib/security/tenant';
import { fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';
import { resolveExternalOriginForRedirect, safeExternalRedirect } from '@/lib/branding/safe-redirect';
import { rehydratePublishedStoreIfNeeded } from '@/lib/generator/rehydrate';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> | { slug: string } }
) {
  const { slug: rawSlug } = await Promise.resolve(params);
  if (!rawSlug) {
    return safeExternalRedirect('/store', request, 307);
  }

  let safeSlug = '';
  try {
    safeSlug = sanitizeStoreId(rawSlug);
  } catch {
    safeSlug = rawSlug.replace(/[^a-zA-Z0-9_-]/g, '');
  }

  const baseDir = path.resolve(process.cwd(), 'published');

  // 1. Check direct folder or cloud artifact or tenant aliases strictly for THIS store
  for (const candidate of Array.from(new Set([safeSlug, ...getTenantStoreAliases(safeSlug)]))) {
    const publishedStoreDir = path.join(baseDir, candidate);
    const hasLocal = fs.existsSync(path.join(publishedStoreDir, 'index.html'));
    const hasCloud = !hasLocal ? Boolean(await fetchPublishedArtifactFromCloud(candidate, 'index.html').catch(() => null)) : false;
    if (hasLocal || hasCloud) {
      const targetUrl = new URL(`/published/${candidate}/index.html`, 'http://localhost');
      request.nextUrl.searchParams.forEach((val, key) => {
        targetUrl.searchParams.set(key, val);
      });
      return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}`, request, 307);
    }
  }

  // 2. Check Prisma Store record or tenant-scoped blueprint if id !== slug
  let resolvedSlug = safeSlug;
  try {
    const dbStore = await prisma.store.findFirst({
      where: { OR: [{ id: safeSlug }, { slug: safeSlug }] },
      select: { slug: true },
    });
    if (dbStore?.slug) {
      resolvedSlug = sanitizeStoreId(dbStore.slug);
      const hasLocal = fs.existsSync(path.join(baseDir, resolvedSlug, 'index.html'));
      const hasCloud = !hasLocal ? Boolean(await fetchPublishedArtifactFromCloud(resolvedSlug, 'index.html').catch(() => null)) : false;
      if (hasLocal || hasCloud) {
        const targetUrl = new URL(`/published/${resolvedSlug}/index.html`, 'http://localhost');
        request.nextUrl.searchParams.forEach((val, key) => {
          targetUrl.searchParams.set(key, val);
        });
        return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}`, request, 307);
      }
    }

    const loadRes = await blueprintStorage.load({ storeId: safeSlug });
    if (loadRes.success && loadRes.data) {
      const bpSlug = loadRes.data.blueprint?.store?.slug || loadRes.data.storeId;
      if (bpSlug) {
        resolvedSlug = sanitizeStoreId(bpSlug);
        const hasLocal = fs.existsSync(path.join(baseDir, resolvedSlug, 'index.html'));
        const hasCloud = !hasLocal ? Boolean(await fetchPublishedArtifactFromCloud(resolvedSlug, 'index.html').catch(() => null)) : false;
        if (hasLocal || hasCloud) {
          const targetUrl = new URL(`/published/${resolvedSlug}/index.html`, 'http://localhost');
          request.nextUrl.searchParams.forEach((val, key) => {
            targetUrl.searchParams.set(key, val);
          });
          return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}`, request, 307);
        }
      }
    }

    // 2b. Self-heal published store from DB/Supabase/Blueprint on cold start
    const rehydrateRes = await rehydratePublishedStoreIfNeeded({
      storeSlug: resolvedSlug || safeSlug,
      missingRelativePath: 'index.html',
      request,
    });
    if (rehydrateRes.rehydrated) {
      const targetUrl = new URL(`/published/${rehydrateRes.canonicalSlug}/index.html`, 'http://localhost');
      request.nextUrl.searchParams.forEach((val, key) => {
        targetUrl.searchParams.set(key, val);
      });
      return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}`, request, 307);
    }
  } catch { }

  // 3. On cloud/Render origins, route to the canonical published storefront URL
  // for this store — that route self-heals/rehydrates from DB or Supabase when
  // local artifacts are missing after a cold start, and never emits localhost:10000.
  if (resolveExternalOriginForRedirect(request)) {
    const canonicalUrl = new URL(`/published/${resolvedSlug || safeSlug}/index.html`, 'http://localhost');
    request.nextUrl.searchParams.forEach((val, key) => {
      if (!canonicalUrl.searchParams.has(key)) canonicalUrl.searchParams.set(key, val);
    });
    return safeExternalRedirect(`${canonicalUrl.pathname}${canonicalUrl.search}`, request, 307);
  }

  // 4. Local fallback: THIS store's clean embed storefront canvas (never another
  // seller's store, and never the visual-editor draft preview chrome)
  const embedUrl = new URL('/preview/index.html', 'http://localhost');
  embedUrl.searchParams.set('store', resolvedSlug || safeSlug);
  embedUrl.searchParams.set('embed', '1');
  request.nextUrl.searchParams.forEach((val, key) => {
    if (!embedUrl.searchParams.has(key)) embedUrl.searchParams.set(key, val);
  });
  return safeExternalRedirect(`${embedUrl.pathname}${embedUrl.search}`, request, 307);
}
