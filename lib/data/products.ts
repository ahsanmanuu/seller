import { prisma } from '../prisma';
import fallbackProductsData from './fallback/products.json';
import { ProductData } from './types';
import { readDbJsonProducts, writeDbJsonProducts, removeProductFromPublishedStores, CatalogProduct } from './catalog-service';
import { normalizeProductSpecificationProfile } from './product-specs';
import { supabaseAdmin, isSupabaseConfigured, uploadStoreMedia } from '../storage/supabase-storage';
import { getTenantStoreAliases, isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { emitRealtimeEvent } from '../realtime/event-bus';

async function normalizeAndUploadProductImages(rawImages: any, storeId = 'artisancrafts'): Promise<string[]> {
  let list: string[] = [];
  if (Array.isArray(rawImages)) list = rawImages;
  else if (typeof rawImages === 'string') {
    try {
      const p = JSON.parse(rawImages);
      list = Array.isArray(p) ? p : [rawImages];
    } catch {
      list = rawImages ? [rawImages] : [];
    }
  }
  const out: string[] = [];
  for (let i = 0; i < list.length; i++) {
    const val = String(list[i] || '').trim();
    if (!val) continue;
    const match = val.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (match) {
      try {
        const mimeType = match[1];
        const ext = mimeType.includes('png') ? '.png' : mimeType.includes('webp') ? '.webp' : '.jpg';
        const up = await uploadStoreMedia({
          storeId,
          assetType: 'products',
          fileName: `inventory_${Date.now()}_${i}${ext}`,
          fileBuffer: Buffer.from(match[2], 'base64'),
          mimeType,
        });
        if (up.success && (up.publicUrl || up.url)) {
          out.push(up.publicUrl || up.url!);
          continue;
        }
      } catch { }
    }
    out.push(val);
  }
  return out;
}

export type { ProductData };

export interface ProductFilters {
  storeId?: string;
  category?: string;
  featured?: boolean;
  active?: boolean;
  importedOnly?: boolean;
  inStockOnly?: boolean;
  source?: 'products' | 'inventory' | 'recent_imports' | string;
  search?: string;
  limit?: number;
}

let fallbackProducts: ProductData[] = [...(fallbackProductsData as unknown as ProductData[])];

function loadFallbackProducts(): ProductData[] {
  return fallbackProducts;
}

function normalizeCatalogProduct(p: CatalogProduct): ProductData {
  let images: string[] = [];
  if (Array.isArray(p.images)) {
    images = p.images;
  } else if (typeof p.images === 'string') {
    try {
      const parsed = JSON.parse(p.images);
      images = Array.isArray(parsed) ? parsed : [p.images];
    } catch {
      images = [p.images];
    }
  }

  const basePrice =
    typeof p.basePrice === 'number' && p.basePrice > 0
      ? p.basePrice
      : typeof (p as any).price === 'number' && (p as any).price > 999 && (p as any).price % 100 === 0
        ? Math.round((p as any).price / 100)
        : (p as any).price || 0;

  const price =
    typeof (p as any).price === 'number' && (p as any).price > 999 && (p as any).price % 100 === 0
      ? (p as any).price
      : basePrice > 0
        ? basePrice * 100
        : 0;

  const baseMrp =
    typeof p.baseMrp === 'number' && p.baseMrp > 0
      ? p.baseMrp
      : typeof (p as any).comparePrice === 'number' && (p as any).comparePrice > 999 && (p as any).comparePrice % 100 === 0
        ? Math.round((p as any).comparePrice / 100)
        : null;

  const comparePrice =
    typeof (p as any).comparePrice === 'number' && (p as any).comparePrice > 999 && (p as any).comparePrice % 100 === 0
      ? (p as any).comparePrice
      : baseMrp
        ? baseMrp * 100
        : null;

  const stockQty = p.stockQuantity ?? 10;
  const stockStatus =
    p.status === 'OUT_OF_STOCK' || stockQty <= 0
      ? 'out_of_stock'
      : stockQty <= (p.lowStockThreshold || 5)
        ? 'low_stock'
        : 'in_stock';

  const name = p.title || (p as any).name || 'Artisan Craft';
  const slug = p.slug || p.handle || p.id;
  const profile = normalizeProductSpecificationProfile(p);

  return {
    id: p.id,
    storeId: p.storeId || 'store_artisan_01',
    name,
    title: name,
    slug,
    handle: p.handle || slug,
    description: p.description || '',
    price,
    basePrice,
    comparePrice,
    baseMrp,
    currency: 'INR',
    images,
    coverImageUrl: p.coverImageUrl || images[0],
    imageDetails: p.imageDetails || [],
    videoUrl: profile.videoUrl,
    videoAspectRatio: profile.videoAspectRatio,
    category: p.category || 'General',
    tags: Array.isArray(p.tags) ? p.tags : [],
    featured: Boolean(p.isHotSelling || p.isPopular || (p as any).featured),
    active: p.status !== 'BLOCKED',
    createdAt: p.createdAt || new Date().toISOString(),
    updatedAt: p.updatedAt || new Date().toISOString(),
    stockQuantity: stockQty,
    stockStatus,
    importedFrom: p.importedFrom || (p.id.startsWith('prod_imp_') ? 'URL_IMPORT' : undefined),
    sourceUrl: p.sourceUrl,
    sourceDomain: p.sourceDomain,
    specifications: profile.specifications,
    brand: profile.brand,
    material: profile.material,
    dimensions: profile.dimensions,
    weight: profile.weight,
    origin: profile.origin,
    craftTechnique: profile.craftTechnique,
    giTagStatus: profile.giTagStatus,
    artisanGuild: profile.artisanGuild,
    certifiedPurity: profile.certifiedPurity,
    warranty: profile.warranty,
    returnPolicy: profile.returnPolicy,
    dispatchTime: profile.dispatchTime,
    deliveryTime: profile.deliveryTime,
    careInstructions: profile.careInstructions,
    manufacturer: profile.manufacturer,
    packer: profile.packer,
    importer: profile.importer,
    warrantyDetails: profile.warrantyDetails,
    supportPhone: profile.supportPhone,
    supportEmail: profile.supportEmail,
    supportWhatsapp: profile.supportWhatsapp,
    supportHours: profile.supportHours,
    supportInfo: profile.supportInfo,
    compactSpecifications: profile.compactSpecifications,
    manufacturingInfo: profile.manufacturingInfo,
    warrantyInfo: profile.warrantyInfo,
    storeAssuredTag: profile.storeAssuredTag,
    isCodAvailable: profile.isCodAvailable,
    materialIcon: p.materialIcon,
    hsnCode: p.hsnCode,
    gstRate: p.gstRate,
    weightGrams: p.weightGrams,
    dimensionsCm: p.dimensionsCm,
    rating: p.rating || 4.8,
    reviewCount: p.reviewCount || 24,
    sku: profile.sku,
    inventory: {
      stockQuantity: stockQty,
      stockStatus,
    },
  };
}

function mapSupabaseRowToCatalogProduct(sp: any): CatalogProduct {
  return {
    id: sp.id,
    storeId: sp.store_id,
    title: sp.title,
    sku: sp.sku,
    brand: sp.brand || sp.specifications?.['Brand'],
    basePrice: sp.base_price,
    baseMrp: sp.base_mrp,
    stockQuantity: sp.stock_quantity,
    lowStockThreshold: sp.low_stock_threshold,
    category: sp.category,
    tags: sp.tags,
    images: sp.images,
    coverImageUrl: sp.cover_image_url,
    videoUrl: sp.video_url,
    videoAspectRatio: sp.video_aspect_ratio || '16:9',
    status: sp.status,
    rtoCount: sp.rto_count,
    orderCount: sp.units_sold,
    description: sp.description,
    specifications: sp.specifications,
    material: sp.material,
    dimensions: sp.dimensions || sp.specifications?.['Dimensions'],
    weight: sp.weight || sp.specifications?.['Weight'],
    origin: sp.origin,
    craftTechnique: sp.craft_technique,
    giTagStatus: sp.gi_tag_status,
    artisanGuild: sp.artisan_guild,
    certifiedPurity: sp.certified_purity,
    careInstructions: sp.care_instructions,
    warranty: sp.warranty,
    warrantyDetails: sp.warranty_details || sp.specifications?.['Warranty Details'],
    returnPolicy: sp.return_policy,
    dispatchTime: sp.dispatch_time,
    deliveryTime: sp.delivery_time,
    manufacturer: sp.manufacturer || sp.specifications?.['Manufacturer'],
    packer: sp.packer || sp.specifications?.['Packer'],
    importer: sp.importer || sp.specifications?.['Importer'],
    supportPhone: sp.support_phone || sp.specifications?.['Support Phone'],
    supportEmail: sp.support_email || sp.specifications?.['Support Email'],
    supportWhatsapp: sp.support_whatsapp || sp.specifications?.['WhatsApp'],
    supportHours: sp.support_hours || sp.specifications?.['Support Hours'],
    storeAssuredTag: sp.store_assured_tag,
    isCodAvailable: sp.is_cod_available,
    materialIcon: sp.material_icon,
    costPrice: sp.cost_price,
    marginPercent: sp.margin_percent,
    hsnCode: sp.hsn_code,
    gstRate: sp.gst_rate,
    sourceUrl: sp.source_url,
    sourceDomain: sp.source_domain,
    variants: sp.variants,
    imageDetails: sp.image_details,
    weightGrams: sp.weight_grams,
    dimensionsCm: sp.dimensions_cm,
    importedFrom: sp.imported_from || (sp.source_url ? 'URL_IMPORT' : undefined),
    createdAt: sp.created_at,
    updatedAt: sp.updated_at,
  };
}

function normalizePrismaProduct(p: any): ProductData {
  let images: string[] = [];
  if (typeof p.images === 'string') {
    try {
      const parsed = JSON.parse(p.images);
      images = Array.isArray(parsed) ? parsed : [p.images];
    } catch {
      images = p.images ? [p.images] : [];
    }
  } else if (Array.isArray(p.images)) {
    images = p.images;
  }

  let tags: string[] = [];
  if (typeof p.tags === 'string') {
    try {
      const parsed = JSON.parse(p.tags);
      tags = Array.isArray(parsed) ? parsed : [p.tags];
    } catch {
      tags = p.tags ? [p.tags] : [];
    }
  } else if (Array.isArray(p.tags)) {
    tags = p.tags;
  }

  const price = p.price || 0;
  const basePrice = price > 999 && price % 100 === 0 ? Math.round(price / 100) : price;
  const comparePrice = p.comparePrice || null;
  const baseMrp =
    comparePrice && comparePrice > 999 && comparePrice % 100 === 0
      ? Math.round(comparePrice / 100)
      : comparePrice;

  const stockQty = p.inventory?.stockQuantity ?? 10;
  const stockStatus =
    p.inventory?.stockStatus || (stockQty <= 0 ? 'out_of_stock' : stockQty <= 5 ? 'low_stock' : 'in_stock');
  const name = p.name || p.title || 'Artisan Craft';
  const profile = normalizeProductSpecificationProfile({
    ...p,
    title: name,
    stockQuantity: stockQty,
  });

  return {
    ...p,
    storeId: p.storeId || 'artisancrafts',
    name,
    title: name,
    price,
    basePrice,
    comparePrice,
    baseMrp,
    images,
    tags,
    stockQuantity: stockQty,
    stockStatus,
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
    giTagStatus: profile.giTagStatus,
    artisanGuild: profile.artisanGuild,
    certifiedPurity: profile.certifiedPurity,
    warranty: profile.warranty,
    warrantyDetails: profile.warrantyDetails,
    returnPolicy: profile.returnPolicy,
    dispatchTime: profile.dispatchTime,
    deliveryTime: profile.deliveryTime,
    careInstructions: profile.careInstructions,
    supportPhone: profile.supportPhone,
    supportEmail: profile.supportEmail,
    supportWhatsapp: profile.supportWhatsapp,
    supportHours: profile.supportHours,
    supportInfo: profile.supportInfo,
    storeAssuredTag: profile.storeAssuredTag,
    isCodAvailable: profile.isCodAvailable,
    videoUrl: profile.videoUrl,
    videoAspectRatio: profile.videoAspectRatio,
    specifications: profile.specifications,
    compactSpecifications: profile.compactSpecifications,
    manufacturingInfo: profile.manufacturingInfo,
    warrantyInfo: profile.warrantyInfo,
    importedFrom: p.importedFrom || (p.id?.startsWith('prod_imp_') ? 'URL_IMPORT' : undefined),
    inventory: {
      stockQuantity: stockQty,
      stockStatus,
    },
  };
}

const productsListCache = new Map<string, { at: number; data: ProductData[] }>();
const productsListInFlight = new Map<string, Promise<ProductData[]>>();

export function invalidateProductsListCache(): void {
  productsListCache.clear();
}

import { registerRealtimeCacheInvalidator } from '../realtime/event-bus';
registerRealtimeCacheInvalidator(invalidateProductsListCache);

export const productsService = {
  /**
   * List all products with optional filtering across data/db.json, Supabase, and Prisma
   */
  async list(filters?: ProductFilters): Promise<ProductData[]> {
    const cacheKey = JSON.stringify(filters || {});
    if (!process.env.VITEST) {
      const hit = productsListCache.get(cacheKey);
      if (hit && Date.now() - hit.at < 20000) return hit.data;
      const inflight = productsListInFlight.get(cacheKey);
      if (inflight) return inflight;
    }

    const task = (async (): Promise<ProductData[]> => {
      try {
        const storeAliases = filters?.storeId ? getTenantStoreAliases(filters.storeId) : null;

        // 1. Read Catalog Products from data/db.json (strictly scoped by storeId when specified)
        const catalogProducts = readDbJsonProducts();
        const mappedCatalog = catalogProducts
          .map(normalizeCatalogProduct)
          .filter((p) => (filters?.storeId ? isTenantMatch(p.storeId, filters.storeId) : true));

        // 2 & 3. Query Prisma SQLite + Supabase PostgreSQL in parallel
        const where: any = {};
        if (storeAliases) where.storeId = { in: storeAliases };
        if (filters?.category) where.category = filters.category;
        if (filters?.featured !== undefined) where.featured = filters.featured;
        if (filters?.active !== undefined) where.active = filters.active;

        const prismaPromise = prisma.product
          .findMany({
            where,
            include: { inventory: true },
            orderBy: { createdAt: 'desc' },
          })
          .then((rows) => rows.map(normalizePrismaProduct))
          .catch((prismaErr) => {
            console.warn('[ProductsService.list] Prisma findMany warning:', prismaErr);
            return [] as ProductData[];
          });

        const supaPromise =
          isSupabaseConfigured() && supabaseAdmin && !(process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1')
            ? (() => {
              let supaQuery = supabaseAdmin.from('products').select('*').limit(1000);
              if (storeAliases) supaQuery = supaQuery.in('store_id', storeAliases);
              return Promise.resolve(supaQuery)
                .then(({ data: supaProds, error: supaErr }) =>
                  !supaErr && Array.isArray(supaProds)
                    ? supaProds.map((sp: any) => normalizeCatalogProduct(mapSupabaseRowToCatalogProduct(sp)))
                    : []
                )
                .catch(() => [] as ProductData[]);
            })()
            : Promise.resolve([] as ProductData[]);

        const [mappedPrisma, mappedSupabase] = await Promise.all([prismaPromise, supaPromise]);

        // 4. Merge products prioritizing Catalog / Supabase (with full image arrays & specs)
        const mergedMap = new Map<string, ProductData>();

        // A. Seed with Prisma products
        for (const p of mappedPrisma) {
          mergedMap.set(p.id.toLowerCase(), p);
        }

        // B. Overlay Supabase products
        for (const p of mappedSupabase) {
          const key = p.id.toLowerCase();
          const existing = mergedMap.get(key);
          mergedMap.set(key, existing ? { ...existing, ...p } : p);
        }

        // C. Overlay Catalog products from data/db.json (primary source for URL-imports & seller catalog)
        for (const p of mappedCatalog) {
          const key = p.id.toLowerCase();
          const existing = mergedMap.get(key);
          mergedMap.set(key, existing ? { ...existing, ...p } : p);
        }

        let allProducts = Array.from(mergedMap.values());

        // Strict tenant filter across merged records
        if (filters?.storeId) {
          allProducts = allProducts.filter((p) => isTenantMatch(p.storeId, filters.storeId));
        }

        // If empty across all layers, load fallback only for the default artisan seed store (or unscoped calls)
        if (allProducts.length === 0 && (!filters?.storeId || isTenantMatch('artisancrafts', filters.storeId))) {
          allProducts = loadFallbackProducts().map(normalizePrismaProduct);
        }

        // 5. Apply filters
        if (filters?.category && filters.category !== 'all' && filters.category !== 'All') {
          const catLower = filters.category.toLowerCase();
          allProducts = allProducts.filter((p) => p.category?.toLowerCase() === catLower);
        }

        if (filters?.featured !== undefined) {
          allProducts = allProducts.filter((p) => Boolean(p.featured) === filters.featured);
        }

        if (filters?.active !== undefined) {
          allProducts = allProducts.filter((p) => Boolean(p.active) === filters.active);
        }

        if (filters?.importedOnly || filters?.source === 'recent_imports') {
          allProducts = allProducts.filter(
            (p) => p.importedFrom === 'URL_IMPORT' || p.id.startsWith('prod_imp_')
          );
        }

        if (filters?.inStockOnly || filters?.source === 'inventory') {
          allProducts = allProducts.filter(
            (p) => p.stockStatus !== 'out_of_stock' && (p.stockQuantity ?? 1) > 0
          );
        }

        if (filters?.search) {
          const q = filters.search.toLowerCase();
          allProducts = allProducts.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.description?.toLowerCase().includes(q) ||
              p.category?.toLowerCase().includes(q) ||
              p.tags?.toString().toLowerCase().includes(q)
          );
        }

        // 6. Intelligent sorting: put URL-imported and recently added products at the forefront
        allProducts.sort((a, b) => {
          // If sorting specifically by recent imports
          const aIsImport = a.importedFrom === 'URL_IMPORT' || a.id.startsWith('prod_imp_');
          const bIsImport = b.importedFrom === 'URL_IMPORT' || b.id.startsWith('prod_imp_');
          if (aIsImport && !bIsImport) return -1;
          if (!aIsImport && bIsImport) return 1;

          const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return bTime - aTime;
        });

        if (filters?.limit && filters.limit > 0) {
          allProducts = allProducts.slice(0, filters.limit);
        }

        if (!process.env.VITEST) {
          productsListCache.set(cacheKey, { at: Date.now(), data: allProducts });
        }
        return allProducts;
      } catch (err) {
        console.warn('[ProductsService.list] Unexpected error, using fallback JSON:', err);
        if (filters?.storeId && !isTenantMatch('artisancrafts', filters.storeId)) {
          return [];
        }
        let items = loadFallbackProducts().map(normalizePrismaProduct);
        if (filters?.category) items = items.filter((p) => p.category === filters.category);
        if (filters?.featured !== undefined) items = items.filter((p) => p.featured === filters.featured);
        if (filters?.active !== undefined) items = items.filter((p) => p.active === filters.active);
        return items;
      }
    })();

    if (!process.env.VITEST) productsListInFlight.set(cacheKey, task);
    try {
      return await task;
    } finally {
      if (productsListInFlight.get(cacheKey) === task) productsListInFlight.delete(cacheKey);
    }
  },

  /**
   * Get a single product by ID or Slug across data/db.json, Supabase, and Prisma (scoped by storeId if supplied)
   */
  async get(idOrSlug: string, storeId?: string): Promise<ProductData | null> {
    const idLower = idOrSlug.toLowerCase();

    // 1. Check data/db.json
    const catalogProducts = readDbJsonProducts();
    const matchCatalog = catalogProducts.find(
      (p) =>
        (p.id.toLowerCase() === idLower || (p.slug && p.slug.toLowerCase() === idLower) || (p.handle && p.handle.toLowerCase() === idLower)) &&
        (!storeId || isTenantMatch(p.storeId, storeId))
    );
    if (matchCatalog) {
      return normalizeCatalogProduct(matchCatalog);
    }

    // 2. Check Supabase
    if (isSupabaseConfigured() && supabaseAdmin && !(process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1')) {
      try {
        let supaQuery = supabaseAdmin
          .from('products')
          .select('*')
          .or(`id.eq.${idOrSlug},sku.eq.${idOrSlug}`);
        if (storeId) {
          supaQuery = supaQuery.in('store_id', getTenantStoreAliases(storeId));
        }
        const { data: supaProd } = await supaQuery.maybeSingle();

        if (supaProd) {
          return normalizeCatalogProduct(mapSupabaseRowToCatalogProduct(supaProd));
        }
      } catch (supaErr) {
        console.warn('[ProductsService.get] Supabase lookup warning:', supaErr);
      }
    }

    // 3. Check Prisma SQLite
    try {
      const where: any = {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      };
      if (storeId) {
        where.storeId = { in: getTenantStoreAliases(storeId) };
      }
      const product = await prisma.product.findFirst({
        where,
        include: { inventory: true },
      });
      if (product) return normalizePrismaProduct(product);
    } catch (err) {
      console.warn('[ProductsService.get] Prisma error, using fallback JSON:', err);
    }

    // 4. Fallback items (only for legacy default store or unscoped lookup)
    if (storeId && !isTenantMatch('artisancrafts', storeId)) {
      return null;
    }
    const items = loadFallbackProducts().map(normalizePrismaProduct);
    return items.find((p) => p.id === idOrSlug || p.slug === idOrSlug) || null;
  },

  /**
   * Create a new product
   */
  async create(data: Omit<ProductData, 'id' | 'createdAt' | 'updatedAt' | 'inventory'> & { id?: string; featured?: boolean; storeId?: string }): Promise<ProductData> {
    invalidateProductsListCache();
    const { stockQuantity, stockStatus, isFeatured, storeId, ...productFields } = data as any;
    const targetStoreId = normalizeTenantStoreId(storeId, 'artisancrafts');
    const uploadedImages = await normalizeAndUploadProductImages(productFields.images, targetStoreId);
    const imagesJson = JSON.stringify(uploadedImages);
    const prismaCreateData: Record<string, any> = {
      ...(productFields.id ? { id: productFields.id } : {}),
      storeId: targetStoreId,
      name: productFields.name,
      slug: productFields.slug,
      description: productFields.description || productFields.name || '',
      price: productFields.price,
      ...(productFields.comparePrice !== undefined ? { comparePrice: productFields.comparePrice } : {}),
      currency: productFields.currency || 'INR',
      category: productFields.category || 'General',
      featured: productFields.featured !== undefined ? productFields.featured : (isFeatured || false),
      active: productFields.active !== undefined ? productFields.active : true,
      images: imagesJson,
      tags: typeof productFields.tags === 'string' ? productFields.tags : JSON.stringify(productFields.tags || []),
    };
    try {
      const created = await prisma.product.create({
        data: prismaCreateData as any,
        include: { inventory: true },
      });
      // Mirror to data/db.json & in-memory Collections database immediately
      let savedCatalogEntry: CatalogProduct | null = null;
      try {
        const allCatalog = readDbJsonProducts();
        const parsedTags: string[] = typeof productFields.tags === 'string'
          ? (() => { try { return JSON.parse(productFields.tags); } catch { return [productFields.tags]; } })()
          : (Array.isArray(productFields.tags) ? productFields.tags : []);
        if (!parsedTags.some((t) => String(t).toLowerCase() === 'frontpage')) {
          parsedTags.push('frontpage');
        }
        const baseRupees = created.price > 999 && created.price % 100 === 0 ? Math.round(created.price / 100) : created.price;
        const mrpRupees = created.comparePrice
          ? (created.comparePrice > 999 && created.comparePrice % 100 === 0 ? Math.round(created.comparePrice / 100) : created.comparePrice)
          : Math.round(baseRupees * 1.35);
        const rawEntry: any = {
          id: created.id,
          storeId: targetStoreId,
          title: created.name,
          slug: created.slug,
          handle: created.slug,
          description: created.description || created.name,
          category: created.category || 'General',
          tags: parsedTags,
          images: uploadedImages,
          coverImageUrl: uploadedImages[0] || '',
          basePrice: baseRupees,
          baseMrp: mrpRupees,
          stockQuantity: stockQuantity ?? 10,
          inventoryCount: stockQuantity ?? 10,
          sku: (productFields as any).sku || `SKU-${created.id.slice(-6).toUpperCase()}`,
          status: created.active ? 'ACTIVE' : 'BLOCKED',
          brand: productFields.brand,
          manufacturer: productFields.manufacturer,
          packer: productFields.packer,
          importer: productFields.importer,
          material: productFields.material,
          dimensions: productFields.dimensions,
          weight: productFields.weight,
          origin: productFields.origin,
          warranty: productFields.warranty,
          warrantyDetails: productFields.warrantyDetails,
          returnPolicy: productFields.returnPolicy,
          dispatchTime: productFields.dispatchTime,
          careInstructions: productFields.careInstructions,
          supportPhone: productFields.supportPhone,
          supportEmail: productFields.supportEmail,
          supportWhatsapp: productFields.supportWhatsapp,
          supportHours: productFields.supportHours,
          isCodAvailable: productFields.isCodAvailable,
          specifications: productFields.specifications,
          importedFrom: 'INVENTORY_ADMIN',
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        };
        const profile = normalizeProductSpecificationProfile(rawEntry);
        const newEntry: CatalogProduct = {
          ...rawEntry,
          sku: profile.sku,
          brand: profile.brand,
          manufacturer: profile.manufacturer,
          packer: profile.packer,
          importer: profile.importer,
          material: profile.material,
          dimensions: profile.dimensions,
          weight: profile.weight,
          origin: profile.origin,
          warranty: profile.warranty,
          warrantyDetails: profile.warrantyDetails,
          returnPolicy: profile.returnPolicy,
          dispatchTime: profile.dispatchTime,
          careInstructions: profile.careInstructions,
          supportPhone: profile.supportPhone,
          supportEmail: profile.supportEmail,
          supportWhatsapp: profile.supportWhatsapp,
          supportHours: profile.supportHours,
          storeAssuredTag: profile.storeAssuredTag,
          isCodAvailable: profile.isCodAvailable,
          specifications: profile.specifications,
          compactSpecifications: profile.compactSpecifications,
          manufacturingInfo: profile.manufacturingInfo,
          warrantyInfo: profile.warrantyInfo,
        };
        savedCatalogEntry = newEntry;
        const idx = allCatalog.findIndex((x) => x.id === created.id);
        if (idx >= 0) allCatalog[idx] = { ...allCatalog[idx], ...newEntry };
        else allCatalog.unshift(newEntry);
        writeDbJsonProducts(allCatalog);
      } catch { }
      if (isSupabaseConfigured() && supabaseAdmin && !(process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1')) {
        try {
          const sbStoreId = targetStoreId === 'artisancrafts' ? 'store_artisan_01' : targetStoreId;
          const baseRupees = created.price > 999 && created.price % 100 === 0 ? Math.round(created.price / 100) : created.price;
          const fullProductPayload = {
            id: created.id,
            store_id: sbStoreId,
            title: created.name,
            sku: savedCatalogEntry?.sku || (productFields as any).sku || `SKU-${created.id.slice(-6).toUpperCase()}`,
            base_price: baseRupees,
            stock_quantity: stockQuantity ?? 10,
            category: created.category || 'General',
            images: uploadedImages,
            cover_image_url: uploadedImages[0] || null,
            description: created.description || '',
            brand: savedCatalogEntry?.brand || productFields.brand || null,
            manufacturer: savedCatalogEntry?.manufacturer || productFields.manufacturer || null,
            packer: savedCatalogEntry?.packer || productFields.packer || null,
            importer: savedCatalogEntry?.importer || productFields.importer || null,
            material: savedCatalogEntry?.material || productFields.material || null,
            dimensions: savedCatalogEntry?.dimensions || productFields.dimensions || null,
            weight: savedCatalogEntry?.weight || productFields.weight || null,
            origin: savedCatalogEntry?.origin || productFields.origin || null,
            warranty: savedCatalogEntry?.warranty || productFields.warranty || null,
            warranty_details: savedCatalogEntry?.warrantyDetails || productFields.warrantyDetails || null,
            return_policy: savedCatalogEntry?.returnPolicy || productFields.returnPolicy || null,
            dispatch_time: savedCatalogEntry?.dispatchTime || productFields.dispatchTime || null,
            care_instructions: savedCatalogEntry?.careInstructions || productFields.careInstructions || null,
            support_phone: savedCatalogEntry?.supportPhone || productFields.supportPhone || null,
            support_email: savedCatalogEntry?.supportEmail || productFields.supportEmail || null,
            support_whatsapp: savedCatalogEntry?.supportWhatsapp || productFields.supportWhatsapp || null,
            support_hours: savedCatalogEntry?.supportHours || productFields.supportHours || null,
            specifications: savedCatalogEntry?.specifications || productFields.specifications || {},
            status: created.active ? 'ACTIVE' : 'BLOCKED',
          };
          const { error: prodErr } = await supabaseAdmin.from('products').upsert(fullProductPayload, { onConflict: 'id' });
          if (prodErr) {
            const { error: minErr } = await supabaseAdmin.from('products').upsert({
              id: created.id,
              store_id: sbStoreId,
              title: created.name,
              sku: savedCatalogEntry?.sku || (productFields as any).sku || `SKU-${created.id.slice(-6).toUpperCase()}`,
              base_price: baseRupees,
              stock_quantity: stockQuantity ?? 10,
              category: created.category || 'General',
              images: uploadedImages,
              status: created.active ? 'ACTIVE' : 'BLOCKED',
            }, { onConflict: 'id' });
            if (minErr) console.warn('[ProductsService.create] Supabase products upsert warning:', minErr.message);
          }
        } catch { }
      }
      if (savedCatalogEntry) {
        try {
          const { syncProductToPrismaAndPublished } = await import('./catalog-service');
          await syncProductToPrismaAndPublished(savedCatalogEntry as any);
        } catch { }
        emitRealtimeEvent({ table: 'products', eventType: 'INSERT', storeId: savedCatalogEntry.storeId, recordId: savedCatalogEntry.id });
        return normalizeCatalogProduct(savedCatalogEntry);
      }
      emitRealtimeEvent({ table: 'products', eventType: 'INSERT', storeId: created.storeId, recordId: created.id });
      return normalizePrismaProduct(created);
    } catch (err) {
      console.warn('[ProductsService.create] Prisma error, returning in-memory mock:', err);
      const newProduct: ProductData = {
        ...data,
        images: uploadedImages,
        id: data.id || `prod_${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (fallbackProducts) {
        fallbackProducts.push(newProduct);
      }
      return newProduct;
    }
  },

  /**
   * Update an existing product
   */
  async update(id: string, data: Partial<Omit<ProductData, 'id' | 'createdAt' | 'updatedAt' | 'inventory'>> & { storeId?: string }): Promise<ProductData | null> {
    invalidateProductsListCache();
    const { stockQuantity, stockStatus, isFeatured, storeId, ...productFields } = data as any;
    if (storeId) {
      const owned = await this.get(id, storeId);
      if (!owned) return null;
    }
    const targetStoreId = normalizeTenantStoreId(storeId, 'artisancrafts');
    const uploadedImages =
      productFields.images !== undefined
        ? await normalizeAndUploadProductImages(productFields.images, targetStoreId)
        : undefined;
    // Mirror update into data/db.json, in-memory Collections database, & published stores
    try {
      const allCatalog = readDbJsonProducts();
      const idx = allCatalog.findIndex((p) => p.id === id);
      const existingPrismaRec =
        idx === -1
          ? await prisma.product.findUnique({ where: { id }, include: { inventory: true } }).catch(() => null)
          : null;
      const cur: any =
        idx !== -1
          ? allCatalog[idx]
          : existingPrismaRec
            ? {
              id: existingPrismaRec.id,
              storeId: existingPrismaRec.storeId || targetStoreId,
              title: existingPrismaRec.name,
              slug: existingPrismaRec.slug,
              handle: existingPrismaRec.slug,
              description: existingPrismaRec.description,
              category: existingPrismaRec.category,
              basePrice:
                existingPrismaRec.price > 999 && existingPrismaRec.price % 100 === 0
                  ? Math.round(existingPrismaRec.price / 100)
                  : existingPrismaRec.price,
              stockQuantity: existingPrismaRec.inventory?.stockQuantity ?? 10,
              sku: existingPrismaRec.inventory?.sku || `SKU-${existingPrismaRec.id.slice(-6).toUpperCase()}`,
              images: (() => {
                try { return JSON.parse(existingPrismaRec.images || '[]'); } catch { return []; }
              })(),
              tags: (() => {
                try { return JSON.parse(existingPrismaRec.tags || '[]'); } catch { return []; }
              })(),
              status: existingPrismaRec.active ? 'ACTIVE' : 'BLOCKED',
            }
            : null;
      if (cur) {
        const parsedTags = productFields.tags !== undefined
          ? (typeof productFields.tags === 'string'
            ? (() => { try { return JSON.parse(productFields.tags); } catch { return [productFields.tags]; } })()
            : productFields.tags)
          : cur.tags;
        const baseRupees = typeof productFields.price === 'number'
          ? (productFields.price > 999 && productFields.price % 100 === 0 ? Math.round(productFields.price / 100) : productFields.price)
          : cur.basePrice;
        const nextRaw = {
          ...cur,
          ...(productFields.name ? { title: productFields.name } : {}),
          ...(productFields.slug ? { slug: productFields.slug, handle: productFields.slug } : {}),
          ...(productFields.description !== undefined ? { description: productFields.description } : {}),
          ...(productFields.category ? { category: productFields.category } : {}),
          ...(parsedTags ? { tags: parsedTags } : {}),
          ...(uploadedImages !== undefined ? { images: uploadedImages, coverImageUrl: uploadedImages[0] || '' } : {}),
          ...(typeof baseRupees === 'number' ? { basePrice: baseRupees } : {}),
          ...(typeof stockQuantity === 'number' ? { stockQuantity, inventoryCount: stockQuantity } : {}),
          ...(productFields.active !== undefined ? { status: (productFields.active ? 'ACTIVE' : 'BLOCKED') as 'ACTIVE' | 'BLOCKED' } : {}),
          ...(productFields.brand !== undefined ? { brand: productFields.brand } : {}),
          ...(productFields.manufacturer !== undefined ? { manufacturer: productFields.manufacturer } : {}),
          ...(productFields.packer !== undefined ? { packer: productFields.packer } : {}),
          ...(productFields.importer !== undefined ? { importer: productFields.importer } : {}),
          ...(productFields.material !== undefined ? { material: productFields.material } : {}),
          ...(productFields.dimensions !== undefined ? { dimensions: productFields.dimensions } : {}),
          ...(productFields.weight !== undefined ? { weight: productFields.weight } : {}),
          ...(productFields.origin !== undefined ? { origin: productFields.origin } : {}),
          ...(productFields.warranty !== undefined ? { warranty: productFields.warranty } : {}),
          ...(productFields.warrantyDetails !== undefined ? { warrantyDetails: productFields.warrantyDetails } : {}),
          ...(productFields.returnPolicy !== undefined ? { returnPolicy: productFields.returnPolicy } : {}),
          ...(productFields.dispatchTime !== undefined ? { dispatchTime: productFields.dispatchTime } : {}),
          ...(productFields.careInstructions !== undefined ? { careInstructions: productFields.careInstructions } : {}),
          ...(productFields.supportPhone !== undefined ? { supportPhone: productFields.supportPhone } : {}),
          ...(productFields.supportEmail !== undefined ? { supportEmail: productFields.supportEmail } : {}),
          ...(productFields.supportWhatsapp !== undefined ? { supportWhatsapp: productFields.supportWhatsapp } : {}),
          ...(productFields.supportHours !== undefined ? { supportHours: productFields.supportHours } : {}),
          ...(productFields.isCodAvailable !== undefined ? { isCodAvailable: productFields.isCodAvailable } : {}),
          ...(productFields.specifications !== undefined ? { specifications: productFields.specifications } : {}),
        };
        const profile = normalizeProductSpecificationProfile(nextRaw);
        const mergedCatalogEntry = {
          ...nextRaw,
          sku: profile.sku,
          brand: profile.brand,
          manufacturer: profile.manufacturer,
          packer: profile.packer,
          importer: profile.importer,
          material: profile.material,
          dimensions: profile.dimensions,
          weight: profile.weight,
          origin: profile.origin,
          warranty: profile.warranty,
          warrantyDetails: profile.warrantyDetails,
          returnPolicy: profile.returnPolicy,
          dispatchTime: profile.dispatchTime,
          careInstructions: profile.careInstructions,
          supportPhone: profile.supportPhone,
          supportEmail: profile.supportEmail,
          supportWhatsapp: profile.supportWhatsapp,
          supportHours: profile.supportHours,
          storeAssuredTag: profile.storeAssuredTag,
          isCodAvailable: profile.isCodAvailable,
          specifications: profile.specifications,
          compactSpecifications: profile.compactSpecifications,
          manufacturingInfo: profile.manufacturingInfo,
          warrantyInfo: profile.warrantyInfo,
          updatedAt: new Date().toISOString(),
        };
        if (idx !== -1) allCatalog[idx] = mergedCatalogEntry;
        else allCatalog.unshift(mergedCatalogEntry);
        writeDbJsonProducts(allCatalog);
        try {
          const { syncProductToPrismaAndPublished } = await import('./catalog-service');
          await syncProductToPrismaAndPublished(mergedCatalogEntry as any);
        } catch { }
      }
    } catch { }

    const prismaSafeData: Record<string, any> = {};
    if (productFields.name !== undefined) prismaSafeData.name = productFields.name;
    if (productFields.slug !== undefined) prismaSafeData.slug = productFields.slug;
    if (productFields.description !== undefined) prismaSafeData.description = productFields.description;
    if (productFields.price !== undefined) prismaSafeData.price = productFields.price;
    if (productFields.comparePrice !== undefined) prismaSafeData.comparePrice = productFields.comparePrice;
    if (productFields.currency !== undefined) prismaSafeData.currency = productFields.currency;
    if (productFields.category !== undefined) prismaSafeData.category = productFields.category;
    if (productFields.featured !== undefined) prismaSafeData.featured = productFields.featured;
    if (productFields.active !== undefined) prismaSafeData.active = productFields.active;
    if (uploadedImages !== undefined) prismaSafeData.images = JSON.stringify(uploadedImages);
    if (productFields.tags !== undefined) {
      prismaSafeData.tags = typeof productFields.tags === 'string' ? productFields.tags : JSON.stringify(productFields.tags);
    }

    try {
      const updated = await prisma.product.update({
        where: { id },
        data: prismaSafeData,
        include: { inventory: true },
      });
      if (isSupabaseConfigured() && supabaseAdmin && !(process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1')) {
        try {
          const patch: Record<string, any> = { updated_at: new Date().toISOString() };
          if (updated.name) patch.title = updated.name;
          if (updated.category) patch.category = updated.category;
          if (updated.description !== undefined) patch.description = updated.description;
          if (uploadedImages !== undefined) {
            patch.images = uploadedImages;
            patch.cover_image_url = uploadedImages[0] || null;
          }
          if (productFields.specifications !== undefined) patch.specifications = productFields.specifications;
          if (productFields.brand !== undefined) patch.brand = productFields.brand;
          if (productFields.manufacturer !== undefined) patch.manufacturer = productFields.manufacturer;
          if (productFields.packer !== undefined) patch.packer = productFields.packer;
          if (productFields.importer !== undefined) patch.importer = productFields.importer;
          if (productFields.material !== undefined) patch.material = productFields.material;
          if (productFields.dimensions !== undefined) patch.dimensions = productFields.dimensions;
          if (productFields.weight !== undefined) patch.weight = productFields.weight;
          if (productFields.origin !== undefined) patch.origin = productFields.origin;
          if (productFields.warranty !== undefined) patch.warranty = productFields.warranty;
          if (productFields.warrantyDetails !== undefined) patch.warranty_details = productFields.warrantyDetails;
          if (productFields.returnPolicy !== undefined) patch.return_policy = productFields.returnPolicy;
          if (productFields.dispatchTime !== undefined) patch.dispatch_time = productFields.dispatchTime;
          if (productFields.careInstructions !== undefined) patch.care_instructions = productFields.careInstructions;
          if (productFields.supportPhone !== undefined) patch.support_phone = productFields.supportPhone;
          if (productFields.supportEmail !== undefined) patch.support_email = productFields.supportEmail;
          if (productFields.supportWhatsapp !== undefined) patch.support_whatsapp = productFields.supportWhatsapp;
          if (productFields.supportHours !== undefined) patch.support_hours = productFields.supportHours;
          const { error: upErr } = await supabaseAdmin.from('products').update(patch).eq('id', id);
          if (upErr) {
            const minPatch: Record<string, any> = {};
            if (updated.name) minPatch.title = updated.name;
            if (updated.category) minPatch.category = updated.category;
            if (uploadedImages !== undefined) minPatch.images = uploadedImages;
            if (typeof stockQuantity === 'number') minPatch.stock_quantity = stockQuantity;
            if (Object.keys(minPatch).length > 0) {
              await supabaseAdmin.from('products').update(minPatch).eq('id', id);
            }
          }
        } catch { }
      }
      const catalogItem = readDbJsonProducts().find((x) => x.id === id);
      const result = catalogItem ? normalizeCatalogProduct(catalogItem) : normalizePrismaProduct(updated);
      emitRealtimeEvent({ table: 'products', eventType: 'UPDATE', storeId: result.storeId, recordId: result.id });
      return result;
    } catch (err) {
      console.warn('[ProductsService.update] Prisma error:', err);
      const existing = await this.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
      if (fallbackProducts) {
        const idx = fallbackProducts.findIndex((p) => p.id === id);
        if (idx >= 0) fallbackProducts[idx] = updated;
      }
      return updated;
    }
  },

  /**
   * Delete a product by ID across Prisma, data/db.json, Collections & Supabase
   */
  async delete(id: string, storeId?: string): Promise<boolean> {
    invalidateProductsListCache();
    if (storeId) {
      const owned = await this.get(id, storeId);
      if (!owned) return false;
    }
    let deleted = false;
    try {
      const allCatalog = readDbJsonProducts();
      const filtered = allCatalog.filter((p) => p.id !== id);
      if (filtered.length < allCatalog.length) {
        writeDbJsonProducts(filtered);
        deleted = true;
      }
    } catch { }

    if (isSupabaseConfigured() && supabaseAdmin) {
      try {
        await supabaseAdmin.from('collection_products').delete().eq('product_id', id);
        let supaDel = supabaseAdmin.from('products').delete().eq('id', id);
        if (storeId) supaDel = supaDel.in('store_id', getTenantStoreAliases(storeId));
        await supaDel;
      } catch { }
    }

    try {
      await prisma.inventoryItem.deleteMany({ where: { productId: id } }).catch(() => { });
      if (storeId) {
        const res = await prisma.product.deleteMany({
          where: { id, storeId: { in: getTenantStoreAliases(storeId) } },
        });
        if (res.count > 0) deleted = true;
      } else {
        await prisma.product.delete({ where: { id } });
        deleted = true;
      }
    } catch (err) {
      console.warn('[ProductsService.delete] Prisma notice:', err);
      if (fallbackProducts) {
        fallbackProducts = fallbackProducts.filter((p) => p.id !== id);
      }
    }

    removeProductFromPublishedStores(id);
    emitRealtimeEvent({ table: 'products', eventType: 'DELETE', storeId: storeId || null, recordId: id });
    return storeId ? deleted : deleted || true;
  },
};


