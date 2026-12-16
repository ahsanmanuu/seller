import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { sanitizeStoreId } from '@/lib/security/sanitize';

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
    } catch {}
  }

  if (fs.existsSync(path.join(baseDir, targetSlug, 'product.html'))) {
    const response = NextResponse.redirect(
      new URL(`/published/${targetSlug}/product.html?id=${encodeURIComponent(id)}`, request.url),
      307
    );
    response.headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    return response;
  }

  const embedUrl = new URL('/preview/shop.html', request.url);
  embedUrl.searchParams.set('store', targetSlug);
  embedUrl.searchParams.set('product', id);
  embedUrl.searchParams.set('embed', '1');
  const response = NextResponse.redirect(embedUrl, 307);
  response.headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  return response;
}
