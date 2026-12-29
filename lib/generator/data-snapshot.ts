import fs from 'fs';
import path from 'path';
import { StoreBlueprint } from '../schemas/blueprint';
import fallbackProductsData from '../data/fallback/products.json';
import fallbackSettingsData from '../data/fallback/settings.json';
import fallbackLogisticsData from '../data/fallback/logistics.json';
import { prisma } from '../prisma';
import { stripSensitiveSecrets } from '../security/sanitize';
import { productsService } from '../data/products';
import { normalizeProductSpecificationProfile } from '../data/product-specs';
import { isTenantMatch, getTenantStoreAliases, normalizeTenantStoreId } from '../security/tenant';
import { isGenericFaviconPlaceholder, isSampleArtisanLogoPlaceholder } from '../branding/store-branding';

export interface GeneratedDataSnapshot {
  store: Record<string, any>;
  products: Record<string, any>[];
  collections: Record<string, any>[];
  settings: Record<string, any>;
  logistics: Record<string, any>[];
}

/**
 * Creates static data snapshot for the published storefront.
 */
export function isValidPublishedImageUrl(url: any): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('assets/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('uploads/')
  );
}

export function getCategoryFallbackImage(category?: string, name?: string): string {
  const text = `${category || ''} ${name || ''}`.toLowerCase();
  if (text.includes('saree') || text.includes('silk') || text.includes('banarasi')) {
    return 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800';
  }
  if (text.includes('shawl') || text.includes('pashmina') || text.includes('handloom') || text.includes('textile')) {
    return 'https://images.unsplash.com/photo-1607344645866-009c320b5ab8?q=80&w=800';
  }
  if (text.includes('painting') || text.includes('art') || text.includes('madhubani')) {
    return 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?q=80&w=800';
  }
  if (text.includes('pottery') || text.includes('ceramic') || text.includes('terracotta')) {
    return 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=800';
  }
  if (text.includes('urli') || text.includes('diya') || text.includes('brass')) {
    return 'https://images.unsplash.com/photo-1615529182904-14819c35db37?q=80&w=800';
  }
  return 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1000';
}

export function normalizeProductImages(
  rawImages: any,
  rawCover?: string,
  sourceDomain?: string,
  category?: string,
  name?: string
): { images: string[]; coverImageUrl: string } {
  const candidates: string[] = [];
  const pushCandidate = (u: any) => {
    if (typeof u !== 'string') return;
    let trimmed = u.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('//')) {
      trimmed = 'https:' + trimmed;
    } else if (trimmed.startsWith('uploads/')) {
      trimmed = '/' + trimmed;
    } else if (trimmed.startsWith('/') && sourceDomain && !trimmed.startsWith('/uploads/')) {
      const cleanDomain = sourceDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
      if (cleanDomain) trimmed = `https://${cleanDomain}${trimmed}`;
    }
    if (isValidPublishedImageUrl(trimmed) && !candidates.includes(trimmed)) {
      candidates.push(trimmed);
    }
  };

  if (rawCover) pushCandidate(rawCover);
  if (Array.isArray(rawImages)) {
    rawImages.forEach(pushCandidate);
  } else if (typeof rawImages === 'string') {
    try {
      const parsed = JSON.parse(rawImages);
      if (Array.isArray(parsed)) parsed.forEach(pushCandidate);
      else pushCandidate(rawImages);
    } catch {
      pushCandidate(rawImages);
    }
  }

  if (candidates.length === 0) {
    candidates.push(getCategoryFallbackImage(category, name));
  }

  return {
    images: candidates,
    coverImageUrl: candidates[0],
  };
}

export async function createDataSnapshot(
  blueprint: StoreBlueprint,
  customContext?: Partial<GeneratedDataSnapshot>
): Promise<GeneratedDataSnapshot> {
  const storeId = normalizeTenantStoreId(
    blueprint.store.slug || blueprint.store.id || 'artisancrafts',
    'artisancrafts'
  );

  const allSnapSections = (blueprint.pages || []).flatMap((p: any) => p?.sections || []);
  const masterHeaderLogo = allSnapSections
    .find((s: any) => s?.type === 'header' && s?.props?.logoUrl && !isSampleArtisanLogoPlaceholder(s.props.logoUrl, storeId))
    ?.props?.logoUrl;
  const masterFooterLogo = allSnapSections
    .find((s: any) => s?.type === 'footer' && s?.props?.logoUrl && !isSampleArtisanLogoPlaceholder(s.props.logoUrl, storeId))
    ?.props?.logoUrl;

  let resolvedLogoUrl = String(
    masterHeaderLogo ||
    masterFooterLogo ||
    (!isSampleArtisanLogoPlaceholder(blueprint.store.logoUrl, storeId) ? blueprint.store.logoUrl : '') ||
    ''
  ).trim();

  if (!resolvedLogoUrl) {
    try {
      const logosDir = path.resolve(process.cwd(), 'public', 'uploads', storeId, 'logos');
      if (fs.existsSync(logosDir)) {
        const files = fs.readdirSync(logosDir).filter((f) => /\.(png|jpe?g|webp|svg|gif|avif|ico)$/i.test(f));
        if (files.length > 0) {
          resolvedLogoUrl = `/uploads/${storeId}/logos/${files[0]}`;
        }
      }
    } catch {}
  }

  const resolvedFaviconUrl = !isGenericFaviconPlaceholder(blueprint.store.faviconUrl)
    ? String(blueprint.store.faviconUrl || '').trim()
    : resolvedLogoUrl || '';

  // 1. Store Metadata
  const storeData = customContext?.store || {
    id: storeId,
    name: blueprint.store.name,
    slug: blueprint.store.slug || storeId,
    description: blueprint.store.description || '',
    category: blueprint.store.category || 'Handicrafts',
    currency: blueprint.store.currency || 'INR',
    logoUrl: resolvedLogoUrl || null,
    faviconUrl: resolvedFaviconUrl || null,
    themePreset: blueprint.theme.preset,
    generatedAt: new Date().toISOString(),
    version: blueprint.version || 1,
    ...(blueprint.store.address ? { address: blueprint.store.address } : {}),
    ...(blueprint.store.city ? { city: blueprint.store.city } : {}),
    ...(blueprint.store.state ? { state: blueprint.store.state } : {}),
    ...(blueprint.store.pincode ? { pincode: blueprint.store.pincode } : {}),
    ...(blueprint.store.country ? { country: blueprint.store.country } : {}),
    ...(blueprint.store.latitude !== null ? { latitude: blueprint.store.latitude } : {}),
    ...(blueprint.store.longitude !== null ? { longitude: blueprint.store.longitude } : {}),
  };

  // 2. Products Data
  const mapFallbackItem = (p: any) => {
    const catLower = (p.category || '').toLowerCase();
    const nameLower = (p.name || '').toLowerCase();
    const priceInRupees =
      typeof p.basePrice === 'number' && p.basePrice > 0
        ? p.basePrice
        : typeof p.priceInRupees === 'number' && p.priceInRupees > 0
          ? p.priceInRupees
          : typeof p.price === 'number' && p.price >= 100000 && p.price % 100 === 0
            ? p.price / 100
            : Number(p.price) || 1499;
    const priceInPaise = Math.round(priceInRupees * 100);

    const comparePriceInRupees =
      typeof p.baseMrp === 'number' && p.baseMrp > 0
        ? p.baseMrp
        : typeof p.comparePriceInRupees === 'number' && p.comparePriceInRupees > 0
          ? p.comparePriceInRupees
          : typeof p.comparePrice === 'number' && p.comparePrice >= 100000 && p.comparePrice % 100 === 0
            ? p.comparePrice / 100
            : p.comparePrice;

    const effectiveMrpRupees =
      comparePriceInRupees && comparePriceInRupees > priceInRupees
        ? comparePriceInRupees
        : Math.round((priceInRupees * 1.35) / 50) * 50;
    const comparePriceInPaise = Math.round(effectiveMrpRupees * 100);

    const profile = normalizeProductSpecificationProfile(p);
    const materialIcon = catLower.includes('brass') ? '🪙' : catLower.includes('silk') ? '🧵' : catLower.includes('pottery') ? '🏺' : '✨';

    return {
      ...p,
      price: priceInPaise,
      basePrice: priceInRupees,
      comparePrice: comparePriceInPaise,
      baseMrp: effectiveMrpRupees,
      effectiveMrpRupees: effectiveMrpRupees,
      images: typeof p.images === 'string' ? JSON.parse(p.images) : p.images,
      stockStatus: p.inventory?.stockStatus || 'in_stock',
      stockQuantity: p.inventory?.stockQuantity ?? 10,
      sku: profile.sku,
      brand: profile.brand,
      material: profile.material,
      dimensions: profile.dimensions,
      weight: profile.weight,
      origin: profile.origin,
      craftTechnique: profile.craftTechnique,
      dispatchTime: profile.dispatchTime,
      deliveryTime: profile.deliveryTime,
      warranty: profile.warranty,
      warrantyDetails: profile.warrantyDetails,
      warrantyClaimUrl: profile.warrantyClaimUrl,
      returnPolicy: profile.returnPolicy,
      supportPhone: profile.supportPhone,
      supportEmail: profile.supportEmail,
      supportWhatsapp: profile.supportWhatsapp,
      supportHours: profile.supportHours,
      supportInfo: profile.supportInfo,
      isCodAvailable: profile.isCodAvailable,
      storeAssuredTag: profile.storeAssuredTag,
      materialIcon,
      giTagStatus: profile.giTagStatus,
      artisanGuild: profile.artisanGuild,
      careInstructions: profile.careInstructions,
      certifiedPurity: profile.certifiedPurity,
      hsnCode: profile.hsnCode,
      gstRate: profile.gstRate,
      manualUrl: profile.manualUrl,
      complianceInfo: profile.complianceInfo,
      specifications: profile.specifications,
      compactSpecifications: profile.compactSpecifications,
      manufacturingInfo: profile.manufacturingInfo,
      warrantyInfo: profile.warrantyInfo,
      tabAvailability: profile.tabAvailability,
    };
  };

  let productsData: any[] = customContext?.products || [];
  if (productsData.length === 0) {
    try {
      const allListed = await productsService.list({ storeId });
      if (allListed.length > 0) {
        const mappedDbProducts = allListed.map((p) => {
          const parseImgList = (val: any): string[] => {
            if (Array.isArray(val)) return val;
            if (typeof val === 'string') {
              try {
                const parsed = JSON.parse(val);
                if (Array.isArray(parsed)) return parsed;
              } catch {}
              return [val];
            }
            return [];
          };
          const normalizedMedia = normalizeProductImages(
            [
              ...parseImgList(p.images),
              ...(Array.isArray(p.imageDetails) ? p.imageDetails.map((d: any) => d.url) : []),
            ],
            p.coverImageUrl || (Array.isArray(p.imageDetails) ? p.imageDetails.find((d: any) => d.isCover)?.url : ''),
            p.sourceDomain,
            p.category,
            p.title || p.name
          );
          const imgs = normalizedMedia.images;
          const designatedCover = normalizedMedia.coverImageUrl;

          let tagsList: string[] = [];
          if (Array.isArray(p.tags)) {
            tagsList = p.tags;
          } else if (typeof p.tags === 'string') {
            try {
              const parsedTags = JSON.parse(p.tags);
              tagsList = Array.isArray(parsedTags) ? parsedTags : [p.tags];
            } catch {
              tagsList = p.tags ? [p.tags] : [];
            }
          }

          const catLower = (p.category || '').toLowerCase();
          const nameLower = (p.title || p.name || '').toLowerCase();
          const name = p.title || p.name || 'Artisan Craft';

          const priceInRupees =
            typeof p.basePrice === 'number' && p.basePrice > 0
              ? p.basePrice
              : typeof (p as any).priceInRupees === 'number' && (p as any).priceInRupees > 0
                ? (p as any).priceInRupees
                : typeof p.price === 'number' && p.price >= 100000 && p.price % 100 === 0
                  ? p.price / 100
                  : Number(p.price) || 0;

          const comparePriceInRupees =
            typeof p.baseMrp === 'number' && p.baseMrp > 0
              ? p.baseMrp
              : typeof (p as any).comparePriceInRupees === 'number' && (p as any).comparePriceInRupees > 0
                ? (p as any).comparePriceInRupees
                : typeof p.comparePrice === 'number' && p.comparePrice >= 100000 && p.comparePrice % 100 === 0
                  ? p.comparePrice / 100
                  : p.comparePrice;

          const effectiveMrpInRupees =
            comparePriceInRupees && comparePriceInRupees > priceInRupees
              ? comparePriceInRupees
              : Math.round((priceInRupees * 1.35) / 50) * 50;

          const priceInPaise = Math.round(priceInRupees * 100);
          const comparePriceInPaise = Math.round(effectiveMrpInRupees * 100);

          const profile = normalizeProductSpecificationProfile(p);
          const materialIcon =
            p.materialIcon ||
            (catLower.includes('brass') ? '🪙' : catLower.includes('silk') ? '🧵' : catLower.includes('pottery') ? '🏺' : '✨');

          return {
            id: p.id,
            name,
            title: name,
            slug: p.slug || p.id,
            subtitle: profile.subtitle,
            description: p.description || name,
            price: priceInPaise,
            basePrice: priceInRupees,
            comparePrice: comparePriceInPaise,
            baseMrp: effectiveMrpInRupees,
            effectiveMrpRupees: effectiveMrpInRupees,
            currency: p.currency || 'INR',
            category: p.category || 'General',
            tags: tagsList,
            featured: Boolean(p.featured),
            images: imgs,
            coverImageUrl: designatedCover || imgs[0] || '',
            imageDetails: p.imageDetails || [],
            videoUrl: profile.videoUrl,
            videoAspectRatio: profile.videoAspectRatio,
            stockStatus: p.stockStatus || p.inventory?.stockStatus || 'in_stock',
            stockQuantity: p.stockQuantity ?? p.inventory?.stockQuantity ?? 10,
            sku: profile.sku,
            brand: profile.brand,
            manufacturer: profile.manufacturer,
            packer: profile.packer,
            importer: profile.importer,
            material: profile.material,
            dimensions: profile.dimensions,
            weight: profile.weight,
            origin: profile.origin,
            craftTechnique: profile.craftTechnique,
            dispatchTime: profile.dispatchTime,
            deliveryTime: profile.deliveryTime,
            warranty: profile.warranty,
            warrantyDetails: profile.warrantyDetails,
            warrantyClaimUrl: profile.warrantyClaimUrl,
            returnPolicy: profile.returnPolicy,
            supportPhone: profile.supportPhone,
            supportEmail: profile.supportEmail,
            supportWhatsapp: profile.supportWhatsapp,
            supportHours: profile.supportHours,
            supportInfo: profile.supportInfo,
            hsnCode: profile.hsnCode,
            gstRate: profile.gstRate,
            manualUrl: profile.manualUrl,
            complianceInfo: profile.complianceInfo,
            isCodAvailable: profile.isCodAvailable,
            isGiTagged: Boolean((p as any).isGiTagged),
            storeAssuredTag: profile.storeAssuredTag,
            materialIcon,
            giTagStatus: profile.giTagStatus,
            artisanGuild: profile.artisanGuild,
            careInstructions: profile.careInstructions,
            certifiedPurity: profile.certifiedPurity,
            importedFrom: p.importedFrom,
            sourceUrl: p.sourceUrl,
            sourceDomain: p.sourceDomain,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
            specifications: profile.specifications,
            compactSpecifications: profile.compactSpecifications,
            manufacturingInfo: profile.manufacturingInfo,
            warrantyInfo: profile.warrantyInfo,
            tabAvailability: profile.tabAvailability,
          };
        });

        // Deduplicate products by id & name so duplicate seed rows don't flood the catalog
        const seenNames = new Set<string>();
        const seenIds = new Set<string>();
        const uniqueProducts: any[] = [];
        for (const prod of mappedDbProducts) {
          const lowerName = prod.name.trim().toLowerCase();
          const lowerId = prod.id.trim().toLowerCase();
          if (!seenNames.has(lowerName) && !seenIds.has(lowerId)) {
            seenNames.add(lowerName);
            seenIds.add(lowerId);
            uniqueProducts.push(prod);
          }
        }

        if (isTenantMatch('artisancrafts', storeId)) {
          const preparedFallbacks = (fallbackProductsData as any[]).map(mapFallbackItem);

          for (const fb of preparedFallbacks) {
            const lowerFb = fb.name.trim().toLowerCase();
            const lowerId = fb.id.trim().toLowerCase();
            if (!seenNames.has(lowerFb) && !seenIds.has(lowerId)) {
              seenNames.add(lowerFb);
              seenIds.add(lowerId);
              uniqueProducts.push(fb);
            }
          }
        }

        // Ensure artisan demo store products have multi-angle craft gallery photos; never inject into other seller stores
        const COMPLEMENTARY_CRAFT_GALLERY = [
          'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1000',
          'https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?q=80&w=1000',
          'https://images.unsplash.com/photo-1584727638096-042c45049ebe?q=80&w=1000',
          'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=1000',
        ];

        if (isTenantMatch('artisancrafts', storeId)) {
          uniqueProducts.forEach((p) => {
            if (!p.images || p.images.length === 0) {
              p.images = [...COMPLEMENTARY_CRAFT_GALLERY];
            } else if (p.images.length === 1 && !p.importedFrom) {
              const extra = COMPLEMENTARY_CRAFT_GALLERY.filter((img) => img !== p.images[0]);
              p.images = [p.images[0], ...extra.slice(0, 3)];
            }
          });
        }

        // Sort newest added and imported products first so published stores showcase latest items at top
        uniqueProducts.sort((a, b) => {
          const aRecent = a.importedFrom === 'URL_IMPORT' || a.importedFrom === 'SELLER_MANUAL' || a.importedFrom === 'INVENTORY_ADMIN' || String(a.id || '').startsWith('prod_imp_');
          const bRecent = b.importedFrom === 'URL_IMPORT' || b.importedFrom === 'SELLER_MANUAL' || b.importedFrom === 'INVENTORY_ADMIN' || String(b.id || '').startsWith('prod_imp_');
          const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
          const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
          if (aTime !== bTime) return bTime - aTime;
          if (aRecent && !bRecent) return -1;
          if (!aRecent && bRecent) return 1;
          return 0;
        });

        productsData = uniqueProducts;
      } else {
        // Strictly scope sample catalog fallback to the legacy artisan seed store only
        productsData = isTenantMatch('artisancrafts', storeId)
          ? (fallbackProductsData as any[]).map(mapFallbackItem)
          : [];
      }
    } catch {
      // Fallback strictly for legacy artisan seed store only
      productsData = isTenantMatch('artisancrafts', storeId)
        ? (fallbackProductsData as any[]).map(mapFallbackItem)
        : [];
    }
  }

  // 3. Settings Data
  let settingsData: Record<string, any> = customContext?.settings || {};
  if (Object.keys(settingsData).length === 0) {
    const storeAliases = getTenantStoreAliases(storeId);
    try {
      const dbSettings = await prisma.storeSettings.findFirst({
        where: { storeId: { in: storeAliases } },
      });
      if (dbSettings) {
        settingsData = {
          ...dbSettings,
          socialLinks: typeof dbSettings.socialLinks === 'string' ? JSON.parse(dbSettings.socialLinks) : dbSettings.socialLinks,
          paymentMethods: typeof dbSettings.paymentMethods === 'string' ? JSON.parse(dbSettings.paymentMethods) : dbSettings.paymentMethods,
          policies: typeof dbSettings.policies === 'string' ? JSON.parse(dbSettings.policies) : dbSettings.policies,
        };
      } else if (isTenantMatch('artisancrafts', storeId)) {
        settingsData = fallbackSettingsData as Record<string, any>;
      } else {
        settingsData = {
          id: `settings_${storeId}`,
          storeId,
          storeName: blueprint.store.name || storeId,
          logoUrl: '',
          faviconUrl: '',
          currency: blueprint.store.currency || 'INR',
          locale: 'en-IN',
          email: '',
          phone: '',
          address: '',
          socialLinks: {},
          paymentMethods: ['upi', 'cards', 'netbanking', 'cod'],
          policies: {},
        };
      }
    } catch {
      settingsData = isTenantMatch('artisancrafts', storeId)
        ? (fallbackSettingsData as Record<string, any>)
        : {
            id: `settings_${storeId}`,
            storeId,
            storeName: blueprint.store.name || storeId,
            logoUrl: '',
            faviconUrl: '',
            currency: blueprint.store.currency || 'INR',
            locale: 'en-IN',
            email: '',
            phone: '',
            address: '',
            socialLinks: {},
            paymentMethods: ['upi', 'cards', 'netbanking', 'cod'],
            policies: {},
          };
    }
  }

  const effectiveSettingsLogo = resolvedLogoUrl || (!isSampleArtisanLogoPlaceholder(settingsData.logoUrl, storeId) ? settingsData.logoUrl : '') || '';
  const effectiveSettingsFavicon = resolvedFaviconUrl || (!isGenericFaviconPlaceholder(settingsData.faviconUrl) ? settingsData.faviconUrl : '') || effectiveSettingsLogo || '';

  // Ensure blueprint store name, logoUrl, faviconUrl, and social links are propagated to settings snapshot
  settingsData = {
    ...settingsData,
    storeId,
    storeName: blueprint.store.name || settingsData.storeName || 'SellerHub Store',
    logoUrl: effectiveSettingsLogo,
    faviconUrl: effectiveSettingsFavicon,
    ...(blueprint.store.address ? { address: blueprint.store.address } : {}),
    ...(blueprint.store.city ? { city: blueprint.store.city } : {}),
    ...(blueprint.store.state ? { state: blueprint.store.state } : {}),
    ...(blueprint.store.pincode ? { pincode: blueprint.store.pincode } : {}),
    ...(blueprint.store.country ? { country: blueprint.store.country } : {}),
    ...(blueprint.store.latitude !== null ? { latitude: blueprint.store.latitude } : {}),
    ...(blueprint.store.longitude !== null ? { longitude: blueprint.store.longitude } : {}),
    socialLinks: {
      ...(settingsData.socialLinks || {}),
      ...(blueprint.store.socialLinks || {}),
    },
  };

  // 4. Logistics Data
  let logisticsData: any[] = customContext?.logistics || [];
  if (logisticsData.length === 0) {
    const storeAliases = getTenantStoreAliases(storeId);
    try {
      const dbLogistics = await prisma.logisticsMethod.findMany({
        where: { active: true, storeId: { in: storeAliases } },
      });
      if (dbLogistics.length > 0) {
        logisticsData = dbLogistics;
      } else {
        logisticsData = isTenantMatch('artisancrafts', storeId) ? (fallbackLogisticsData as any[]) : [];
      }
    } catch {
      logisticsData = isTenantMatch('artisancrafts', storeId) ? (fallbackLogisticsData as any[]) : [];
    }
  }

  let collectionsData: any[] = customContext?.collections || [];
  if (collectionsData.length === 0) {
    try {
      const { CollectionService } = await import('../../src/services/collectionService');
      collectionsData = CollectionService.buildPublishedCollectionsSnapshot(blueprint.store.slug || blueprint.store.id);
    } catch {
      collectionsData = [];
    }
  }

  // Normalize collection image URLs and auto-derive category collections from store products when empty
  const normalizeCollectionImg = (raw: any): string => {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('uploads/')) return `/${trimmed}`;
    return isValidPublishedImageUrl(trimmed) ? trimmed : '';
  };

  if (Array.isArray(collectionsData) && collectionsData.length > 0) {
    collectionsData = collectionsData.map((col: any) => {
      const resolvedImg = normalizeCollectionImg(col.imageUrl || col.image?.url);
      return {
        ...col,
        imageUrl: resolvedImg || (col.imageUrl || col.image?.url || ''),
        image: resolvedImg ? { ...(col.image || {}), url: resolvedImg } : col.image || null,
      };
    });
  } else if (productsData.length > 0) {
    const byCat = new Map<string, { title: string; count: number; imageUrl: string; productIds: string[] }>();
    for (const p of productsData) {
      const cat = String(p.category || 'Featured').trim() || 'Featured';
      const key = cat.toLowerCase();
      const pImg = normalizeCollectionImg(p.coverImageUrl || (Array.isArray(p.images) ? p.images[0] : ''));
      const existing = byCat.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.imageUrl && pImg) existing.imageUrl = pImg;
        if (p.id) existing.productIds.push(String(p.id));
      } else {
        byCat.set(key, {
          title: cat,
          count: 1,
          imageUrl: pImg || getCategoryFallbackImage(cat, p.title || p.name),
          productIds: p.id ? [String(p.id)] : [],
        });
      }
    }
    collectionsData = Array.from(byCat.values()).map((entry) => {
      const handle = entry.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'featured';
      return {
        id: `cat_${handle}`,
        storeId,
        title: entry.title,
        handle,
        descriptionHtml: `<p>Explore ${entry.count} curated ${entry.title} ${entry.count === 1 ? 'piece' : 'pieces'} from ${blueprint.store.name}.</p>`,
        image: entry.imageUrl ? { url: entry.imageUrl, altText: entry.title } : null,
        imageUrl: entry.imageUrl,
        sortOrder: 'BEST_SELLING',
        collectionType: 'SMART',
        productsCount: entry.count,
        productIds: entry.productIds,
        featured: true,
        isPublished: true,
        linkUrl: `shop.html?category=${encodeURIComponent(entry.title)}`,
      };
    });
  }

  return {
    store: storeData,
    products: productsData,
    collections: collectionsData,
    settings: settingsData,
    logistics: logisticsData,
  };
}

/**
 * Writes data JSON snapshot files to the published store output directory.
 */
export async function writeDataSnapshot(
  outputDir: string,
  snapshot: GeneratedDataSnapshot
): Promise<void> {
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const cleanStore = stripSensitiveSecrets(snapshot.store);
  const cleanProducts = stripSensitiveSecrets(snapshot.products);
  const cleanCollections = stripSensitiveSecrets(snapshot.collections || []);
  const cleanSettings = stripSensitiveSecrets(snapshot.settings);
  const cleanLogistics = stripSensitiveSecrets(snapshot.logistics);

  fs.writeFileSync(
    path.join(dataDir, 'store.json'),
    JSON.stringify(cleanStore, null, 2),
    'utf-8'
  );

  fs.writeFileSync(
    path.join(dataDir, 'products.json'),
    JSON.stringify(cleanProducts, null, 2),
    'utf-8'
  );

  fs.writeFileSync(
    path.join(dataDir, 'collections.json'),
    JSON.stringify(cleanCollections, null, 2),
    'utf-8'
  );

  fs.writeFileSync(
    path.join(dataDir, 'settings.json'),
    JSON.stringify(cleanSettings, null, 2),
    'utf-8'
  );

  fs.writeFileSync(
    path.join(dataDir, 'logistics.json'),
    JSON.stringify(cleanLogistics, null, 2),
    'utf-8'
  );
}

