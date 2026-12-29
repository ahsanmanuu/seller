import { NextRequest, NextResponse } from 'next/server';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { settingsService } from '@/lib/data/settings';
import { sampleSettings } from '@/lib/data/binding';
import { normalizeTenantStoreId, extractStoreIdFromRequest, ARTISAN_LEGACY_ALIASES, isTenantMatch } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { resolveAdminSession } from '@/lib/auth/admin-auth';
import { prisma } from '@/lib/prisma';
import { supabaseAdmin, isSupabaseConfigured } from '@/lib/storage/supabase-storage';
import { syncPublishedStoreDirectoryBranding } from '@/lib/branding/server-branding-sync';
import { isGenericFaviconPlaceholder, isSampleArtisanLogoPlaceholder } from '@/lib/branding/store-branding';
import { success, error, withApiHandler } from '@/lib/api/response';

async function handleSave(request: NextRequest, _requestId: string) {
  const body = await request.json();
  const { storeId: rawStoreId, blueprint, dataSourceMode, selectedPageId, expectedVersion } = body;

  if (!blueprint) {
    return error('VALIDATION_ERROR', 'Blueprint payload is required.', 400);
  }

  const explicitQuery = request.nextUrl?.searchParams?.get('storeId') || request.nextUrl?.searchParams?.get('store');
  const explicitOrBody = extractStoreIdFromRequest(request, { storeId: rawStoreId });
  const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
  const isAdmin = Boolean(resolveAdminSession(request));

  // Strict tenant boundary: a signed-in non-admin seller can NEVER save into another seller's store
  if (cookieStoreId && !isAdmin) {
    const requestedTarget = explicitQuery?.trim() || explicitOrBody;
    if (requestedTarget && !(ARTISAN_LEGACY_ALIASES as string[]).includes(requestedTarget.toLowerCase()) && !isTenantMatch(requestedTarget, cookieStoreId)) {
      return error('FORBIDDEN', 'Forbidden: cannot save blueprint for another store.', 403);
    }
  }

  const inferredStoreId =
    cookieStoreId && !isAdmin
      ? cookieStoreId
      : explicitQuery && explicitQuery.trim()
        ? explicitQuery.trim()
        : explicitOrBody && (explicitOrBody && !(ARTISAN_LEGACY_ALIASES as string[]).includes(explicitOrBody.toLowerCase()) || !cookieStoreId)
          ? explicitOrBody
          : cookieStoreId ||
            (blueprint?.store?.slug && !(ARTISAN_LEGACY_ALIASES as string[]).includes(blueprint.store.slug.toLowerCase()) ? blueprint.store.slug : undefined) ||
            blueprint?.store?.id ||
            blueprint?.store?.slug;
  const storeId = inferredStoreId ? normalizeTenantStoreId(inferredStoreId) : undefined;

  const result = await blueprintStorage.save({
    storeId,
    blueprint,
    dataSourceMode,
    selectedPageId,
    ...(expectedVersion !== undefined ? { expectedVersion: Number(expectedVersion) } : {}),
  });

  if (!result.success) {
    if (result.conflict) {
      return error('VERSION_CONFLICT', result.error || 'Version conflict', 409, result.conflict.details);
    }
    return error('VALIDATION_ERROR', result.error || 'Failed to save blueprint', 400, {
      validationErrors: result.validationErrors,
    });
  }

  // Silently sync store profile, theme config & settings to Prisma and Supabase (tenant-isolated)
  try {
    const targetStoreId = normalizeTenantStoreId(result.storeId || storeId);
    const headerWithLogo = (blueprint?.pages || [])
      .flatMap((p: any) => p?.sections || [])
      .find((s: any) => s?.type === 'header');
    const rawLogo = headerWithLogo?.props?.logoUrl !== undefined ? headerWithLogo.props.logoUrl : blueprint?.store?.logoUrl;
    const logoUrl = !isSampleArtisanLogoPlaceholder(rawLogo, targetStoreId) ? String(rawLogo || '').trim() : '';
    const rawFav = blueprint?.store?.faviconUrl;
    const faviconUrl = !isGenericFaviconPlaceholder(rawFav) ? String(rawFav || '').trim() : '';
    const storeMeta = blueprint?.store || {};
    const themeMeta = blueprint?.theme || {};

    try {
      await prisma.store.updateMany({
        where: {
          OR: [
            { id: result.storeId || targetStoreId },
            { slug: storeMeta.slug || targetStoreId },
          ],
        },
        data: {
          ...(storeMeta.name ? { name: storeMeta.name } : {}),
          ...(storeMeta.description ? { description: storeMeta.description } : {}),
          ...(storeMeta.category ? { category: storeMeta.category } : {}),
        },
      });
    } catch {}

    const settingsPatch: Record<string, any> = {
      storeId: targetStoreId,
      ...(storeMeta.name ? { storeName: storeMeta.name } : {}),
      ...(rawLogo !== undefined ? { logoUrl } : {}),
      ...(rawFav !== undefined ? { faviconUrl } : {}),
      ...(storeMeta.currency ? { currency: storeMeta.currency } : {}),
      ...(storeMeta.locale ? { locale: storeMeta.locale } : {}),
      ...(storeMeta.contactEmail ? { email: storeMeta.contactEmail } : {}),
      ...(storeMeta.contactPhone ? { phone: storeMeta.contactPhone } : {}),
      ...(storeMeta.socialLinks ? { socialLinks: JSON.stringify(storeMeta.socialLinks) } : {}),
    };

    const existingSettings = await settingsService.get(undefined, targetStoreId);
    let syncedSettings = existingSettings;
    if (existingSettings) {
      syncedSettings = await settingsService.update(existingSettings.id, settingsPatch);
    } else {
      syncedSettings = await settingsService.create({
        ...sampleSettings,
        id: `settings_${targetStoreId}`,
        ...settingsPatch,
        storeName: storeMeta.name || targetStoreId,
        logoUrl: logoUrl || (isTenantMatch(targetStoreId, 'artisancrafts') ? sampleSettings.logoUrl : ''),
        faviconUrl: faviconUrl || '',
      });
    }

    if (supabaseAdmin && isSupabaseConfigured()) {
      const nowIso = new Date().toISOString();
      const activeThemeId = String(themeMeta.preset || 'custom');
      const masterFooter = (blueprint.pages || [])
        .flatMap((p: any) => p?.sections || [])
        .find((s: any) => s?.type === 'footer');
      let existingPublishedFlag = false;
      try {
        const { data: existingTheme } = await supabaseAdmin
          .from('store_themes')
          .select('is_published')
          .eq('store_id', targetStoreId)
          .eq('active_theme_id', activeThemeId)
          .maybeSingle();
        if (existingTheme && existingTheme.is_published === true) {
          existingPublishedFlag = true;
        }
      } catch {}

      const coreThemeRow = {
        id: `theme_${targetStoreId}_${activeThemeId}`,
        store_id: targetStoreId,
        active_theme_id: activeThemeId,
        name: storeMeta.name ? `${storeMeta.name} (${activeThemeId})` : activeThemeId,
        primary_color: themeMeta.colors?.primary || '#059669',
        secondary_color: themeMeta.colors?.secondary || '#0f766e',
        background_color: themeMeta.colors?.background || '#090d16',
        text_color: themeMeta.colors?.text || '#ffffff',
        font_family: themeMeta.typography?.fontHeading || 'Outfit',
        font_size: themeMeta.typography?.fontSizeBase || '16px',
        logo_url: logoUrl || null,
        favicon_url: faviconUrl || null,
        is_published: existingPublishedFlag,
        updated_at: nowIso,
      };
      const extendedThemeRow = {
        ...coreThemeRow,
        mode: themeMeta.mode === 'dark' ? 'dark' : 'light',
        surface_color: themeMeta.colors?.surface || null,
        muted_color: themeMeta.colors?.muted || null,
        border_color: themeMeta.colors?.border || null,
        accent_color: themeMeta.colors?.accent || null,
        heading_color: (themeMeta.colors as any)?.headingColor || null,
        font_heading: themeMeta.typography?.fontHeading || null,
        font_body: themeMeta.typography?.fontBody || null,
        heading_colors: {
          headingColor: (themeMeta.colors as any)?.headingColor,
          h1Color: (themeMeta.colors as any)?.h1Color,
          h2Color: (themeMeta.colors as any)?.h2Color,
          h3Color: (themeMeta.colors as any)?.h3Color,
          h4Color: (themeMeta.colors as any)?.h4Color,
          h5Color: (themeMeta.colors as any)?.h5Color,
          h6Color: (themeMeta.colors as any)?.h6Color,
        },
        typography: themeMeta.typography || {},
        effects: (themeMeta as any).effects || {},
        footer_styles: masterFooter?.styles || {},
      };

      const mergedSettingsPayload = {
        ...(syncedSettings || settingsPatch || {}),
        storeName: storeMeta.name || targetStoreId,
        ...(rawLogo !== undefined ? { logoUrl: logoUrl || '' } : {}),
        ...(rawFav !== undefined ? { faviconUrl: faviconUrl || '' } : {}),
        blueprint,
        updatedAt: nowIso,
      };

      await Promise.race([
        Promise.allSettled([
          supabaseAdmin
            .from('stores')
            .upsert(
              {
                id: result.storeId || targetStoreId,
                slug: storeMeta.slug || targetStoreId,
                name: storeMeta.name || targetStoreId,
                ...(storeMeta.category ? { category: storeMeta.category } : {}),
                theme_config: themeMeta,
                settings: mergedSettingsPayload,
              },
              { onConflict: 'id' }
            )
            .then((r) => {
              if (r.error) console.warn('[api/store/save] stores upsert error:', r.error.message);
            }),
          supabaseAdmin
            .from('store_settings')
            .upsert(
              {
                store_id: targetStoreId,
                settings: mergedSettingsPayload,
                updated_at: nowIso,
              },
              { onConflict: 'store_id' }
            )
            .then((r) => {
              if (r.error) console.warn('[api/store/save] store_settings upsert error:', r.error.message);
            }),
          supabaseAdmin
            .from('store_themes')
            .upsert(coreThemeRow, { onConflict: 'id' })
            .then((r) => {
              if (r.error) console.warn('[api/store/save] store_themes upsert error:', r.error.message);
            }),
        ]),
        new Promise((resolve) => setTimeout(resolve, 3500)),
      ]);
    }

    // Auto-sync already published directory on disk so store logo/name/favicon stay fresh
    try {
      const pubSlug = normalizeTenantStoreId(storeMeta.slug || targetStoreId);
      await syncPublishedStoreDirectoryBranding(pubSlug, {
        storeName: storeMeta.name,
        logoUrl: rawLogo !== undefined ? logoUrl : undefined,
        faviconUrl: rawFav !== undefined ? faviconUrl : undefined,
        category: storeMeta.category,
        primaryColor: themeMeta.colors?.primary,
        backgroundColor: themeMeta.colors?.background,
        blueprint,
      });
    } catch {}
  } catch {}

  return success({
    storeId: result.storeId,
    version: result.version,
    lastEditedAt: result.lastEditedAt,
  }, { requestId: _requestId });
}

export const POST = withApiHandler(handleSave);

