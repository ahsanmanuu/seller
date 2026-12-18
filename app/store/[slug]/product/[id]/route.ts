import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { sanitizeStoreId } from '@/lib/security/sanitize';
import { fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';

// Product detail - dynamic for slug resolution, but can cache redirects for 5 minutes
export const dynamic = 'force-dynamic';
export const revalidate = 300;

export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string; id: string } }
) {
  const { slug, id } = params;
  let safeSlug = '';
  try {
    safeSlug = sanitizeStoreId(slug);
  } catch {
    safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, '');
  }

  const baseDir = path.resolve(process.cwd(), 'published');

  // Check if store or active store is published
  let targetSlug = safeSlug;
  if (!fs.existsSync(path.join(baseDir, targetSlug, 'product.html'))) {
    try {
      const latestRes = await blueprintStorage.load();
      if (latestRes.success && latestRes.data) {
        const activeSlug =
          latestRes.data.blueprint?.store?.slug || latestRes.data.storeId;
        if (
          activeSlug &&
          fs.existsSync(path.join(baseDir, activeSlug, 'product.html'))
        ) {
          targetSlug = activeSlug;
        }
      }
    } catch { }
  }

  const hasLocalProduct = fs.existsSync(path.join(baseDir, targetSlug, 'product.html'));
  const hasCloudProduct = !hasLocalProduct
    ? Boolean(await fetchPublishedArtifactFromCloud(targetSlug, 'product.html').catch(() => null))
    : false;

  if (hasLocalProduct || hasCloudProduct) {
    return safeExternalRedirect(
      `/published/${targetSlug}/product.html?id=${encodeURIComponent(id)}`,
      request,
      307,
      { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' }
    );
  }

  const embedUrl = new URL('/preview/shop.html', 'http://localhost');
  embedUrl.searchParams.set('store', targetSlug);
  embedUrl.searchParams.set('product', id);
  embedUrl.searchParams.set('embed', '1');
  return safeExternalRedirect(
    `${embedUrl.pathname}${embedUrl.search}`,
    request,
    307,
    { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' }
  );
}
