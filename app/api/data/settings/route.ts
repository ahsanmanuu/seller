import { NextRequest, NextResponse } from 'next/server';
import { settingsService } from '@/lib/data/settings';
import { sampleSettings } from '@/lib/data/binding';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { isSupabaseConfigured, listStoreMedia, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { syncStoreBrandingEverywhere } from '@/lib/branding/server-branding-sync';
import { isGenericFaviconPlaceholder, isSampleArtisanLogoPlaceholder } from '@/lib/branding/store-branding';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';

export async function GET(request: NextRequest) {
  try {
    // Ensure local data is hydrated from Supabase after Render sleep/restart
    await ensureHydratedFromSupabase(false);

    const rawStoreId = extractStoreIdFromRequest(request) || resolveAuthenticatedSellerStoreId(request);
    const storeId = rawStoreId ? normalizeTenantStoreId(rawStoreId) : undefined;
    const settings = await settingsService.get(undefined, storeId);
    let resolvedLogoUrl =
      settings?.logoUrl && !isSampleArtisanLogoPlaceholder(settings.logoUrl, storeId)
        ? settings.logoUrl
        : '';
    let resolvedFaviconUrl =
      settings?.faviconUrl && !isGenericFaviconPlaceholder(settings.faviconUrl)
        ? settings.faviconUrl
        : '';
    let resolvedStoreName = settings?.storeName || '';
    if ((!resolvedLogoUrl || !resolvedFaviconUrl || !resolvedStoreName) && storeId) {
      try {
        const bpRes = await blueprintStorage.load({ storeId });
        const bp = bpRes.data?.blueprint;
        const headerLogo = bp?.pages
          ?.flatMap((p: any) => p.sections || [])
          ?.find((s: any) => s.type === 'header' && s.props?.logoUrl)?.props?.logoUrl;
        if (!resolvedLogoUrl) {
          const candidateLogo = headerLogo || bp?.store?.logoUrl || '';
          if (!isSampleArtisanLogoPlaceholder(candidateLogo, storeId)) {
            resolvedLogoUrl = candidateLogo;
          }
        }
        if (!resolvedFaviconUrl && !isGenericFaviconPlaceholder(bp?.store?.faviconUrl)) {
          resolvedFaviconUrl = String(bp?.store?.faviconUrl || '').trim();
        }
        if (!resolvedStoreName && bp?.store?.name) {
          resolvedStoreName = bp.store.name;
        }
      } catch {}
    }
    if (!resolvedLogoUrl && storeId) {
      try {
        const logos = await listStoreMedia(storeId, 'logos');
        if (Array.isArray(logos) && logos.length > 0) {
          resolvedLogoUrl = logos[0].url;
        }
      } catch {}
    }
    if (!resolvedFaviconUrl && resolvedLogoUrl) {
      resolvedFaviconUrl = resolvedLogoUrl;
    }
    const fallback = storeId
      ? {
          ...sampleSettings,
          id: `settings_${storeId}`,
          storeId,
          storeName: resolvedStoreName || storeId,
          logoUrl: resolvedLogoUrl,
          faviconUrl: resolvedFaviconUrl,
          email: '',
          phone: '',
          address: '',
        }
      : sampleSettings;
    const data = settings
      ? {
          ...settings,
          ...(resolvedStoreName ? { storeName: resolvedStoreName } : {}),
          ...(resolvedLogoUrl ? { logoUrl: resolvedLogoUrl } : {}),
          ...(resolvedFaviconUrl ? { faviconUrl: resolvedFaviconUrl } : {}),
        }
      : fallback;
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawStoreId = extractStoreIdFromRequest(request, body) || resolveAuthenticatedSellerStoreId(request);
    const storeId = rawStoreId ? normalizeTenantStoreId(rawStoreId) : undefined;
    const existing = await settingsService.get(undefined, storeId);

    let result;
    if (existing) {
      result = await settingsService.update(existing.id, { ...body, ...(storeId ? { storeId } : {}) });
    } else {
      result = await settingsService.create({
        ...sampleSettings,
        ...body,
        ...(storeId ? { id: body.id || `settings_${storeId}`, storeId } : {}),
      });
    }

    const targetStoreId = normalizeTenantStoreId(storeId || result?.storeId, 'artisancrafts');
    try {
      await syncStoreBrandingEverywhere({
        storeId: targetStoreId,
        storeSlug: targetStoreId,
        ...(body.storeName !== undefined ? { storeName: body.storeName } : {}),
        ...(body.logoUrl !== undefined ? { logoUrl: body.logoUrl } : {}),
        ...(body.faviconUrl !== undefined ? { faviconUrl: body.faviconUrl } : {}),
        syncBlueprint: body.storeName !== undefined || body.logoUrl !== undefined || body.faviconUrl !== undefined,
        syncPublishedOnDisk: true,
      });
    } catch {}

    if (supabaseAdmin && isSupabaseConfigured() && result) {
      try {
        await supabaseAdmin
          .from('store_settings')
          .upsert(
            {
              store_id: targetStoreId,
              store_name: result.storeName || targetStoreId,
              logo_url: result.logoUrl || null,
              favicon_url: result.faviconUrl || null,
              settings: result,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'store_id' }
          );
      } catch {}
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  return POST(request);
}

