import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { prisma } from '@/lib/prisma';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId, resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { settingsService } from '@/lib/data/settings';
import { listStoreMedia, fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import {
  isGenericFaviconPlaceholder,
  isPlaceholderArtisanBrand,
  isSampleArtisanLogoPlaceholder,
  formatStoreSlugAsName,
} from '@/lib/branding/store-branding';
import { resolvePublishedStoreUrl } from '@/lib/branding/store-url';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try { await ensureHydratedFromSupabase(false); } catch {}
  const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
  const targetStoreId = resolveSellerTargetStoreId(request, undefined, 'artisancrafts');

  let storeId = targetStoreId;
  let storeName = targetStoreId === 'artisancrafts' ? 'ArtisanCrafts by Priya' : formatStoreSlugAsName(targetStoreId);
  let storeSlug = targetStoreId;
  let category = 'Handicrafts & Decor';
  let email = '';
  let phone = '';
  let logoUrl = '';
  let faviconUrl = '';

  const acceptName = (cand: unknown, slugForCheck: string): string => {
    const s = String(cand || '').trim();
    if (!s) return '';
    if (isPlaceholderArtisanBrand(s, slugForCheck)) return '';
    return s;
  };

  try {
    const dbStore = await prisma.store.findFirst({
      where: { OR: [{ id: targetStoreId }, { slug: targetStoreId }] },
    });
    if (dbStore) {
      storeId = dbStore.id;
      storeSlug = dbStore.slug || storeSlug;
      storeName = acceptName(dbStore.name, storeSlug) || storeName;
      category = dbStore.category || category;
      email = dbStore.ownerEmail || email;
    }

    const res = await blueprintStorage.load({ storeId: targetStoreId });
    if (res.success && res.data) {
      storeId = dbStore?.id || res.data.storeId || storeId;
      storeSlug = dbStore?.slug || res.data.blueprint?.store?.slug || storeSlug;
      storeName =
        acceptName(res.data.blueprint?.store?.name, storeSlug) ||
        acceptName(res.data.storeName, storeSlug) ||
        storeName;
      category = res.data.blueprint?.store?.category || category;
      email = res.data.blueprint?.store?.contactEmail || email;
      phone = res.data.blueprint?.store?.contactPhone || phone;
      const allBpSections = (res.data.blueprint?.pages || []).flatMap((p: any) => p?.sections || []);
      const hdrLogo = allBpSections.find((s: any) => s?.type === 'header' && s?.props?.logoUrl)?.props?.logoUrl;
      const ftrLogo = allBpSections.find((s: any) => s?.type === 'footer' && s?.props?.logoUrl)?.props?.logoUrl;
      const candLogo = hdrLogo || ftrLogo || res.data.blueprint?.store?.logoUrl || '';
      if (candLogo && !isSampleArtisanLogoPlaceholder(candLogo, storeSlug)) {
        logoUrl = candLogo;
      }
      const candFav = res.data.blueprint?.store?.faviconUrl || '';
      if (candFav && !isGenericFaviconPlaceholder(candFav)) {
        faviconUrl = candFav;
      }
    }

    const settings = await settingsService.get(undefined, storeSlug || targetStoreId);
    if (settings) {
      storeName = acceptName(settings.storeName, storeSlug) || storeName;
      if (!logoUrl && settings.logoUrl && !isSampleArtisanLogoPlaceholder(settings.logoUrl, storeSlug)) {
        logoUrl = settings.logoUrl;
      }
      if (!faviconUrl && settings.faviconUrl && !isGenericFaviconPlaceholder(settings.faviconUrl)) {
        faviconUrl = settings.faviconUrl;
      }
    }
    if (!logoUrl) {
      try {
        const { getBuyerInvoiceBrandingConfig } = await import('@/lib/data/invoice-settings-service');
        const invBranding = getBuyerInvoiceBrandingConfig(storeSlug || targetStoreId);
        if (invBranding?.logoUrl && !isSampleArtisanLogoPlaceholder(invBranding.logoUrl, storeSlug)) {
          logoUrl = invBranding.logoUrl;
        }
      } catch {}
    }
    if (!logoUrl) {
      try {
        const logos = await listStoreMedia(storeSlug || targetStoreId, 'logos');
        if (Array.isArray(logos) && logos.length > 0) {
          logoUrl = logos[0].url;
        }
      } catch {}
    }
    if (!faviconUrl && logoUrl) faviconUrl = logoUrl;
  } catch (err) {
    console.warn('[api/seller/context] Error loading blueprint:', err);
  }

  const baseDir = path.resolve(process.cwd(), 'published');
  const hasLocalPublish = fs.existsSync(path.join(baseDir, storeSlug, 'index.html'));
  const hasCloudPublish =
    !hasLocalPublish && !process.env.VITEST
      ? Boolean(await fetchPublishedArtifactFromCloud(storeSlug, 'index.html').catch(() => null))
      : false;
  const isPublished = hasLocalPublish || hasCloudPublish;

  const localStoreUrl = isPublished
    ? `/published/${storeSlug}/index.html`
    : `/preview/index.html?store=${encodeURIComponent(storeSlug)}`;

  const publishedUrl = isPublished
    ? resolvePublishedStoreUrl(storeSlug, { request })
    : `/published/${storeSlug}/index.html`;

  const builderUrl = `/builder?store=${encodeURIComponent(storeSlug)}`;

  return NextResponse.json(
    {
      success: true,
      // Top-level aliases (additive): ranking page + other clients read these directly.
      storeId,
      slug: storeSlug,
      activeStoreId: storeId,
      store: {
        id: storeId,
        name: storeName,
        slug: storeSlug,
        category,
        email,
        phone,
        logoUrl,
        faviconUrl,
        localStoreUrl,
        publishedUrl,
        builderUrl,
        isPublished,
      },
      authenticated: Boolean(cookieStoreId),
      cookieStoreId: cookieStoreId || null,
      isFreshStore: false,
      localStoreUrl,
      publishedUrl,
      builderUrl,
    },
    { headers: { 'Cache-Control': 'no-store, private' } }
  );
}

