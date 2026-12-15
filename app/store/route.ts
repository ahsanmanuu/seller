import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { prisma } from '@/lib/prisma';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const baseDir = path.resolve(process.cwd(), 'published');

  // 1. Honor explicit ?store= / ?storeId= query param OR signed seller session cookie first
  const explicitStore = extractStoreIdFromRequest(request);
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  const scopedTarget = explicitStore || cookieStore;

  if (scopedTarget) {
    let resolvedSlug = normalizeTenantStoreId(scopedTarget, 'artisancrafts');
    try {
      const dbStore = await prisma.store.findFirst({
        where: { OR: [{ id: scopedTarget }, { slug: scopedTarget }] },
        select: { slug: true },
      });
      if (dbStore?.slug) {
        resolvedSlug = normalizeTenantStoreId(dbStore.slug, resolvedSlug);
      } else {
        const bpRes = await blueprintStorage.load({ storeId: scopedTarget });
        if (bpRes.success && bpRes.data?.blueprint?.store?.slug) {
          resolvedSlug = normalizeTenantStoreId(bpRes.data.blueprint.store.slug, resolvedSlug);
        }
      }
    } catch {}

    if (fs.existsSync(path.join(baseDir, resolvedSlug, 'index.html'))) {
      const targetUrl = new URL(`/published/${resolvedSlug}/index.html`, request.url);
      request.nextUrl.searchParams.forEach((val, key) => {
        if (key !== 'store' && key !== 'storeId') targetUrl.searchParams.set(key, val);
      });
      return NextResponse.redirect(targetUrl, 307);
    }

    const previewUrl = new URL(`/preview/index.html?store=${encodeURIComponent(resolvedSlug)}`, request.url);
    return NextResponse.redirect(previewUrl, 307);
  }

  // 2. Unauthenticated anonymous fallback: check latest saved blueprint only when no session/param is set
  try {
    const latestRes = await blueprintStorage.load();
    if (latestRes.success && latestRes.data) {
      const activeSlug =
        latestRes.data.blueprint?.store?.slug || latestRes.data.storeId;
      if (
        activeSlug &&
        fs.existsSync(path.join(baseDir, activeSlug, 'index.html'))
      ) {
        const targetUrl = new URL(
          `/published/${activeSlug}/index.html`,
          request.url
        );
        request.nextUrl.searchParams.forEach((val, key) => {
          targetUrl.searchParams.set(key, val);
        });
        return NextResponse.redirect(targetUrl, 307);
      }
    }
  } catch (err) {
    console.warn('[store:root] Error resolving active blueprint:', err);
  }

  // 3. Fallback: check published directories on disk
  if (fs.existsSync(baseDir)) {
    const entries = fs.readdirSync(baseDir, { withFileTypes: true });
    const preferredOrder = ['dtech-cart', 'artisancrafts'];
    for (const pref of preferredOrder) {
      if (fs.existsSync(path.join(baseDir, pref, 'index.html'))) {
        const targetUrl = new URL(`/published/${pref}/index.html`, request.url);
        request.nextUrl.searchParams.forEach((val, key) => {
          targetUrl.searchParams.set(key, val);
        });
        return NextResponse.redirect(targetUrl, 307);
      }
    }

    const anyStore = entries.find(
      (e) =>
        e.isDirectory() &&
        !e.name.startsWith('.') &&
        fs.existsSync(path.join(baseDir, e.name, 'index.html'))
    );
    if (anyStore) {
      const targetUrl = new URL(
        `/published/${anyStore.name}/index.html`,
        request.url
      );
      request.nextUrl.searchParams.forEach((val, key) => {
        targetUrl.searchParams.set(key, val);
      });
      return NextResponse.redirect(targetUrl, 307);
    }
  }

  return NextResponse.redirect(new URL('/preview/index.html', request.url), 307);
}
