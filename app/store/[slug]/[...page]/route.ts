import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';
import { getTenantStoreAliases, normalizeTenantStoreId } from '@/lib/security/tenant';
import { fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';
import {
  resolvePublishedPageTarget,
  resolveUnifiedUserPortalRoute,
} from '@/lib/branding/published-links';
import { rehydratePublishedStoreIfNeeded } from '@/lib/generator/rehydrate';

export const dynamic = 'force-dynamic';

/**
 * Resolves `/store/<slug>/<page>` (including `/store/<slug>/shop`, `/store/<slug>/about`,
 * `/store/<slug>/story`, `/store/<slug>/contact`, `/store/<slug>/faq`, custom pages, and `.html` paths)
 * cleanly to `/published/<resolvedSlug>/<page>.html` for published stores or
 * `/preview/<page>.html?store=<resolvedSlug>&embed=1` for unpublished drafts.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string; page: string[] }> | { slug: string; page: string[] } }
) {
  const resolved = await Promise.resolve(params);
  const rawSlug = resolved.slug || 'artisancrafts';
  const safeSlug = normalizeTenantStoreId(rawSlug, 'artisancrafts');
  const candidateSlugs = Array.from(new Set([safeSlug, ...getTenantStoreAliases(safeSlug)])).filter(Boolean);

  const subPath = (resolved.page || []).filter(Boolean).join('/') || 'index.html';
  const unifiedUserView = resolveUnifiedUserPortalRoute(subPath);
  if (unifiedUserView) {
    const userUrl = new URL(`/user/${unifiedUserView}`, 'http://localhost');
    userUrl.searchParams.set('store', safeSlug);
    request.nextUrl.searchParams.forEach((val, key) => {
      if (!userUrl.searchParams.has(key)) userUrl.searchParams.set(key, val);
    });
    return safeExternalRedirect(`${userUrl.pathname}${userUrl.search}`, request, 307);
  }
  const target = resolvePublishedPageTarget(subPath);

  const pubBaseDir = path.resolve(process.cwd(), 'published');
  let publishedSlug = safeSlug;
  let isPublished = false;

  // 1. Check local disk across tenant aliases
  for (const candidate of candidateSlugs) {
    const idxFile = path.join(pubBaseDir, candidate, 'index.html');
    const pageFile = path.join(pubBaseDir, candidate, target.fileName);
    if (fs.existsSync(pageFile) || fs.existsSync(idxFile)) {
      publishedSlug = candidate;
      isPublished = true;
      break;
    }
  }

  // 2. Check Supabase Storage cloud published artifacts across aliases
  if (!isPublished) {
    for (const candidate of candidateSlugs) {
      const cloudBuf =
        (await fetchPublishedArtifactFromCloud(candidate, target.fileName)) ||
        (await fetchPublishedArtifactFromCloud(candidate, 'index.html'));
      if (cloudBuf) {
        publishedSlug = candidate;
        isPublished = true;
        break;
      }
    }
  }

  // 3. Check Prisma Store & PublishedDeployment
  let resolvedStoreSlug = publishedSlug;
  if (!isPublished) {
    try {
      const dbStore = await prisma.store.findFirst({
        where: {
          OR: candidateSlugs.flatMap((c) => [{ id: c }, { slug: c }]),
        },
        select: { id: true, slug: true },
      });
      if (dbStore) {
        resolvedStoreSlug = normalizeTenantStoreId(dbStore.slug || dbStore.id, safeSlug);
      }
    } catch {}

    // 4. Attempt self-healing rehydration if store is marked published in DB/Supabase/Blueprint
    const rehydrateRes = await rehydratePublishedStoreIfNeeded({
      storeSlug: resolvedStoreSlug,
      missingRelativePath: target.fileName,
      request,
    });
    if (rehydrateRes.rehydrated) {
      publishedSlug = rehydrateRes.canonicalSlug;
      isPublished = true;
    }
  }

  const extraParams = new URLSearchParams(request.nextUrl.searchParams);
  if (target.queryAdditions) {
    for (const [k, v] of Object.entries(target.queryAdditions)) {
      if (!extraParams.has(k)) extraParams.set(k, v);
    }
  }

  if (isPublished) {
    const qs = extraParams.toString() ? `?${extraParams.toString()}` : '';
    const hash = target.hash || '';
    return safeExternalRedirect(`/published/${publishedSlug}/${target.fileName}${qs}${hash}`, request, 307);
  }

  // Unpublished draft fallback: verify blueprint alias if present and open clean interactive preview sub-page
  for (const candidate of candidateSlugs) {
    try {
      const bp = await blueprintStorage.load({ storeId: candidate });
      if (bp.success && bp.data?.blueprint?.store?.slug) {
        resolvedStoreSlug = normalizeTenantStoreId(bp.data.blueprint.store.slug, resolvedStoreSlug);
        break;
      }
    } catch {}
  }

  extraParams.set('store', resolvedStoreSlug);
  extraParams.set('embed', '1');
  const previewQs = extraParams.toString() ? `?${extraParams.toString()}` : '';
  const hash = target.hash || '';
  return safeExternalRedirect(`/preview/${target.fileName}${previewQs}${hash}`, request, 307);
}
