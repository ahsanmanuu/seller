import fs from 'fs';
import path from 'path';
import { prisma } from '../prisma';
import { supabaseAdmin, isSupabaseConfigured, uploadStoreMedia, deleteStoreMediaByUrl } from '../storage/supabase-storage';
import { normalizeTenantStoreId, isTenantMatch } from '../security/tenant';
import { emitRealtimeEvent } from '../realtime/event-bus';
import {
  normalizeProductSpecificationProfile,
  getCategoryComplianceDefaults,
  isHeritageArtisanCategory,
  isPollutedArtisanFallback,
} from './product-specs';

// In-process realtime bus: SSE routes subscribe per store; catalog mutations notify.
const catalogListeners = new Map<string, Set<(storeId: string) => void>>();
const catalogRevisions = new Map<string, number>();

export function subscribeCatalogChanges(rawStoreId: string, listener: (storeId: string) => void): () => void {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  if (!catalogListeners.has(storeId)) catalogListeners.set(storeId, new Set());
  catalogListeners.get(storeId)!.add(listener);
  return () => {
    catalogListeners.get(storeId)?.delete(listener);
  };
}

export function getCatalogRevision(rawStoreId: string): number {
  return catalogRevisions.get(normalizeTenantStoreId(rawStoreId, 'artisancrafts')) || 0;
}

export function notifyCatalogChange(rawStoreId?: string): void {
  if (!rawStoreId) return;
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  catalogRevisions.set(storeId, (catalogRevisions.get(storeId) || 0) + 1);
  catalogListeners.get(storeId)?.forEach((fn) => {
    try {
      fn(storeId);
    } catch {
      // one broken listener must not block catalog sync
    }
  });
  // Legacy artisan aliases share one storefront: notify them too.
  if (storeId === 'artisancrafts') {
    catalogListeners.get('store_artisan_01')?.forEach((fn) => {
      try {
        fn(storeId);
      } catch {}
    });
  }
  emitRealtimeEvent({ table: 'products', eventType: 'UPDATE', storeId, recordId: `rev_${catalogRevisions.get(storeId) || 1}` });
}

export interface CatalogStoreOverview {
  storeId: string;
  totalProducts: number;
  activeCount: number;
  draftCount: number;
  blockedCount: number;
  outOfStockCount: number;
  lowStockCount: number;
  inventoryValueInr: number;
  updatedAt?: string;
}

export function listAllCatalogOverviews(): CatalogStoreOverview[] {
  const byStore = new Map<string, CatalogProduct[]>();
  for (const p of readDbJsonProducts()) {
    const key = normalizeTenantStoreId(p.storeId, 'artisancrafts');
    if (!byStore.has(key)) byStore.set(key, []);
    byStore.get(key)!.push(p);
  }
  return Array.from(byStore.entries()).map(([storeId, products]) => ({
    storeId,
    totalProducts: products.length,
    activeCount: products.filter((p) => !p.status || p.status === 'ACTIVE').length,
    draftCount: products.filter((p) => p.status === 'DRAFT').length,
    blockedCount: products.filter((p) => p.status === 'BLOCKED').length,
    outOfStockCount: products.filter((p) => p.status === 'OUT_OF_STOCK' || (p.stockQuantity ?? p.inventoryCount ?? 0) <= 0).length,
    lowStockCount: products.filter((p) => {
      const qty = p.stockQuantity ?? p.inventoryCount ?? 0;
      return qty > 0 && qty <= (p.lowStockThreshold ?? 5);
    }).length,
    inventoryValueInr: products.reduce((n, p) => n + (p.stockQuantity ?? p.inventoryCount ?? 0) * (p.costPrice || Math.round((p.basePrice || 0) * 0.42)), 0),
    updatedAt: products.reduce((latest: string | undefined, p) => (!latest || (p.updatedAt || '') > latest ? p.updatedAt : latest), undefined),
  }));
}

export function resolvePublishedStoreSlug(storeId?: string): string {
  const raw = String(storeId || '').trim();
  if (!raw || raw === 'store_artisan_01') return 'artisancrafts';
  const stripped = raw.replace(/^store_/, '');
  const candidateDirs = [raw, stripped];
  for (const slug of candidateDirs) {
    if (slug && fs.existsSync(path.resolve(process.cwd(), 'published', slug, 'data', 'products.json'))) {
      return slug;
    }
  }
  return stripped || 'artisancrafts';
}

export interface CatalogProduct {
  id: string;
  storeId: string;
  title: string;
  slug?: string;
  handle?: string;
  subtitle?: string;
  description: string;
  category: string;
  tags: string[];
  hsnCode?: string;
  gstRate?: number;
  images: string[];
  coverImageUrl?: string;
  imageDetails?: Array<{
    url: string;
    isCover: boolean;
    storageType: 'local_disk' | 'supabase_storage' | 'external';
    originalUrl?: string;
    alt?: string;
  }>;
  videoUrl?: string;
  videoAspectRatio?: string;
  basePrice: number;
  baseMrp: number;
  costPrice?: number;
  marginPercent?: number;
  variants?: any[];
  sku?: string;
  barcode?: string;
  stockQuantity?: number;
  inventoryCount?: number;
  lowStockThreshold?: number;
  status?: 'ACTIVE' | 'BLOCKED' | 'DRAFT' | 'OUT_OF_STOCK';
  isGiTagged?: boolean;
  isCodAvailable?: boolean;
  rating?: number;
  reviewCount?: number;
  specifications?: Record<string, string>;
  compactSpecifications?: Record<string, string>;
  manufacturingInfo?: Record<string, string>;
  warrantyInfo?: Record<string, string>;
  brand?: string;
  manufacturer?: string;
  packer?: string;
  importer?: string;
  material?: string;
  dimensions?: string;
  weight?: string;
  craftTechnique?: string;
  origin?: string;
  giTagStatus?: string;
  artisanGuild?: string;
  careInstructions?: string;
  certifiedPurity?: string;
  warranty?: string;
  warrantyDetails?: string;
  returnPolicy?: string;
  dispatchTime?: string;
  deliveryTime?: string;
  supportPhone?: string;
  supportEmail?: string;
  supportWhatsapp?: string;
  supportHours?: string;
  supportInfo?: { phone?: string; whatsapp?: string; email?: string; hours?: string };
  storeAssuredTag?: string;
  materialIcon?: string;
  weightGrams?: number;
  dimensionsCm?: { length: number; width: number; height: number };
  isHotSelling?: boolean;
  isPopular?: boolean;
  viewCount?: number;
  orderCount?: number;
  totalRevenueInr?: number;
  cartAbandonmentCount?: number;
  rtoCount?: number;
  rtoRate?: number;
  complaintCount?: number;
  complaintReasons?: string[];
  inventoryTurnoverDays?: number;
  importedFrom?: string;
  sourceUrl?: string;
  sourceDomain?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CatalogSummary {
  totalProducts: number;
  activeProducts: number;
  blockedProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  hotSellingCount: number;
  popularCount: number;
  cartAbandonedCount: number;
  highRtoCount: number;
  complaintCount: number;
  totalInventoryValuationInr: number;
  avgMarginPercent: number;
  totalViews: number;
  totalUnitsSold: number;
  avgRating: number;
}

/**
 * Normalizes product images ensuring:
 * 1. Valid URLs only and deduplication
 * 2. Designated cover photo (default first photo) is moved strictly to index 0 of images[]
 * 3. Builds cohesive imageDetails[] with isCover: true for index 0 and false for the rest
 */
export function normalizeProductImages(
  images: string[] = [],
  coverUrl?: string,
  existingDetails: Array<{ url: string; isCover: boolean; storageType?: any; originalUrl?: string; alt?: string }> = []
): {
  images: string[];
  coverImageUrl: string;
  imageDetails: Array<{ url: string; isCover: boolean; storageType: 'local_disk' | 'supabase_storage' | 'external'; originalUrl?: string; alt?: string }>;
} {
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const raw of images) {
    if (typeof raw === 'string') {
      const u = raw.trim();
      if (u && !seen.has(u)) {
        seen.add(u);
        cleaned.push(u);
      }
    }
  }

  if (cleaned.length === 0) {
    if (coverUrl && typeof coverUrl === 'string' && coverUrl.trim()) {
      const u = coverUrl.trim();
      return {
        images: [u],
        coverImageUrl: u,
        imageDetails: [{ url: u, isCover: true, storageType: u.includes('/uploads/') ? 'local_disk' : (u.includes('supabase.co') ? 'supabase_storage' : 'external') }],
      };
    }
    return { images: [], coverImageUrl: '', imageDetails: [] };
  }

  let chosenCover = '';
  if (coverUrl && cleaned.includes(coverUrl.trim())) {
    chosenCover = coverUrl.trim();
  } else {
    const existingCoverDetail = existingDetails.find((d) => d && d.isCover && cleaned.includes(d.url));
    if (existingCoverDetail) {
      chosenCover = existingCoverDetail.url;
    } else {
      chosenCover = cleaned[0];
    }
  }

  // Rearrange images: chosenCover is strictly first at index 0
  const reorderedImages = [chosenCover, ...cleaned.filter((u) => u !== chosenCover)];

  const detailMap = new Map<string, any>();
  for (const d of existingDetails) {
    if (d && d.url) detailMap.set(d.url, d);
  }

  const imageDetails = reorderedImages.map((url) => {
    const existing = detailMap.get(url);
    const storageType: 'local_disk' | 'supabase_storage' | 'external' =
      existing?.storageType ||
      (url.includes('/uploads/') ? 'local_disk' : (url.includes('supabase.co') ? 'supabase_storage' : 'external'));

    return {
      url,
      isCover: url === chosenCover,
      storageType,
      originalUrl: existing?.originalUrl,
      ...(existing?.alt ? { alt: existing.alt } : {}),
    };
  });

  return {
    images: reorderedImages,
    coverImageUrl: chosenCover,
    imageDetails,
  };
}

const DB_JSON_PATH = path.resolve(process.cwd(), 'data', 'db.json');

/**
 * Reads all products from data/db.json
 */
export function readDbJsonProducts(): CatalogProduct[] {
  try {
    if (fs.existsSync(DB_JSON_PATH)) {
      const raw = fs.readFileSync(DB_JSON_PATH, 'utf8');
      const data = JSON.parse(raw);
      if (Array.isArray(data.products)) {
        return data.products.map((p: CatalogProduct) => {
          const profile = normalizeProductSpecificationProfile(p);
          return {
            ...p,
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
            warrantyClaimUrl: profile.warrantyClaimUrl,
            returnPolicy: profile.returnPolicy,
            dispatchTime: profile.dispatchTime,
            deliveryTime: profile.deliveryTime,
            careInstructions: profile.careInstructions,
            supportPhone: profile.supportPhone,
            supportEmail: profile.supportEmail,
            supportWhatsapp: profile.supportWhatsapp,
            supportHours: profile.supportHours,
            hsnCode: profile.hsnCode,
            gstRate: profile.gstRate,
            manualUrl: profile.manualUrl,
            complianceInfo: profile.complianceInfo,
            storeAssuredTag: profile.storeAssuredTag,
            subtitle: profile.subtitle,
            videoUrl: profile.videoUrl,
            videoAspectRatio: profile.videoAspectRatio,
            isCodAvailable: profile.isCodAvailable,
            specifications: profile.specifications,
            compactSpecifications: profile.compactSpecifications,
            manufacturingInfo: profile.manufacturingInfo,
            warrantyInfo: profile.warrantyInfo,
            supportInfo: profile.supportInfo,
            tabAvailability: profile.tabAvailability,
          };
        });
      }
    }
  } catch (err: any) {
    console.warn('[readDbJsonProducts] Error reading db.json:', err.message);
  }
  return [];
}

/**
 * Writes updated products to data/db.json
 */
export function writeDbJsonProducts(products: CatalogProduct[]): void {
  try {
    let data: any = {};
    if (fs.existsSync(DB_JSON_PATH)) {
      const raw = fs.readFileSync(DB_JSON_PATH, 'utf8');
      try {
        data = JSON.parse(raw);
      } catch {
        // Never overwrite a corrupt/unparseable db.json with a products-only
        // shell; leave the file untouched so other collections survive.
        console.error('[writeDbJsonProducts] db.json is unparseable; refusing to overwrite it.');
        return;
      }
    }
    data.products = products;
    fs.writeFileSync(DB_JSON_PATH, JSON.stringify(data, null, 2), 'utf8');
    // Keep in-memory Database singleton synced immediately so Collections always reflect disk updates
    try {
      const { db } = require('../../src/db/database');
      if (db && Array.isArray(db.products)) {
        db.products = products;
      }
    } catch {}
  } catch (err: any) {
    console.error('[writeDbJsonProducts] Error writing db.json:', err.message);
  }
}

/**
 * Computes catalog summary metrics
 */
export function computeCatalogSummary(products: CatalogProduct[]): CatalogSummary {
  const total = products.length;
  const active = products.filter((p) => p.status === 'ACTIVE' || !p.status).length;
  const blocked = products.filter((p) => p.status === 'BLOCKED').length;
  const outOfStock = products.filter((p) => (p.stockQuantity || 0) === 0).length;
  const lowStock = products.filter(
    (p) => (p.stockQuantity || 0) <= (p.lowStockThreshold || 5) && p.status !== 'BLOCKED'
  ).length;
  const hotSelling = products.filter((p) => p.isHotSelling === true).length;
  const popular = products.filter((p) => p.isPopular === true).length;
  const cartAbandoned = products.filter((p) => (p.cartAbandonmentCount || 0) >= 25).length;
  const highRto = products.filter((p) => (p.rtoRate || 0) >= 18.0).length;
  const complained = products.filter((p) => (p.complaintCount || 0) >= 6).length;

  const totalValuation = products.reduce((acc, p) => {
    const cost = p.costPrice || Math.round(p.basePrice * 0.45);
    return acc + cost * (p.stockQuantity || 0);
  }, 0);

  const avgMargin =
    total > 0
      ? Math.round((products.reduce((acc, p) => acc + (p.marginPercent || 50), 0) / total) * 10) / 10
      : 50.0;

  const totalViews = products.reduce((acc, p) => acc + (p.viewCount || 0), 0);
  const totalUnitsSold = products.reduce((acc, p) => acc + (p.orderCount || 0), 0);
  const avgRating =
    total > 0
      ? Math.round((products.reduce((acc, p) => acc + (p.rating || 4.5), 0) / total) * 10) / 10
      : 4.8;

  return {
    totalProducts: total,
    activeProducts: active,
    blockedProducts: blocked,
    lowStockCount: lowStock,
    outOfStockCount: outOfStock,
    hotSellingCount: hotSelling,
    popularCount: popular,
    cartAbandonedCount: cartAbandoned,
    highRtoCount: highRto,
    complaintCount: complained,
    totalInventoryValuationInr: totalValuation,
    avgMarginPercent: avgMargin,
    totalViews,
    totalUnitsSold,
    avgRating,
  };
}

/**
 * Returns dynamic material glyph, emoji, and refined label for artisan crafts
 */
export function getMaterialMeta(material: string = '', category: string = ''): { emoji: string; icon: string; label: string } {
  const combined = `${material} ${category}`.toLowerCase();
  if (combined.includes('brass') || combined.includes('bronze') || combined.includes('bell') || combined.includes('metal') || combined.includes('copper')) {
    return { emoji: '🪙', icon: 'toll', label: 'Solid Virgin Cast Brass' };
  }
  if (combined.includes('silk') || combined.includes('saree') || combined.includes('handloom') || combined.includes('textile') || combined.includes('cotton') || combined.includes('zari')) {
    return { emoji: '🧵', icon: 'texture', label: '100% Pure Mulberry Silk' };
  }
  if (combined.includes('clay') || combined.includes('terracotta') || combined.includes('pottery') || combined.includes('ceramic') || combined.includes('vase')) {
    return { emoji: '🏺', icon: 'potted_plant', label: 'Natural River Terracotta' };
  }
  if (combined.includes('wood') || combined.includes('sheesham') || combined.includes('teak') || combined.includes('carving')) {
    return { emoji: '🪵', icon: 'forest', label: 'Seasoned Sheesham Wood' };
  }
  if (combined.includes('marble') || combined.includes('stone') || combined.includes('inlay')) {
    return { emoji: '🏛️', icon: 'diamond', label: 'Pietra Dura Inlay Stone' };
  }
  if (combined.includes('silver') || combined.includes('jewelry') || combined.includes('jewellery') || combined.includes('kundan') || combined.includes('filigree')) {
    return { emoji: '✨', icon: 'award_star', label: '92.5 Sterling Silver' };
  }
  return { emoji: '✨', icon: 'verified', label: material ? String(material).trim() : '' };
}

/**
 * Sync a product to Supabase PostgreSQL table public.products
 */
export async function syncProductToSupabase(p: CatalogProduct): Promise<boolean> {
  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return false;
  if (!isSupabaseConfigured() || !supabaseAdmin) return false;

  const rawStoreId = normalizeTenantStoreId(p.storeId, 'artisancrafts');
  const safeStoreId = rawStoreId === 'artisancrafts' ? 'store_artisan_01' : rawStoreId;
  const profile = normalizeProductSpecificationProfile(p);
  const matMeta = getMaterialMeta(profile.material || p.material, p.category);

  // Ensure tenant store record exists in Supabase public.stores before product FK upsert
  try {
    await supabaseAdmin
      .from('stores')
      .upsert(
        { id: safeStoreId, name: safeStoreId, slug: rawStoreId === 'artisancrafts' ? 'artisancrafts' : safeStoreId },
        { onConflict: 'id', ignoreDuplicates: true }
      );
  } catch {}

  const coreSpecRow = {
    id: p.id,
    store_id: safeStoreId,
    title: p.title,
    sku: profile.sku,
    base_price: p.basePrice || 0,
    base_mrp: p.baseMrp || null,
    stock_quantity: p.stockQuantity ?? 0,
    low_stock_threshold: p.lowStockThreshold ?? 5,
    category: p.category || 'General',
    tags: Array.isArray(p.tags) ? p.tags : [],
    images: Array.isArray(p.images) ? p.images : [],
    cover_image_url: p.coverImageUrl || (p.images && p.images[0]) || null,
    video_url: profile.videoUrl || null,
    video_aspect_ratio: profile.videoAspectRatio || '16:9',
    status: p.status || 'ACTIVE',
    rto_count: p.rtoCount || 0,
    units_sold: p.orderCount || 0,
    description: p.description || '',
    specifications: profile.specifications || {},
    is_cod_available: profile.isCodAvailable,
    warranty: profile.warranty || null,
    return_policy: profile.returnPolicy || null,
    dispatch_time: profile.dispatchTime || null,
    delivery_time: profile.deliveryTime || null,
    store_assured_tag: profile.storeAssuredTag || null,
    material: profile.material || null,
    craft_technique: profile.craftTechnique || null,
    origin: profile.origin || null,
    gi_tag_status: profile.giTagStatus || null,
    artisan_guild: profile.artisanGuild || null,
    care_instructions: profile.careInstructions || null,
    material_icon: p.materialIcon || matMeta.emoji,
    certified_purity: profile.certifiedPurity || null,
  };

  const fullRow = {
    ...coreSpecRow,
    brand: profile.brand || null,
    manufacturer: profile.manufacturer || null,
    packer: profile.packer || null,
    importer: profile.importer || null,
    dimensions: profile.dimensions || null,
    weight: profile.weight || null,
    warranty_details: profile.warrantyDetails || null,
    support_phone: profile.supportPhone || null,
    support_email: profile.supportEmail || null,
    support_whatsapp: profile.supportWhatsapp || null,
    support_hours: profile.supportHours || null,
    cost_price: p.costPrice || null,
    margin_percent: p.marginPercent || null,
    hsn_code: p.hsnCode || null,
    gst_rate: p.gstRate || null,
    source_url: p.sourceUrl || null,
    source_domain: p.sourceDomain || null,
    imported_from: p.importedFrom || null,
    variants: p.variants || [],
    image_details: p.imageDetails || [],
    weight_grams: p.weightGrams || null,
    dimensions_cm: p.dimensionsCm || {},
    updated_at: new Date().toISOString(),
  };

  try {
    const { error } = await supabaseAdmin.from('products').upsert(fullRow, { onConflict: 'id' });
    if (!error) return true;

    // Fallback 1: Schema with base Supabase table columns (includes specifications JSONB & shipping/material fields)
    const { error: coreErr } = await supabaseAdmin.from('products').upsert(coreSpecRow, { onConflict: 'id' });
    if (!coreErr) return true;

    // Fallback 2: Exact live base columns (no cover_image_url / extended cols)
    const minimalRow = {
      id: p.id,
      store_id: safeStoreId,
      title: p.title,
      sku: profile.sku,
      base_price: p.basePrice || 0,
      base_mrp: p.baseMrp || null,
      stock_quantity: p.stockQuantity ?? 0,
      low_stock_threshold: p.lowStockThreshold ?? 5,
      category: p.category || 'General',
      tags: Array.isArray(p.tags) ? p.tags : [],
      images: Array.isArray(p.images) ? p.images : [],
      video_url: profile.videoUrl || null,
      status: p.status || 'ACTIVE',
      rto_count: p.rtoCount || 0,
      units_sold: p.orderCount || 0,
    };
    const { error: fbErr } = await supabaseAdmin.from('products').upsert(minimalRow, { onConflict: 'id' });
    if (fbErr) console.warn('[syncProductToSupabase] minimalRow warning:', fbErr.message);
    return !fbErr;
  } catch (err: any) {
    console.warn('[syncProductToSupabase] Warning:', err?.message);
    return false;
  }
}

/**
 * Sync a product to Prisma SQLite and published store data
 */
export async function syncProductToPrismaAndPublished(p: CatalogProduct): Promise<void> {
  // 1. Prisma SQLite Sync
  try {
    const priceInPaise = Math.round((p.basePrice || 0) * 100);
    const comparePriceInPaise = p.baseMrp ? Math.round(p.baseMrp * 100) : null;
    const baseSlug = p.slug || p.handle || p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const slug = `${baseSlug}-${p.id.slice(-6).toLowerCase()}`;

    const safeStoreId = normalizeTenantStoreId(p.storeId, 'artisancrafts');
    await prisma.product.upsert({
      where: { id: p.id },
      update: {
        storeId: safeStoreId,
        name: p.title,
        slug,
        description: p.description || p.title,
        price: priceInPaise,
        comparePrice: comparePriceInPaise,
        category: p.category,
        images: JSON.stringify(p.images || []),
        tags: JSON.stringify(p.tags || []),
        active: p.status !== 'BLOCKED',
      },
      create: {
        id: p.id,
        storeId: safeStoreId,
        name: p.title,
        slug,
        description: p.description || p.title,
        price: priceInPaise,
        comparePrice: comparePriceInPaise,
        category: p.category,
        images: JSON.stringify(p.images || []),
        tags: JSON.stringify(p.tags || []),
        featured: p.isHotSelling || false,
        active: p.status !== 'BLOCKED',
      },
    });

    const sku = p.sku || `SKU-${p.id}`;
    const stockQty = p.stockQuantity ?? 20;
    const lowThreshold = p.lowStockThreshold ?? 5;
    const stockStatus = stockQty <= 0 ? 'out_of_stock' : stockQty <= lowThreshold ? 'low_stock' : 'in_stock';

    // Clear any conflicting inventory item by productId or SKU before re-linking
    await prisma.inventoryItem.deleteMany({
      where: {
        OR: [
          { productId: p.id },
          { sku },
        ],
      },
    }).catch(() => {});

    await prisma.inventoryItem.create({
      data: {
        productId: p.id,
        sku,
        stockQuantity: stockQty,
        stockStatus,
        lowStockThreshold: lowThreshold,
      },
    });
  } catch (err: any) {
    console.warn('[syncProductToPrismaAndPublished] Prisma sync notice:', err.message);
  }

  // 2. Published Storefront File Sync across active & existing published stores
  try {
    const pubBaseDir = path.resolve(process.cwd(), 'published');
    const resolvedSlug = resolvePublishedStoreSlug(p.storeId);
    const targetDirs = new Set<string>([resolvedSlug]);

    // Discover active blueprint store and all published storefronts so latest products appear everywhere
    try {
      const { blueprintStorage } = await import('./blueprint-storage');
      const loadedBp = await blueprintStorage.load().catch(() => null);
      if (loadedBp?.success && loadedBp.data?.blueprint?.store?.slug) {
        targetDirs.add(loadedBp.data.blueprint.store.slug);
      }
    } catch {}

    if (fs.existsSync(pubBaseDir)) {
      for (const entry of fs.readdirSync(pubBaseDir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const pJson = path.join(pubBaseDir, entry.name, 'data', 'products.json');
          const pHtml = path.join(pubBaseDir, entry.name, 'index.html');
          if (fs.existsSync(pJson) && fs.existsSync(pHtml)) {
            targetDirs.add(entry.name);
          }
        }
      }
    }

    const priceRupees = Number(p.basePrice) || 0;
    const comparePriceRupees = p.baseMrp && Number(p.baseMrp) > priceRupees
      ? Number(p.baseMrp)
      : Math.round((priceRupees * 1.35) / 50) * 50;

    const priceInPaise = Math.round(priceRupees * 100);
    const comparePriceInPaise = comparePriceRupees ? Math.round(comparePriceRupees * 100) : null;

    const profile = normalizeProductSpecificationProfile(p);
    const matMeta = getMaterialMeta(profile.material || p.material, p.category);
    const materialIcon = p.materialIcon || matMeta.emoji;

    const pubItem: Record<string, any> = {
      id: p.id,
      name: p.title,
      title: p.title,
      slug: p.slug || p.handle || p.id,
      subtitle: profile.subtitle,
      description: p.description,
      price: priceInPaise,
      basePrice: priceRupees,
      comparePrice: comparePriceInPaise,
      baseMrp: comparePriceRupees,
      currency: 'INR',
      category: p.category,
      tags: p.tags,
      featured: p.isHotSelling || true,
      images: Array.isArray(p.images) && p.images.length > 0 ? p.images : ['https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1000'],
      coverImageUrl: p.coverImageUrl || (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1000',
      imageDetails: p.imageDetails || [],
      videoUrl: profile.videoUrl,
      videoAspectRatio: profile.videoAspectRatio,
      stockStatus: (p.stockQuantity ?? 0) <= 0 ? 'out_of_stock' : 'in_stock',
      stockQuantity: p.stockQuantity ?? 20,
      sku: profile.sku,
      brand: profile.brand,
      manufacturer: profile.manufacturer,
      packer: profile.packer,
      importer: profile.importer,
      specifications: profile.specifications,
      compactSpecifications: profile.compactSpecifications,
      manufacturingInfo: profile.manufacturingInfo,
      warrantyInfo: profile.warrantyInfo,
      material: profile.material,
      dimensions: profile.dimensions,
      weight: profile.weight,
      origin: profile.origin,
      craftTechnique: profile.craftTechnique,
      warranty: profile.warranty,
      warrantyDetails: profile.warrantyDetails,
      returnPolicy: profile.returnPolicy,
      supportPhone: profile.supportPhone,
      supportEmail: profile.supportEmail,
      supportWhatsapp: profile.supportWhatsapp,
      supportHours: profile.supportHours,
      supportInfo: profile.supportInfo,
      isCodAvailable: profile.isCodAvailable,
      isGiTagged: Boolean(p.isGiTagged),
      dispatchTime: profile.dispatchTime,
      deliveryTime: profile.deliveryTime,
      storeAssuredTag: profile.storeAssuredTag,
      materialIcon,
      giTagStatus: profile.giTagStatus,
      artisanGuild: profile.artisanGuild,
      careInstructions: profile.careInstructions,
      certifiedPurity: profile.certifiedPurity,
      hsnCode: p.hsnCode,
      gstRate: p.gstRate,
      importedFrom: p.importedFrom || 'SELLER_MANUAL',
      sourceUrl: p.sourceUrl,
      sourceDomain: p.sourceDomain,
      createdAt: p.createdAt || new Date().toISOString(),
      updatedAt: p.updatedAt || new Date().toISOString(),
    };

    for (const dirSlug of targetDirs) {
      if (!isTenantMatch(dirSlug, p.storeId)) continue;
      const storeDir = path.resolve(pubBaseDir, dirSlug);
      if (!fs.existsSync(storeDir)) continue;
      const pubDataDir = path.join(storeDir, 'data');
      const pubProductsPath = path.join(pubDataDir, 'products.json');
      try {
        if (!fs.existsSync(pubDataDir)) fs.mkdirSync(pubDataDir, { recursive: true });
        let storeProducts: any[] = [];
        if (fs.existsSync(pubProductsPath)) {
          const parsed = JSON.parse(fs.readFileSync(pubProductsPath, 'utf8'));
          storeProducts = Array.isArray(parsed) ? parsed : [];
        }
        const filtered = storeProducts.filter((x) => x && x.id !== p.id && x.slug !== p.slug);
        filtered.unshift(pubItem);
        fs.writeFileSync(pubProductsPath, JSON.stringify(filtered, null, 2), 'utf8');
      } catch {}
    }

    // 2b. Auto-silently re-evaluate Smart Collections & update published collections.json + Supabase
    try {
      const { CollectionService } = await import('../../src/services/collectionService');
      CollectionService.syncStoreCollectionsSnapshot(p.storeId);
    } catch (err: any) {
      console.warn('[syncProductToPrismaAndPublished] Collection re-evaluation warning:', err?.message);
    }

    // 3. Non-blocking background HTML rebuild so storefront static shells also update without slowing API response
    void (async () => {
      try {
        const { createDataSnapshot } = await import('../generator/data-snapshot');
        const { generateAllHtmlPages } = await import('../generator/html');
        const { blueprintStorage } = await import('./blueprint-storage');
        const { sampleStoreBlueprint } = await import('./sample-blueprint');

        const activeLoaded = await blueprintStorage.load({ storeId: resolvedSlug }).catch(() => null);
        const prioritySlugs = new Set<string>([resolvedSlug]);

        for (const sSlug of prioritySlugs) {
          const storeDir = path.resolve(pubBaseDir, sSlug);
          if (!fs.existsSync(storeDir)) continue;
          const bpPath = path.resolve(process.cwd(), 'data', 'blueprints', `${sSlug}.json`);
          let bpToUse: any = fs.existsSync(bpPath) ? JSON.parse(fs.readFileSync(bpPath, 'utf8')) : null;
          if (!bpToUse && activeLoaded?.success && activeLoaded.data?.blueprint?.store?.slug === sSlug) {
            bpToUse = activeLoaded.data.blueprint;
          }
          if (!bpToUse && sSlug === 'artisancrafts') {
            bpToUse = sampleStoreBlueprint;
          }
          if (bpToUse) {
            const snapshot = await createDataSnapshot(bpToUse);
            await generateAllHtmlPages(storeDir, bpToUse, snapshot);
          }
        }
      } catch {}
    })();
  } catch (pubErr: any) {
    console.warn('[syncProductToPrismaAndPublished] Published store sync notice:', pubErr.message);
  }
  notifyCatalogChange(p.storeId);
}

/**
 * Get catalog products with multi-tab filtering, search, and sorting
 */
export function getCatalogProducts(options: {
  storeId?: string;
  tab?: string;
  category?: string;
  status?: string;
  search?: string;
  sort?: string;
  page?: number;
  limit?: number;
}) {
  const storeId = options.storeId || 'store_artisan_01';
  let products = readDbJsonProducts().filter((p) =>
    storeId === 'ALL' ? true : isTenantMatch(p.storeId, storeId)
  );
  const summary = computeCatalogSummary(products);

  // Tab Filtering
  const tab = (options.tab || 'ALL').toUpperCase();
  if (tab === 'HOT_SELLING') {
    products = products.filter((p) => p.isHotSelling === true);
  } else if (tab === 'POPULAR') {
    products = products.filter((p) => p.isPopular === true);
  } else if (tab === 'MAX_RTO') {
    products = products.filter((p) => (p.rtoRate || 0) >= 18.0);
  } else if (tab === 'CART_ABANDONED') {
    products = products.filter((p) => (p.cartAbandonmentCount || 0) >= 25);
  } else if (tab === 'COMPLAINED') {
    products = products.filter((p) => (p.complaintCount || 0) >= 6);
  } else if (tab === 'LOW_STOCK') {
    products = products.filter(
      (p) => (p.stockQuantity || 0) <= (p.lowStockThreshold || 5) && p.status !== 'BLOCKED'
    );
  } else if (tab === 'BLOCKED') {
    products = products.filter((p) => p.status === 'BLOCKED');
  }

  // Category Filtering
  const category = options.category;
  if (category && category !== 'ALL') {
    products = products.filter((p) => p.category.toLowerCase().includes(category.toLowerCase()));
  }

  // Status Filtering
  const status = options.status;
  if (status && status !== 'ALL') {
    products = products.filter((p) => p.status === status);
  }

  // Search Filter
  const search = (options.search || '').toLowerCase().trim();
  if (search) {
    products = products.filter(
      (p) =>
        p.title.toLowerCase().includes(search) ||
        (p.sku && p.sku.toLowerCase().includes(search)) ||
        p.category.toLowerCase().includes(search) ||
        (p.tags && p.tags.some((t) => t.toLowerCase().includes(search))) ||
        (p.hsnCode && p.hsnCode.includes(search)) ||
        (p.description && p.description.toLowerCase().includes(search))
    );
  }

  // Sorting
  const sort = options.sort || 'sales_desc';
  if (sort === 'sales_desc') {
    products.sort((a, b) => (b.orderCount || 0) - (a.orderCount || 0));
  } else if (sort === 'views_desc') {
    products.sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0));
  } else if (sort === 'rto_desc') {
    products.sort((a, b) => (b.rtoRate || 0) - (a.rtoRate || 0));
  } else if (sort === 'abandoned_desc') {
    products.sort((a, b) => (b.cartAbandonmentCount || 0) - (a.cartAbandonmentCount || 0));
  } else if (sort === 'complaints_desc') {
    products.sort((a, b) => (b.complaintCount || 0) - (a.complaintCount || 0));
  } else if (sort === 'price_desc') {
    products.sort((a, b) => b.basePrice - a.basePrice);
  } else if (sort === 'price_asc') {
    products.sort((a, b) => a.basePrice - b.basePrice);
  } else if (sort === 'stock_asc') {
    products.sort((a, b) => (a.stockQuantity || 0) - (b.stockQuantity || 0));
  } else if (sort === 'name_asc') {
    products.sort((a, b) => a.title.localeCompare(b.title));
  }

  const totalFiltered = products.length;
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(200, Math.max(1, options.limit || 50));
  const startIndex = (page - 1) * limit;
  const pagedProducts = products.slice(startIndex, startIndex + limit);

  return {
    storeId,
    count: totalFiltered,
    total: readDbJsonProducts().length,
    summary,
    products: pagedProducts,
    pagination: {
      page,
      limit,
      totalItems: totalFiltered,
      totalPages: Math.ceil(totalFiltered / limit),
      hasNext: startIndex + limit < totalFiltered,
      hasPrev: page > 1,
    },
  };
}

/**
 * Converts base64 data URIs in product media to real persisted files in Supabase Storage & local uploads,
 * so no raw base64 blob is persisted in DB and uploaded product images always appear in Builder Gallery.
 */
async function persistCatalogMediaList(
  urls: string[] = [],
  storeId: string = 'store_artisan_01'
): Promise<string[]> {
  const persisted: string[] = [];
  for (let i = 0; i < urls.length; i++) {
    const raw = String(urls[i] || '').trim();
    if (!raw) continue;

    const match = raw.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (match) {
      try {
        const mimeType = match[1];
        const buffer = Buffer.from(match[2], 'base64');
        const ext = mimeType.includes('png') ? '.png' : mimeType.includes('webp') ? '.webp' : mimeType.includes('svg') ? '.svg' : '.jpg';
        const uploadRes = await uploadStoreMedia({
          storeId,
          assetType: 'products',
          fileName: `product_${Date.now()}_${i}${ext}`,
          fileBuffer: buffer,
          mimeType,
        });
        if (uploadRes.success && (uploadRes.publicUrl || uploadRes.url)) {
          persisted.push(uploadRes.publicUrl || uploadRes.url!);
          continue;
        }
      } catch {}
    }

    persisted.push(raw);
  }
  return persisted;
}

/**
 * Save / Create a new product in the catalog
 */
export async function saveCatalogProduct(
  payload: Partial<CatalogProduct>,
  storeId: string = 'store_artisan_01'
): Promise<CatalogProduct> {
  const allProducts = readDbJsonProducts();
  const targetStoreId = payload.storeId || storeId;

  const id = payload.id || `prod_${Date.now().toString(36)}`;
  const title = payload.title || 'Untitled Product';

  // SKU uniqueness within the store (explicit SKUs only; auto SKUs are id-derived).
  const requestedSku = String(payload.sku || '').trim();
  if (requestedSku) {
    const clash = allProducts.find(
      (p) => p.id !== id && isTenantMatch(p.storeId, targetStoreId) && String(p.sku || '').trim().toLowerCase() === requestedSku.toLowerCase()
    );
    if (clash) throw new Error(`SKU "${requestedSku}" already exists in this store (product "${clash.title}").`);
  }
  const slug =
    payload.slug ||
    payload.handle ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const rawBasePrice = Number(payload.basePrice);
  const basePrice = Number.isFinite(rawBasePrice) && rawBasePrice > 0 ? rawBasePrice : 2499;
  const rawBaseMrp = Number(payload.baseMrp);
  const baseMrp = Number.isFinite(rawBaseMrp) && rawBaseMrp > 0 ? rawBaseMrp : Math.round(basePrice * 1.4);
  const costPrice = payload.costPrice || Math.round(basePrice * 0.42);
  const marginPercent =
    payload.marginPercent || Math.round(((basePrice - costPrice) / basePrice) * 1000) / 10;

  const rawImagesInput = Array.isArray(payload.images)
    ? payload.images
    : payload.coverImageUrl
    ? [payload.coverImageUrl]
    : ['https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80'];

  let rawImages = await persistCatalogMediaList(rawImagesInput, targetStoreId);
  if ((payload as any).autoMirrorImages === true) {
    const externalToMirror = rawImages.filter(
      (u) => typeof u === 'string' && u.startsWith('http') && !u.includes('supabase.co/storage/')
    );
    if (externalToMirror.length > 0) {
      try {
        const { mirrorProductImagesToSupabase } = await import('../scraper/product-extractor');
        const mirrored = await mirrorProductImagesToSupabase(rawImages, targetStoreId);
        if (Array.isArray(mirrored) && mirrored.length > 0) {
          rawImages = mirrored.map((m) => m.url);
        }
      } catch {}
    }
  }
  const resolvedCoverList = payload.coverImageUrl
    ? await persistCatalogMediaList([payload.coverImageUrl], targetStoreId)
    : [];
  const resolvedCover = resolvedCoverList[0] || undefined;

  let resolvedVideoUrl = payload.videoUrl || undefined;
  if (resolvedVideoUrl && resolvedVideoUrl.startsWith('data:video/')) {
    const vidMatch = resolvedVideoUrl.match(/^data:(video\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (vidMatch) {
      try {
        const mimeType = vidMatch[1];
        const buffer = Buffer.from(vidMatch[2], 'base64');
        const ext = mimeType.includes('webm') ? '.webm' : '.mp4';
        const vidUpload = await uploadStoreMedia({
          storeId: targetStoreId,
          assetType: 'videos',
          fileName: `product_video_${Date.now()}${ext}`,
          fileBuffer: buffer,
          mimeType,
        });
        if (vidUpload.success && (vidUpload.publicUrl || vidUpload.url)) {
          resolvedVideoUrl = vidUpload.publicUrl || vidUpload.url;
        }
      } catch {}
    }
  }

  const normalizedMedia = normalizeProductImages(
    rawImages,
    resolvedCover,
    payload.imageDetails || []
  );

  const targetCategory = payload.category || 'Heritage Crafts & Decor';
  const complianceDefaults = getCategoryComplianceDefaults(targetCategory);
  const rawHsn = String(payload.hsnCode || '').trim();
  const parsedGstFromHsn = /(\d+)\s*%/.exec(rawHsn);
  const resolvedHsn = rawHsn ? rawHsn.split(' ')[0] : complianceDefaults.hsnCode;
  const resolvedGst = Number(payload.gstRate) || (parsedGstFromHsn ? Number(parsedGstFromHsn[1]) : complianceDefaults.gstRate);

  const normalizedProfile = normalizeProductSpecificationProfile({
    ...payload,
    id,
    title,
    category: targetCategory,
    videoUrl: resolvedVideoUrl,
    sku: payload.sku || `SKU-${id.slice(-6).toUpperCase()}`,
  });

  const newProduct: CatalogProduct = {
    id,
    storeId: targetStoreId,
    title,
    slug,
    handle: slug,
    subtitle: normalizedProfile.subtitle,
    description: payload.description || `${title}`,
    category: targetCategory,
    tags: (() => {
      const base = Array.isArray(payload.tags) ? [...payload.tags] : ['Store Catalog'];
      if ((payload as any).excludeFromHome !== true && !base.some((t) => t.toLowerCase() === 'frontpage')) {
        base.push('frontpage');
      }
      return base;
    })(),
    hsnCode: resolvedHsn,
    gstRate: resolvedGst,
    images: normalizedMedia.images,
    coverImageUrl: normalizedMedia.coverImageUrl,
    imageDetails: normalizedMedia.imageDetails,
    videoUrl: normalizedProfile.videoUrl,
    videoAspectRatio: normalizedProfile.videoAspectRatio,
    basePrice,
    baseMrp,
    costPrice,
    marginPercent,
    variants: payload.variants || [],
    sku: normalizedProfile.sku,
    brand: normalizedProfile.brand,
    stockQuantity: payload.stockQuantity !== undefined ? Math.max(0, Math.floor(Number(payload.stockQuantity) || 0)) : 20,
    inventoryCount: payload.stockQuantity !== undefined ? Math.max(0, Math.floor(Number(payload.stockQuantity) || 0)) : 20,
    lowStockThreshold: Math.max(0, Math.floor(Number(payload.lowStockThreshold) || 5)),
    status: payload.status || 'ACTIVE',
    isGiTagged: Boolean(payload.isGiTagged || (normalizedProfile.isHeritage && payload.giTagStatus)),
    isCodAvailable: normalizedProfile.isCodAvailable,
    rating: payload.rating || 4.85,
    reviewCount: payload.reviewCount || 8,
    specifications: normalizedProfile.specifications,
    compactSpecifications: normalizedProfile.compactSpecifications,
    manufacturingInfo: normalizedProfile.manufacturingInfo,
    warrantyInfo: normalizedProfile.warrantyInfo,
    manufacturer: normalizedProfile.manufacturer,
    packer: normalizedProfile.packer,
    importer: normalizedProfile.importer,
    material: normalizedProfile.material,
    dimensions: normalizedProfile.dimensions,
    weight: normalizedProfile.weight,
    craftTechnique: normalizedProfile.craftTechnique,
    origin: normalizedProfile.origin,
    giTagStatus: normalizedProfile.giTagStatus,
    artisanGuild: normalizedProfile.artisanGuild,
    careInstructions: normalizedProfile.careInstructions,
    certifiedPurity: normalizedProfile.certifiedPurity,
    warranty: normalizedProfile.warranty,
    warrantyDetails: normalizedProfile.warrantyDetails,
    returnPolicy: normalizedProfile.returnPolicy,
    supportPhone: normalizedProfile.supportPhone,
    supportEmail: normalizedProfile.supportEmail,
    supportWhatsapp: normalizedProfile.supportWhatsapp,
    supportHours: normalizedProfile.supportHours,
    supportInfo: normalizedProfile.supportInfo,
    dispatchTime: normalizedProfile.dispatchTime,
    deliveryTime: normalizedProfile.deliveryTime,
    storeAssuredTag: normalizedProfile.storeAssuredTag,
    materialIcon: payload.materialIcon || getMaterialMeta(normalizedProfile.material, targetCategory).emoji,
    weightGrams: payload.weightGrams,
    dimensionsCm: payload.dimensionsCm,
    isHotSelling: payload.isHotSelling || false,
    isPopular: payload.isPopular || false,
    viewCount: payload.viewCount || 15,
    orderCount: payload.orderCount || 0,
    totalRevenueInr: payload.totalRevenueInr || 0,
    cartAbandonmentCount: payload.cartAbandonmentCount || 0,
    rtoCount: payload.rtoCount || 0,
    rtoRate: payload.rtoRate || 0,
    complaintCount: payload.complaintCount || 0,
    sourceUrl: payload.sourceUrl,
    sourceDomain: payload.sourceDomain,
    importedFrom: payload.importedFrom || (payload.sourceUrl ? 'URL_IMPORT' : 'SELLER_MANUAL'),
    createdAt: payload.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Upsert into memory / db.json
  const existingIdx = allProducts.findIndex((p) => p.id === id);
  if (existingIdx !== -1) {
    allProducts[existingIdx] = { ...allProducts[existingIdx], ...newProduct };
  } else {
    allProducts.unshift(newProduct);
  }
  writeDbJsonProducts(allProducts);

  // Attach to any requested collection IDs cleanly
  try {
    const requestedColIds: string[] = Array.isArray((payload as any).collectionIds)
      ? (payload as any).collectionIds
      : [];
    if (requestedColIds.length > 0) {
      const { CollectionService } = require('../../src/services/collectionService');
      for (const colId of requestedColIds) {
        CollectionService.addProductsToCollection(String(colId), [id], targetStoreId);
      }
    }
  } catch {}

  // Await Prisma Inventory + Published Storefront + bounded Supabase sync so Inventory & Collections reflect immediately
  await Promise.allSettled([
    syncProductToPrismaAndPublished(newProduct).catch((e) => console.warn('[Prisma Sync Warning]:', e.message)),
    syncProductToSupabase(newProduct).catch((e) => console.warn('[Supabase Sync Warning]:', e.message)),
  ]);

  return newProduct;
}

/**
 * Update an existing catalog product
 */
export async function updateCatalogProduct(
  id: string,
  updates: Partial<CatalogProduct>,
  storeId: string = 'store_artisan_01'
): Promise<CatalogProduct | null> {
  const allProducts = readDbJsonProducts();
  const idx = allProducts.findIndex(
    (p) => p.id === id && (!storeId || storeId === 'ALL' || isTenantMatch(p.storeId, storeId))
  );
  if (idx === -1) return null;

  let mediaUpdates: Partial<CatalogProduct> = {};
  if (updates.images !== undefined || updates.coverImageUrl !== undefined || updates.imageDetails !== undefined) {
    const rawTargetImages = updates.images !== undefined ? updates.images : allProducts[idx].images || [];
    const targetImages = await persistCatalogMediaList(rawTargetImages, allProducts[idx].storeId || storeId);
    const rawCover = updates.coverImageUrl !== undefined
      ? updates.coverImageUrl
      : (targetImages.length > 0 ? targetImages[0] : allProducts[idx].coverImageUrl);
    const persistedCoverList = rawCover ? await persistCatalogMediaList([rawCover], allProducts[idx].storeId || storeId) : [];
    const targetCover = persistedCoverList[0] || targetImages[0] || allProducts[idx].coverImageUrl;
    const targetDetails = updates.imageDetails !== undefined ? updates.imageDetails : allProducts[idx].imageDetails || [];
    const normalized = normalizeProductImages(targetImages, targetCover, targetDetails);
    mediaUpdates = {
      images: normalized.images,
      coverImageUrl: normalized.coverImageUrl,
      imageDetails: normalized.imageDetails,
    };
  }

  const mergedRaw: CatalogProduct = {
    ...allProducts[idx],
    ...updates,
    ...mediaUpdates,
  };
  // When seller edits specifications in Edit modal and omits removed keys, clear stale top-level attributes unless explicitly provided in updates
  if (updates.specifications && typeof updates.specifications === 'object') {
    const hasSpec = (k: string) =>
      Object.entries(updates.specifications || {}).some(([rk, rv]) => rk.toLowerCase() === k.toLowerCase() && String(rv || '').trim());
    if (updates.brand === undefined && !hasSpec('brand')) mergedRaw.brand = undefined;
    if (updates.material === undefined && !hasSpec('material') && !hasSpec('primary material')) mergedRaw.material = undefined;
    if (updates.dimensions === undefined && !hasSpec('dimensions') && !hasSpec('size')) mergedRaw.dimensions = undefined;
    if (updates.weight === undefined && !hasSpec('weight') && !hasSpec('weight (approx.)')) mergedRaw.weight = undefined;
    if (updates.origin === undefined && !hasSpec('country of origin') && !hasSpec('origin')) mergedRaw.origin = undefined;
    if (updates.warranty === undefined && !hasSpec('warranty') && !hasSpec('warranty period')) mergedRaw.warranty = undefined;
    if (updates.careInstructions === undefined && !hasSpec('care instructions') && !hasSpec('care & preservation')) mergedRaw.careInstructions = undefined;
  }

  const normalizedProfile = normalizeProductSpecificationProfile(mergedRaw);
  const updated: CatalogProduct = {
    ...mergedRaw,
    sku: normalizedProfile.sku,
    brand: normalizedProfile.brand,
    manufacturer: normalizedProfile.manufacturer,
    packer: normalizedProfile.packer,
    importer: normalizedProfile.importer,
    material: normalizedProfile.material,
    dimensions: normalizedProfile.dimensions,
    weight: normalizedProfile.weight,
    origin: normalizedProfile.origin,
    craftTechnique: normalizedProfile.craftTechnique,
    giTagStatus: normalizedProfile.giTagStatus,
    artisanGuild: normalizedProfile.artisanGuild,
    certifiedPurity: normalizedProfile.certifiedPurity,
    warranty: normalizedProfile.warranty,
    warrantyDetails: normalizedProfile.warrantyDetails,
    returnPolicy: normalizedProfile.returnPolicy,
    dispatchTime: normalizedProfile.dispatchTime,
    deliveryTime: normalizedProfile.deliveryTime,
    careInstructions: normalizedProfile.careInstructions,
    supportPhone: normalizedProfile.supportPhone,
    supportEmail: normalizedProfile.supportEmail,
    supportWhatsapp: normalizedProfile.supportWhatsapp,
    supportHours: normalizedProfile.supportHours,
    supportInfo: normalizedProfile.supportInfo,
    storeAssuredTag: normalizedProfile.storeAssuredTag,
    subtitle: normalizedProfile.subtitle,
    videoUrl: normalizedProfile.videoUrl,
    videoAspectRatio: normalizedProfile.videoAspectRatio,
    isCodAvailable: normalizedProfile.isCodAvailable,
    specifications: normalizedProfile.specifications,
    compactSpecifications: normalizedProfile.compactSpecifications,
    manufacturingInfo: normalizedProfile.manufacturingInfo,
    warrantyInfo: normalizedProfile.warrantyInfo,
    updatedAt: new Date().toISOString(),
  };

  allProducts[idx] = updated;
  writeDbJsonProducts(allProducts);

  await Promise.allSettled([
    syncProductToPrismaAndPublished(updated).catch((e) => console.warn('[Prisma Sync Warning]:', e.message)),
    Promise.race([
      syncProductToSupabase(updated).catch((e) => console.warn('[Supabase Sync Warning]:', e.message)),
      new Promise((resolve) => setTimeout(resolve, 2200)),
    ]),
  ]);

  return updated;
}

/**
 * Delete a product from catalog and all databases
 */
export async function deleteCatalogProduct(id: string, storeId: string = 'store_artisan_01'): Promise<boolean> {
  const allProducts = readDbJsonProducts();
  const target = allProducts.find(
    (p) => p.id === id && (!storeId || storeId === 'ALL' || isTenantMatch(p.storeId, storeId))
  );
  if (!target) return false;
  const filtered = allProducts.filter((p) => p !== target);

  writeDbJsonProducts(filtered);

  // Delete from Supabase
  if (isSupabaseConfigured() && supabaseAdmin) {
    try {
      await Promise.race([
        Promise.allSettled([
          supabaseAdmin.from('collection_products').delete().eq('product_id', id),
          supabaseAdmin.from('products').delete().eq('id', id),
        ]),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
    } catch {}
  }

  // Delete from Prisma
  try {
    await prisma.inventoryItem.deleteMany({ where: { productId: id } }).catch(() => {});
    await prisma.product.delete({ where: { id } }).catch(() => {});
  } catch {}

  // Delete from Published store products.json across all published stores
  removeProductFromPublishedStores(id);

  // Re-evaluate Smart Collections & published collections.json
  try {
    const { CollectionService } = await import('../../src/services/collectionService');
    CollectionService.syncStoreCollectionsSnapshot();
  } catch {}

  notifyCatalogChange(target.storeId || storeId);
  return true;
}

export function removeProductFromPublishedStores(id: string): void {
  try {
    const pubBaseDir = path.resolve(process.cwd(), 'published');
    if (fs.existsSync(pubBaseDir)) {
      for (const entry of fs.readdirSync(pubBaseDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const pubProductsPath = path.join(pubBaseDir, entry.name, 'data', 'products.json');
        if (fs.existsSync(pubProductsPath)) {
          try {
            const raw = fs.readFileSync(pubProductsPath, 'utf8');
            const storeProducts: any[] = JSON.parse(raw);
            const filteredPub = storeProducts.filter((x) => x.id !== id);
            if (filteredPub.length !== storeProducts.length) {
              fs.writeFileSync(pubProductsPath, JSON.stringify(filteredPub, null, 2), 'utf8');
            }
          } catch {}
        }
      }
    }
  } catch {}
}

/**
 * Toggle block/unpublish status of a product
 */
export async function toggleBlockCatalogProduct(id: string, storeId: string = 'store_artisan_01'): Promise<CatalogProduct | null> {
  const allProducts = readDbJsonProducts();
  const product = allProducts.find((p) => p.id === id);
  if (!product) return null;

  const nextStatus = product.status === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED';
  return updateCatalogProduct(id, { status: nextStatus }, storeId);
}

/**
 * Set a specific photo as the Default Primary Cover Photo for a product.
 * Moves the chosen image to index 0 of images[] and marks isCover: true in imageDetails[].
 */
export async function setProductCoverPhoto(
  id: string,
  coverImageUrl: string,
  storeId: string = 'store_artisan_01'
): Promise<CatalogProduct | null> {
  const allProducts = readDbJsonProducts();
  const product = allProducts.find((p) => p.id === id);
  if (!product) return null;

  let images = [...(product.images || [])];
  if (!images.includes(coverImageUrl)) {
    images.unshift(coverImageUrl);
  }

  return updateCatalogProduct(
    id,
    {
      images,
      coverImageUrl,
      imageDetails: product.imageDetails || [],
    },
    storeId
  );
}

/**
 * Reorder a product's gallery photos and designate an optional cover photo
 */
export async function reorderProductImages(
  id: string,
  images: string[],
  coverImageUrl?: string,
  storeId: string = 'store_artisan_01'
): Promise<CatalogProduct | null> {
  const allProducts = readDbJsonProducts();
  const product = allProducts.find((p) => p.id === id);
  if (!product) return null;

  return updateCatalogProduct(
    id,
    {
      images,
      coverImageUrl: coverImageUrl || images[0],
      imageDetails: product.imageDetails || [],
    },
    storeId
  );
}

/**
 * Delete a photo from a product. If the deleted photo was the default cover photo,
 * automatically promotes the next photo to index 0 as the new default cover photo!
 */
export async function deleteProductImage(
  id: string,
  imageUrlToDelete: string,
  storeId: string = 'store_artisan_01'
): Promise<CatalogProduct | null> {
  const allProducts = readDbJsonProducts();
  const product = allProducts.find((p) => p.id === id);
  if (!product) return null;

  const remainingImages = (product.images || []).filter((u) => u !== imageUrlToDelete);
  const remainingDetails = (product.imageDetails || []).filter((d) => d.url !== imageUrlToDelete);

  const newCover =
    product.coverImageUrl === imageUrlToDelete || product.images?.[0] === imageUrlToDelete
      ? remainingImages[0] || ''
      : product.coverImageUrl;

  const updated = await updateCatalogProduct(
    id,
    {
      images: remainingImages,
      coverImageUrl: newCover,
      imageDetails: remainingDetails,
    },
    storeId
  );

  // Clean up managed storage file if no other catalog product references it
  const stillReferenced = allProducts.some(
    (p) => p.id !== id && ((p.images || []).includes(imageUrlToDelete) || p.coverImageUrl === imageUrlToDelete)
  );
  if (!stillReferenced) {
    deleteStoreMediaByUrl(imageUrlToDelete).catch(() => {});
  }

  return updated;
}

/**
 * Edit / replace an existing photo slot in a product gallery (URL, Alt text, Cover designation).
 */
export async function replaceProductImage(
  id: string,
  options: { index?: number; oldUrl?: string; newUrl?: string; alt?: string; isCover?: boolean },
  storeId: string = 'store_artisan_01'
): Promise<CatalogProduct | null> {
  const allProducts = readDbJsonProducts();
  const product = allProducts.find((p) => p.id === id);
  if (!product) return null;

  const currentImages = [...(product.images || [])];
  const currentDetails = [...(product.imageDetails || [])];

  let targetIdx =
    typeof options.index === 'number' && options.index >= 0 && options.index < currentImages.length
      ? options.index
      : -1;
  if (targetIdx === -1 && options.oldUrl) {
    targetIdx = currentImages.indexOf(options.oldUrl);
  }
  if (targetIdx === -1 && currentImages.length > 0) {
    targetIdx = 0;
  }

  const prevUrl = targetIdx >= 0 ? currentImages[targetIdx] : options.oldUrl || '';
  const nextUrl = options.newUrl && options.newUrl.trim() ? options.newUrl.trim() : prevUrl;

  if (targetIdx >= 0 && nextUrl) {
    currentImages[targetIdx] = nextUrl;
  } else if (nextUrl && !currentImages.includes(nextUrl)) {
    currentImages.push(nextUrl);
  }

  const updatedDetails = currentDetails.filter((d) => d && d.url !== prevUrl);
  if (nextUrl) {
    const prevDetail = currentDetails.find((d) => d && d.url === prevUrl);
    updatedDetails.push({
      url: nextUrl,
      isCover: Boolean(options.isCover),
      storageType: nextUrl.includes('/uploads/')
        ? 'local_disk'
        : nextUrl.includes('supabase.co')
          ? 'supabase_storage'
          : 'external',
      ...(options.alt !== undefined ? { alt: options.alt } : prevDetail?.alt ? { alt: prevDetail.alt } : {}),
    });
  }

  const wasCover = product.coverImageUrl === prevUrl || targetIdx === 0;
  const coverImageUrl =
    options.isCover || wasCover
      ? nextUrl
      : product.coverImageUrl || currentImages[0] || '';

  return updateCatalogProduct(
    id,
    {
      images: currentImages,
      coverImageUrl,
      imageDetails: updatedDetails,
    },
    storeId
  );
}

/**
 * Add a new photo to a product gallery with optional instant cover promotion
 */
export async function addProductImage(
  id: string,
  newImageUrl: string,
  isCover: boolean = false,
  storeId: string = 'store_artisan_01'
): Promise<CatalogProduct | null> {
  const allProducts = readDbJsonProducts();
  const product = allProducts.find((p) => p.id === id);
  if (!product) return null;

  const currentImages = product.images || [];
  const images = isCover
    ? [newImageUrl, ...currentImages.filter((u) => u !== newImageUrl)]
    : [...currentImages, newImageUrl];
  const coverImageUrl = isCover ? newImageUrl : product.coverImageUrl;

  return updateCatalogProduct(
    id,
    {
      images,
      coverImageUrl,
      imageDetails: product.imageDetails || [],
    },
    storeId
  );
}
