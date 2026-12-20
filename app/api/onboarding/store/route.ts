import { NextRequest, NextResponse } from 'next/server';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { sampleStoreBlueprint } from '@/lib/data/sample-blueprint';
import { normalizeStoreBlueprint } from '@/lib/schemas/blueprint-normalizer';
import { settingsService } from '@/lib/data/settings';
import { sanitizeStoreId } from '@/lib/security/sanitize';
import { isLegacyArtisanStore } from '@/lib/branding/store-branding';
import { resolvePublishedStoreUrl } from '@/lib/branding/store-url';
import { persistSellerLocationEverywhere, resolveCompleteSellerLocation, safeSupabaseUpsert } from '@/lib/geo/persist-location';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const listRes = await blueprintStorage.list();
    return NextResponse.json({
      success: true,
      availableStores: listRes.data || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch onboarding context.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      slug,
      category = 'Handloom, Heritage Art & GI Crafts',
      currency = 'INR',
      timezone = 'Asia/Kolkata',
      locale = 'en-IN',
      logo = '',
      logoUrl: rawLogoUrl = '',
      favicon = '',
      faviconUrl: rawFaviconUrl = '',
      themeId = 'sovereign-obsidian-gold',
      primaryColor = '#10b981',
      upiId = 'merchant@upi',
      catalogMode = 'sample',
      gstMode = 'exempt',
      gstin = '',
      msmeUdyam = '',
      phone: rawPhone = '',
      mobile: rawMobile = '',
      email = '',
      tagline = '',
      storeId: requestedStoreId = '',
    } = body;
    const phone = String(rawPhone || rawMobile || '').trim();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json(
        { success: false, error: 'Store name is required.' },
        { status: 400 }
      );
    }

    const cleanGstin = typeof gstin === 'string' ? gstin.trim().toUpperCase() : '';
    if (cleanGstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanGstin)) {
      return NextResponse.json(
        { success: false, error: 'Invalid 15-character GSTIN format (e.g. 27AABCU9603R1ZM).' },
        { status: 400 }
      );
    }

    const cleanMsme = typeof msmeUdyam === 'string' ? msmeUdyam.trim().toUpperCase() : '';
    if (cleanMsme && !/^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/.test(cleanMsme)) {
      return NextResponse.json(
        { success: false, error: 'Invalid Udyam format (e.g. UDYAM-MH-01-0012345).' },
        { status: 400 }
      );
    }

    const cleanSlug = (slug || name)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'sovereign-store';

    const storeId =
      requestedStoreId && typeof requestedStoreId === 'string' && requestedStoreId.trim()
        ? sanitizeStoreId(requestedStoreId.trim())
        : sanitizeStoreId(cleanSlug);

    const effectiveLogoUrl = String(rawLogoUrl || logo || '').trim();
    const effectiveFaviconUrl = String(rawFaviconUrl || favicon || effectiveLogoUrl || '').trim();

    // Create tailored blueprint cloned from sample with new store details
    const rawBlueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
    rawBlueprint.store.id = storeId;
    rawBlueprint.store.name = name.trim();
    rawBlueprint.store.slug = cleanSlug;
    rawBlueprint.store.category = category;
    rawBlueprint.store.currency = currency;
    rawBlueprint.store.timezone = timezone;
    if (typeof tagline === 'string' && tagline.trim()) {
      rawBlueprint.store.description = tagline.trim();
    }
    if (effectiveLogoUrl) {
      rawBlueprint.store.logoUrl = effectiveLogoUrl;
    } else if (!isLegacyArtisanStore(cleanSlug)) {
      rawBlueprint.store.logoUrl = '';
    }
    if (effectiveFaviconUrl) {
      rawBlueprint.store.faviconUrl = effectiveFaviconUrl;
    } else if (!isLegacyArtisanStore(cleanSlug)) {
      rawBlueprint.store.faviconUrl = '';
    }
    if (Array.isArray(rawBlueprint.pages)) {
      rawBlueprint.pages.forEach((p: any) => {
        if (Array.isArray(p.sections)) {
          p.sections.forEach((s: any) => {
            if (s.type === 'header' && s.props) {
              s.props.logoText = name.trim();
              s.props.logoUrl = effectiveLogoUrl || (isLegacyArtisanStore(cleanSlug) ? s.props.logoUrl : '');
            }
            if (s.type === 'footer' && s.props) {
              s.props.brandName = name.trim();
              s.props.logoUrl = effectiveLogoUrl || (isLegacyArtisanStore(cleanSlug) ? s.props.logoUrl : '');
            }
          });
        }
      });
    }
    const newBlueprint = normalizeStoreBlueprint(rawBlueprint);

    // Map full theme preset (supports all 14 Builder themes: 5 Pro Studio Themes + 9 Studio Presets with full predesigned assets & pages)
    const { THEME_PRESETS_CATALOG, adaptNodeStylesForMode } = await import('@/lib/theme/presets');
    const { applyStudioThemeToBlueprint, findProStudioTheme } = await import('@/lib/theme/studio-themes');
    const { buildGalleryThemePreviewBlueprint, getGalleryThemeEntry } = await import('@/lib/theme/themes-gallery');
    const proThemeMatch = findProStudioTheme(themeId);
    const galleryThemeMatch = !proThemeMatch ? getGalleryThemeEntry(themeId) : undefined;
    let finalBlueprint = newBlueprint;
    if (proThemeMatch) {
      finalBlueprint = normalizeStoreBlueprint(applyStudioThemeToBlueprint(newBlueprint, proThemeMatch.id, 'full'));
      if (primaryColor && finalBlueprint.theme.colors) {
        finalBlueprint.theme.colors.primary = primaryColor;
      }
    } else if (galleryThemeMatch) {
      const builtGallery = buildGalleryThemePreviewBlueprint(galleryThemeMatch.id, newBlueprint.store.name);
      builtGallery.store = { ...builtGallery.store, ...newBlueprint.store };
      if (Array.isArray(builtGallery.pages)) {
        builtGallery.pages.forEach((p: any) => {
          (p?.sections || []).forEach((s: any) => {
            if (s.type === 'header' && s.props) {
              s.props.logoText = newBlueprint.store.name;
              if (newBlueprint.store.logoUrl) s.props.logoUrl = newBlueprint.store.logoUrl;
            }
            if (s.type === 'footer' && s.props) {
              s.props.brandName = newBlueprint.store.name;
              if (newBlueprint.store.logoUrl) s.props.logoUrl = newBlueprint.store.logoUrl;
            }
          });
        });
      }
      finalBlueprint = normalizeStoreBlueprint(builtGallery);
      if (primaryColor && finalBlueprint.theme.colors) {
        finalBlueprint.theme.colors.primary = primaryColor;
      }
    } else {
      const matchedPreset = THEME_PRESETS_CATALOG.find((p) => p.id === themeId);
      if (matchedPreset) {
        finalBlueprint.theme.preset = matchedPreset.id;
        finalBlueprint.theme.mode = matchedPreset.mode;
        finalBlueprint.theme.colors = {
          ...(finalBlueprint.theme.colors || {}),
          ...matchedPreset.colors,
        };
        finalBlueprint.theme.typography = {
          ...(finalBlueprint.theme.typography || {}),
          ...matchedPreset.typography,
        };
      } else if (themeId) {
        finalBlueprint.theme.preset = themeId;
      }
      if (primaryColor && finalBlueprint.theme.colors) {
        finalBlueprint.theme.colors.primary = primaryColor;
      }
      const resolvedMode: 'light' | 'dark' = finalBlueprint.theme.mode === 'dark' ? 'dark' : 'light';
      const adaptTree = (nodes: any[]) => {
        if (!Array.isArray(nodes)) return;
        nodes.forEach((s: any) => {
          if (!s) return;
          if (s.styles) {
            s.styles = adaptNodeStylesForMode(s.styles, s.type, resolvedMode, finalBlueprint.theme.colors);
          }
          if (Array.isArray(s.children)) adaptTree(s.children);
          if (Array.isArray(s.subsections)) adaptTree(s.subsections);
        });
      };
      if (Array.isArray(finalBlueprint.pages)) {
        finalBlueprint.pages.forEach((p: any) => adaptTree(p?.sections));
      }
    }

    // Note: Keep product_grid limit intact even in clean_blank mode so newly added seller products appear immediately in preview.

    // Seed 10 real sample products when seller selects the Sample Products Pack during onboarding (idempotent)
    if (catalogMode !== 'clean_blank') {
      try {
        const [{ getCatalogProducts, saveCatalogProduct }, fallbackMod] = await Promise.all([
          import('@/lib/data/catalog-service'),
          import('@/lib/data/fallback/products.json'),
        ]);
        const existingCat = getCatalogProducts({ storeId, limit: 1 });
        if (!existingCat?.products?.length) {
          const sampleList: any[] = Array.isArray((fallbackMod as any).default)
            ? (fallbackMod as any).default
            : Array.isArray(fallbackMod)
              ? (fallbackMod as any)
              : [];
          const tenSamples = sampleList.slice(0, 10);
          for (let i = 0; i < tenSamples.length; i++) {
            const sp = tenSamples[i];
            const rawImgs = Array.isArray(sp.images)
              ? sp.images
              : typeof sp.images === 'string'
                ? (() => { try { return JSON.parse(sp.images); } catch { return [sp.images]; } })()
                : [];
            const rupees =
              typeof sp.basePrice === 'number' && sp.basePrice > 0
                ? sp.basePrice
                : typeof sp.price === 'number' && sp.price >= 10000
                  ? Math.round(sp.price / 100)
                  : Number(sp.price) || 1499;
            const mrpRupees =
              typeof sp.baseMrp === 'number' && sp.baseMrp > rupees
                ? sp.baseMrp
                : typeof sp.comparePrice === 'number' && sp.comparePrice >= 10000
                  ? Math.round(sp.comparePrice / 100)
                  : Math.round(rupees * 1.35);
            await saveCatalogProduct(
              {
                id: `prod_sample_${storeId}_${i + 1}`,
                storeId,
                title: sp.title || sp.name || `Sample Product ${i + 1}`,
                description: sp.description || `${sp.title || sp.name || 'Sample product'} from ${name.trim()}.`,
                category: sp.category || category || 'Heritage Crafts & Decor',
                basePrice: rupees,
                baseMrp: mrpRupees,
                images: rawImgs,
                coverImageUrl: rawImgs[0] || undefined,
                stockQuantity: sp.stockQuantity ?? 25,
                sku: `SMP-${storeId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)}-${String(i + 1).padStart(2, '0')}`,
                tags: Array.isArray(sp.tags) ? sp.tags : ['Sample', 'Featured', 'frontpage'],
                status: 'ACTIVE',
                importedFrom: 'ONBOARDING_SAMPLE_PACK',
              },
              storeId
            ).catch(() => null);
          }
        }
      } catch (seedErr: any) {
        console.warn('[api/onboarding/store] sample 10 products seed warning:', seedErr?.message);
      }
    }

    // Persist via blueprintStorage
    const saveResult = await blueprintStorage.save({
      storeId,
      blueprint: finalBlueprint,
      dataSourceMode: catalogMode === 'clean_blank' ? 'live' : 'sample',
    });

    if (!saveResult.success) {
      return NextResponse.json(
        { success: false, error: saveResult.error || 'Failed to save store blueprint.' },
        { status: 500 }
      );
    }

    // Sync store name, logo, GST/MSME compliance, and Store table for this storeId
    try {
      const existingSettings = await settingsService.get(undefined, storeId);
      let existingSocial: Record<string, any> = {};
      try {
        existingSocial = typeof existingSettings?.socialLinks === 'string'
          ? JSON.parse(existingSettings.socialLinks)
          : (existingSettings?.socialLinks || {});
      } catch {}

      const mergedSocial = {
        ...existingSocial,
        _merchantProfile: {
          ...(existingSocial._merchantProfile || {}),
          ...(email ? { email: String(email).trim() } : {}),
          ...(phone ? { phone: String(phone).trim() } : {}),
          gstMode,
          ...(cleanGstin ? { gstin: cleanGstin } : {}),
          ...(cleanMsme ? { msmeUdyam: cleanMsme } : {}),
          upiId,
        },
        _onboarding: {
          status: 'COMPLETED',
          completedAt: new Date().toISOString(),
          category,
          themeId,
          catalogMode,
        },
      };

      if (existingSettings?.id) {
        await settingsService.update(existingSettings.id, {
          storeName: name.trim(),
          ...(effectiveLogoUrl ? { logoUrl: effectiveLogoUrl } : {}),
          ...(effectiveFaviconUrl ? { faviconUrl: effectiveFaviconUrl } : {}),
          ...(email ? { email: String(email).trim() } : {}),
          ...(phone ? { phone: String(phone).trim() } : {}),
          currency,
          socialLinks: JSON.stringify(mergedSocial),
        });
      } else {
        await settingsService.create({
          storeId,
          storeName: name.trim(),
          logoUrl: effectiveLogoUrl || '',
          faviconUrl: effectiveFaviconUrl || '',
          email: email ? String(email).trim() : '',
          phone: phone ? String(phone).trim() : '',
          currency,
          locale,
          address: '',
          paymentMethods: '[]',
          policies: '{}',
          socialLinks: JSON.stringify(mergedSocial),
          version: 1,
        });
      }

      const { prisma } = await import('@/lib/prisma');
      const existingStore = await prisma.store.findFirst({ where: { id: storeId } });
      if (existingStore) {
        await prisma.store.update({
          where: { id: storeId },
          data: {
            name: name.trim(),
            slug: cleanSlug,
            category,
            ...(email ? { ownerEmail: String(email).trim() } : {}),
          },
        });
      } else {
        await prisma.store.create({
          data: {
            id: storeId,
            name: name.trim(),
            slug: cleanSlug,
            category,
            ownerId: 'onboarding_owner',
            ownerEmail: email ? String(email).trim() : 'merchant@sellerhub.in',
          },
        });
      }

      const { supabaseAdmin, isSupabaseConfigured } = await import('@/lib/storage/supabase-storage');
      if (supabaseAdmin && isSupabaseConfigured() && !process.env.VITEST) {
        const nowIso = new Date().toISOString();
        const ownerEmailClean = email ? String(email).trim().toLowerCase() : 'merchant@sellerhub.in';
        const settingsJson = {
          storeName: name.trim(),
          logoUrl: effectiveLogoUrl || '',
          faviconUrl: effectiveFaviconUrl || '',
          currency,
          locale,
          email: ownerEmailClean,
          phone: phone ? String(phone).trim() : '',
          socialLinks: mergedSocial,
          blueprint: finalBlueprint,
          updatedAt: nowIso,
        };
        const preResolvedLoc = await resolveCompleteSellerLocation(body).catch(() => null);
        const locFormattedAddress = preResolvedLoc
          ? preResolvedLoc.address ||
            [preResolvedLoc.street, preResolvedLoc.city, preResolvedLoc.state, preResolvedLoc.pincode, preResolvedLoc.country]
              .filter(Boolean)
              .join(', ')
          : '';
        const locFields = preResolvedLoc
          ? {
              address: locFormattedAddress || null,
              city: preResolvedLoc.city || null,
              state: preResolvedLoc.state || null,
              pincode: preResolvedLoc.pincode || null,
              country: preResolvedLoc.country || 'India',
              latitude: preResolvedLoc.latitude,
              longitude: preResolvedLoc.longitude,
            }
          : {};
        try {
          await safeSupabaseUpsert(
            'stores',
            {
              id: storeId,
              name: name.trim(),
              slug: cleanSlug,
              category,
              owner_email: ownerEmailClean,
              phone: phone ? String(phone).trim() : null,
              gst_number: cleanGstin || null,
              theme_config: finalBlueprint.theme,
              preferences: {
                logoUrl: effectiveLogoUrl || '',
                faviconUrl: effectiveFaviconUrl || '',
                upi_id: upiId || '',
                gstMode,
                gstin: cleanGstin,
                msmeUdyam: cleanMsme,
                onboarding_status: 'COMPLETED',
                ...(preResolvedLoc ? { location: { ...locFields, updatedAt: nowIso } } : {}),
              },
              settings: { ...settingsJson, ...locFields },
              ...locFields,
              updated_at: nowIso,
            },
            'id'
          );

          if (ownerEmailClean && ownerEmailClean !== 'merchant@sellerhub.in') {
            await safeSupabaseUpsert(
              'sellers',
              {
                store_id: storeId,
                email: ownerEmailClean,
                phone: phone ? String(phone).trim() : '',
                full_name: name.trim(),
                store_name: name.trim(),
                role: 'SELLER',
                onboarding_status: 'COMPLETED',
                onboarding_step: 4,
                theme_id: finalBlueprint.theme.preset || 'heritage-gold',
                upi_id: upiId || '',
                gstin: cleanGstin || null,
                ...locFields,
                updated_at: nowIso,
              },
              'email'
            );
          }

          await Promise.allSettled([
            safeSupabaseUpsert(
              'store_settings',
              {
                store_id: storeId,
                settings: { ...settingsJson, ...locFields },
                ...(preResolvedLoc ? { ...locFields, address: locFormattedAddress || '' } : {}),
                updated_at: nowIso,
              },
              'store_id'
            ),
            supabaseAdmin.from('store_themes').upsert(
              {
                id: `theme_${storeId}_${finalBlueprint.theme.preset || 'heritage-gold'}`,
                store_id: storeId,
                active_theme_id: finalBlueprint.theme.preset || 'heritage-gold',
                name: `${name.trim()} Theme`,
                primary_color: primaryColor || '#10b981',
                logo_url: effectiveLogoUrl || null,
                is_published: false,
                updated_at: nowIso,
              },
              { onConflict: 'id' }
            ),
          ]);
        } catch (sbErr: any) {
          console.warn('[api/onboarding/store] Supabase sync warning:', sbErr?.message || sbErr);
        }
      }
    } catch { }

    let savedLocation: any = null;
    try {
      const resolvedLoc = await resolveCompleteSellerLocation(body);
      if (resolvedLoc) {
        savedLocation = await persistSellerLocationEverywhere(storeId, resolvedLoc, {
          email: email ? String(email).trim().toLowerCase() : undefined,
          storeName: name.trim(),
        });
      }
    } catch (locErr: any) {
      console.warn('[api/onboarding/store] Location sync warning:', locErr?.message);
    }

    const storeContext = {
      id: storeId,
      name: name.trim(),
      slug: cleanSlug,
      category,
      currency,
      ...(savedLocation
        ? {
            city: savedLocation.city,
            state: savedLocation.state,
            pincode: savedLocation.pincode,
            country: savedLocation.country,
            latitude: savedLocation.latitude,
            longitude: savedLocation.longitude,
            address: {
              street: savedLocation.street || savedLocation.address || '',
              city: savedLocation.city || '',
              state: savedLocation.state || '',
              pincode: savedLocation.pincode || '',
              country: savedLocation.country || 'India',
              lat: savedLocation.latitude,
              lng: savedLocation.longitude,
              coordinates: { lat: savedLocation.latitude, lng: savedLocation.longitude },
            },
          }
        : {}),
      logoUrl: effectiveLogoUrl || '',
      faviconUrl: effectiveFaviconUrl || '',
      themeId,
      primaryColor: finalBlueprint.theme?.colors?.primary || primaryColor,
      upiId,
      tagline: typeof tagline === 'string' && tagline.trim() ? tagline.trim() : undefined,
      gstMode,
      gstin: cleanGstin,
      msmeUdyam: cleanMsme,
      owner_email: email || 'merchant@sellerhub.in',
      isPublished: false,
      localStoreUrl: `/preview/index.html?store=${encodeURIComponent(cleanSlug)}`,
      publishedUrl: resolvePublishedStoreUrl(cleanSlug, { request }),
      onboardingCompleted: true,
      createdAt: new Date().toISOString(),
    };

    try {
      const [{ invalidateRegisteredStoresCache }, { invalidateStoreRankingsCache }, { invalidateSupabaseKycCache }] = await Promise.all([
        import('@/lib/data/registered-stores'),
        import('@/lib/data/store-ranking-service'),
        import('@/lib/storage/supabase-settings-sync'),
      ]);
      invalidateRegisteredStoresCache();
      invalidateStoreRankingsCache();
      invalidateSupabaseKycCache();
    } catch { }

    return NextResponse.json({
      success: true,
      message: 'Store created successfully!',
      store: storeContext,
      redirect: '/seller/dashboard',
    });
  } catch (error: any) {
    console.error('[api/onboarding/store] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

