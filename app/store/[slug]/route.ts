import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { prisma } from '@/lib/prisma';
import { sanitizeStoreId } from '@/lib/security/sanitize';
import { getTenantStoreAliases } from '@/lib/security/tenant';
import { fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> | { slug: string } }
) {
  const { slug: rawSlug } = await Promise.resolve(params);
  if (!rawSlug) {
    return NextResponse.redirect(new URL('/store', request.url), 307);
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
      const targetUrl = new URL(`/published/${candidate}/index.html`, request.url);
      request.nextUrl.searchParams.forEach((val, key) => {
        targetUrl.searchParams.set(key, val);
      });
      return NextResponse.redirect(targetUrl, 307);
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
      if (fs.existsSync(path.join(baseDir, resolvedSlug, 'index.html'))) {
        const targetUrl = new URL(`/published/${resolvedSlug}/index.html`, request.url);
        request.nextUrl.searchParams.forEach((val, key) => {
          targetUrl.searchParams.set(key, val);
        });
        return NextResponse.redirect(targetUrl, 307);
      }
    }

    const loadRes = await blueprintStorage.load({ storeId: safeSlug });
    if (loadRes.success && loadRes.data) {
      const bpSlug = loadRes.data.blueprint?.store?.slug || loadRes.data.storeId;
      if (bpSlug) {
        resolvedSlug = sanitizeStoreId(bpSlug);
        if (fs.existsSync(path.join(baseDir, resolvedSlug, 'index.html'))) {
          const targetUrl = new URL(`/published/${resolvedSlug}/index.html`, request.url);
          request.nextUrl.searchParams.forEach((val, key) => {
            targetUrl.searchParams.set(key, val);
          });
          return NextResponse.redirect(targetUrl, 307);
        }
      }
    }
  } catch {}

  // 3. Fallback: THIS store's clean embed storefront canvas (never another
  // seller's store, and never the visual-editor draft preview chrome)
  const embedUrl = new URL('/preview/index.html', request.url);
  embedUrl.searchParams.set('store', resolvedSlug || safeSlug);
  embedUrl.searchParams.set('embed', '1');
  request.nextUrl.searchParams.forEach((val, key) => {
    if (!embedUrl.searchParams.has(key)) embedUrl.searchParams.set(key, val);
  });
  return NextResponse.redirect(embedUrl, 307);
}
