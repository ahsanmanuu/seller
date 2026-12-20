import fs from 'fs';
import path from 'path';
import { db } from '../db/database';
import { Product, CollectionState, CollectionProductItem, CollectionSortOrder, CollectionRuleSet } from '../db/schema';
import { filterProductsByCollectionRules, sortCollectionProducts } from './collectionRuleEngine';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService';
import { isTenantMatch } from '../../lib/security/tenant';

export class CollectionService {
  /**
   * Initializes and seeds default collections if missing, ensuring standard
   * sample data (including collection 646427509108 "Home page" and item "khameera").
   */
  public static ensureSeedData(storeId: string = 'store_artisan_01'): void {
    if (!db.collections) {
      db.collections = [];
    }
    // Allow all stores to seed default collections; skip only if explicitly disabled
    if (process.env.NODE_ENV === 'test' && !isTenantMatch('artisancrafts', storeId) && !isTenantMatch('dtech-cart', storeId)) {
      return;
    }

    // 1. Ensure "khameera" product exists in DB
    const hasKhameera = db.products.some((p: Product) => p.id === 'khameera' || p.handle === 'khameera');
    if (!hasKhameera) {
      const khameeraProduct: Product = {
        id: 'khameera',
        storeId,
        title: 'khameera',
        handle: 'khameera',
        slug: 'khameera',
        subtitle: 'Authentic Traditional Herbal Ferment Craft Essence',
        description: 'Generational Ayurvedic and artisanal botanical formulation, handcrafted in small batches using traditional brass distillers and terracotta fermentation vessels.',
        category: 'Heritage & Wellness',
        tags: ['frontpage', 'khameera', 'Ayurveda', 'Handcrafted', 'Heritage'],
        hsnCode: '30049011',
        gstRate: 12,
        images: [
          '/cdn/shop/files/khameera.jpg',
          'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=800&q=80',
        ],
        basePrice: 1850,
        baseMrp: 2400,
        costPrice: 920,
        variants: [],
        sku: 'ART-KHM-01',
        stockQuantity: 45,
        inventoryCount: 45,
        status: 'ACTIVE',
        isCodAvailable: true,
        rating: 4.95,
        reviewCount: 142,
        orderCount: 410,
        viewCount: 1820,
        isHotSelling: true,
        isPopular: true,
        createdAt: new Date().toISOString(),
      };
      db.products.unshift(khameeraProduct);
      db.save();
    }

    // 2. Ensure "Home page" collection 646427509108 exists
    const existingHomePage = db.collections.find((c: any) => c.id === '646427509108' || c.handle === 'frontpage');
    if (!existingHomePage) {
      const homePageCollection: CollectionState = {
        id: '646427509108',
        storeId,
        title: 'Home page',
        handle: 'frontpage',
        descriptionHtml: '<p>Curated generational artisanal treasures, handcrafted brassware, and signature GI-tagged masterworks featured on the store frontpage.</p>',
        image: {
          url: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?auto=format&fit=crop&w=1200&q=80',
          altText: 'Home page collection showcase banner',
        },
        sortOrder: 'BEST_SELLING',
        templateSuffix: '',
        seo: {
          title: 'Home page · Artisan Crafts',
          description: 'Explore our signature frontpage collection of authentic handcrafted Indian artifacts, brass diyas, and generational handloom heirlooms.',
        },
        ruleSet: {
          appliedDisjunctively: false,
          rules: [
            { column: 'tag', relation: 'equals', condition: 'frontpage' },
          ],
          excludeRules: [],
        },
        publicationsCount: 1,
        productsCount: 1,
        featured: true,
        isPublished: true,
        metafields: [
          { key: 'theme.display_style', value: 'featured_editorial' },
          { key: 'banner_overlay_opacity', value: '0.4' },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      db.collections.unshift(homePageCollection);

      // Link khameera and other frontpage items
      const frontpageProductIds = ['khameera', 'prod_diya_01', 'prod_vase_02', 'prod_saree_03'];
      frontpageProductIds.forEach((pid, idx) => {
        const prod = db.products.find((p: Product) => p.id === pid);
        if (prod && !prod.tags.includes('frontpage')) {
          prod.tags.push('frontpage');
        }
      });

      db.save();
    }
    // 3. Ensure "All Products" smart collection exists so every added/imported SKU always reflects
    const existingAllProducts = db.collections.find((c: any) => c.id === 'all-products' || c.handle === 'all-products');
    if (!existingAllProducts) {
      const allProductsCol: CollectionState = {
        id: 'all-products',
        storeId,
        title: 'All Store Products',
        handle: 'all-products',
        descriptionHtml: '<p>Live catalog collection automatically including all active and newly imported store products.</p>',
        image: {
          url: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80',
          altText: 'All store products showcase',
        },
        sortOrder: 'CREATED_DESC',
        templateSuffix: '',
        seo: {
          title: 'All Store Products',
          description: 'Browse the complete live catalog of active and newly imported store products.',
        },
        ruleSet: {
          appliedDisjunctively: false,
          rules: [
            { column: 'inventory_stock', relation: 'greater_than', condition: '-1' },
          ],
          excludeRules: [],
        },
        publicationsCount: 1,
        productsCount: (db.products || []).length,
        featured: true,
        isPublished: true,
        metafields: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.collections.push(allProductsCol);
      db.save();
    }
  }

  /**
   * List collections for a given store with freshly recomputed live product counts.
   */
  public static getCollections(storeId?: string): CollectionState[] {
    db.reloadProductsFromDisk();
    this.ensureSeedData(storeId || 'store_artisan_01');
    const all = db.collections || [];
    const filtered = storeId
      ? all.filter((c: any) => isTenantMatch(c.storeId, storeId))
      : all;

    let pool: Product[] = db.products || [];
    if (storeId) {
      pool = pool.filter((p: Product) => isTenantMatch(p.storeId, storeId));
    }

    return filtered.map((col: CollectionState) => {
      const matched = filterProductsByCollectionRules(
        pool,
        col.ruleSet,
        col.manualProductIds || [],
        col.excludeProductIds || []
      );
      col.productsCount = matched.length;
      return col;
    });
  }

  /**
   * Get single collection by ID or handle.
   */
  public static getCollection(idOrHandle: string, storeId?: string): CollectionState | null {
    db.reloadProductsFromDisk();
    this.ensureSeedData(storeId || 'store_artisan_01');
    const collections = db.collections || [];
    const found = collections.find((c: any) =>
      (String(c.id) === String(idOrHandle) || c.handle === idOrHandle) &&
      (!storeId || isTenantMatch(c.storeId, storeId))
    );
    if (!found) return null;

    // Refresh dynamically computed productsCount directly without circular call
    let pool: Product[] = db.products || [];
    if (storeId) {
      pool = pool.filter((p: Product) => isTenantMatch(p.storeId, storeId));
    }
    const matched = filterProductsByCollectionRules(
      pool,
      found.ruleSet,
      found.manualProductIds || [],
      found.excludeProductIds || []
    );
    found.productsCount = matched.length;
    return found;
  }

  /**
   * Create a new collection.
   */
  public static createCollection(payload: Partial<CollectionState>, storeId: string = 'store_artisan_01'): CollectionState {
    this.ensureSeedData(storeId);
    const id = payload.id || String(Date.now());
    const rawTitle = payload.title || 'Untitled collection';
    const handle = payload.handle || rawTitle.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    const normalizedImage = payload.image || ((payload as any).imageUrl ? { url: String((payload as any).imageUrl).trim(), altText: rawTitle } : null);
    const newCollection: CollectionState = {
      id,
      storeId,
      title: rawTitle,
      handle,
      descriptionHtml: payload.descriptionHtml || '',
      image: normalizedImage,
      sortOrder: (payload.sortOrder as CollectionSortOrder) || 'BEST_SELLING',
      templateSuffix: payload.templateSuffix || '',
      seo: payload.seo || {
        title: rawTitle,
        description: payload.descriptionHtml ? payload.descriptionHtml.replace(/<[^>]*>?/gm, '').slice(0, 160) : '',
      },
      ruleSet: payload.ruleSet || {
        appliedDisjunctively: false,
        rules: [],
        excludeRules: [],
      },
      publicationsCount: payload.publicationsCount ?? 1,
      featured: payload.featured ?? false,
      isPublished: payload.isPublished ?? true,
      metafields: payload.metafields || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (!db.collections) db.collections = [];
    db.collections.push(newCollection);
    db.save();
    this.notifyCollectionChanged(newCollection, storeId);
    return this.getCollection(newCollection.id, storeId) || newCollection;
  }

  /**
   * Update collection fields.
   */
  public static updateCollection(id: string, updates: Partial<CollectionState>, storeId?: string): CollectionState | null {
    this.ensureSeedData(storeId);
    const collection = (db.collections || []).find((c: any) => String(c.id) === String(id) || c.handle === id);
    if (!collection) return null;

    if (updates.title !== undefined) collection.title = updates.title;
    if (updates.handle !== undefined) collection.handle = updates.handle;
    if (updates.descriptionHtml !== undefined) collection.descriptionHtml = updates.descriptionHtml;
    if (updates.image !== undefined) {
      collection.image = updates.image;
    } else if ((updates as any).imageUrl !== undefined) {
      const imgUrl = String((updates as any).imageUrl || '').trim();
      collection.image = imgUrl ? { url: imgUrl, altText: collection.title } : null;
    }
    if (updates.sortOrder !== undefined) collection.sortOrder = updates.sortOrder;
    if (updates.templateSuffix !== undefined) collection.templateSuffix = updates.templateSuffix;
    if (updates.seo !== undefined) collection.seo = updates.seo;
    if (updates.ruleSet !== undefined) collection.ruleSet = updates.ruleSet;
    if (updates.publicationsCount !== undefined) collection.publicationsCount = updates.publicationsCount;
    if (updates.featured !== undefined) collection.featured = updates.featured;
    if (updates.isPublished !== undefined) collection.isPublished = updates.isPublished;
    if (updates.metafields !== undefined) collection.metafields = updates.metafields;
    if (updates.manualProductIds !== undefined) collection.manualProductIds = updates.manualProductIds;
    if (updates.excludeProductIds !== undefined) collection.excludeProductIds = updates.excludeProductIds;
    if ((updates as any).manualPositions !== undefined) (collection as any).manualPositions = (updates as any).manualPositions;
    if (updates.collectionType !== undefined) collection.collectionType = updates.collectionType;
    collection.updatedAt = new Date().toISOString();

    db.save();
    this.notifyCollectionChanged(collection, storeId || collection.storeId);
    return this.getCollection(collection.id, storeId || collection.storeId) || collection;
  }

  /**
   * Duplicate collection (clones metadata and rules with new title).
   */
  public static duplicateCollection(id: string, newTitle?: string, storeId?: string): CollectionState | null {
    let resolvedTitle = newTitle;
    let resolvedStoreId = storeId;

    // Support both duplicateCollection(id, storeId) and duplicateCollection(id, newTitle, storeId)
    if (newTitle && (newTitle.startsWith('store_') || newTitle === 'store_artisan_01')) {
      resolvedStoreId = newTitle;
      resolvedTitle = undefined;
    }

    const original = this.getCollection(id, resolvedStoreId);
    if (!original) return null;

    const clonedTitle = resolvedTitle || `Copy of ${original.title}`;
    const clonedId = String(Date.now()) + Math.floor(Math.random() * 1000);
    const clonedHandle = clonedTitle.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    const duplicated: CollectionState = {
      ...JSON.parse(JSON.stringify(original)),
      id: clonedId,
      title: clonedTitle,
      handle: clonedHandle,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (!db.collections) db.collections = [];
    db.collections.push(duplicated);
    db.save();
    this.notifyCollectionChanged(duplicated, resolvedStoreId);
    return duplicated;
  }

  /**
   * Delete collection permanently.
   */
  public static deleteCollection(id: string, storeId?: string): boolean {
    this.ensureSeedData(storeId);
    const target = (db.collections || []).find((c: any) => String(c.id) === String(id) || c.handle === id);
    const beforeCount = (db.collections || []).length;
    db.collections = (db.collections || []).filter((c: any) => String(c.id) !== String(id) && c.handle !== id);
    const deleted = (db.collections || []).length < beforeCount;
    if (deleted) {
      db.save();
      void this.deleteCollectionFromSupabase(target?.id || id);
      this.writePublishedCollectionsSnapshot(storeId || target?.storeId);
    }
    return deleted;
  }

  /**
   * Returns paginated, filtered, and sorted products for a collection.
   */
  public static getCollectionProducts(
    collectionId: string,
    options: {
      sort?: string;
      limit?: number;
      status?: string;
      q?: string;
      cursor?: string;
      page?: number;
    } = {},
    storeId?: string
  ): {
    totalCount: number;
    products: CollectionProductItem[];
    pageInfo: { hasNextPage: boolean; hasPreviousPage: boolean; startCursor: string; endCursor: string };
  } {
    db.reloadProductsFromDisk();
    this.ensureSeedData(storeId);
    const collections = db.collections || [];
    const collection = collections.find((c: any) => String(c.id) === String(collectionId) || c.handle === collectionId);
    if (!collection) {
      return {
        totalCount: 0,
        products: [],
        pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: '', endCursor: '' },
      };
    }

    // 1. Fetch store candidate products (freshest from disk + memory, strictly tenant-isolated)
    let pool: Product[] = db.products || [];
    if (storeId) {
      pool = pool.filter((p: Product) => isTenantMatch(p.storeId, storeId));
    }

    // 2. Evaluate rule set + manual attachments - exclusions
    let matchedProducts = filterProductsByCollectionRules(
      pool,
      collection.ruleSet,
      collection.manualProductIds || [],
      collection.excludeProductIds || []
    );

    // If "khameera" matches tag 'frontpage' or this is the Home page collection, ensure khameera is included
    if (collection.id === '646427509108' || collection.handle === 'frontpage') {
      const khameeraItem = pool.find((p: Product) => p.id === 'khameera' || p.handle === 'khameera');
      if (khameeraItem && !matchedProducts.some(p => p.id === 'khameera')) {
        matchedProducts.unshift(khameeraItem);
      }
    }

    // 3. Status filter
    const statusParam = (options.status || '').trim();
    if (statusParam) {
      const allowedStatuses = statusParam
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

      if (allowedStatuses.length > 0) {
        matchedProducts = matchedProducts.filter((p: Product) => {
          const currentStatus = (p.status || 'ACTIVE').toUpperCase();
          return allowedStatuses.includes(currentStatus);
        });
      }
    }

    // 4. Keyword search query
    const query = (options.q || '').trim().toLowerCase();
    if (query) {
      matchedProducts = matchedProducts.filter((p: Product) => {
        const titleMatch = (p.title || '').toLowerCase().includes(query);
        const handleMatch = (p.handle || '').toLowerCase().includes(query);
        const tagMatch = (p.tags || []).some(t => t.toLowerCase().includes(query));
        const categoryMatch = (p.category || '').toLowerCase().includes(query);
        return titleMatch || handleMatch || tagMatch || categoryMatch;
      });
    }

    // 5. Sorting
    const sortKey = (options.sort || collection.sortOrder || 'BEST_SELLING') as CollectionSortOrder;
    const manualOrderMap: Record<string, number> = (collection as any).manualPositions || {};
    matchedProducts = sortCollectionProducts(matchedProducts, sortKey, manualOrderMap);

    const totalCount = matchedProducts.length;

    // 6. Pagination with input bounds enforcement [10, 250]
    const rawLimit = Number(options.limit) || 60;
    const limit = Math.max(10, Math.min(250, rawLimit));
    const page = Math.max(1, Number(options.page) || 1);
    const startIndex = (page - 1) * limit;
    const paginatedSlice = matchedProducts.slice(startIndex, startIndex + limit);

    const hasNextPage = startIndex + limit < totalCount;
    const hasPreviousPage = page > 1;

    // 7. Format into CollectionProductItem (preserving full images, cover, price, sku & specs)
    const formattedProducts: CollectionProductItem[] = paginatedSlice.map((p: Product, idx: number) => {
      const imgList = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
      const cover = (p as any).coverImageUrl || imgList[0] || '/cdn/shop/files/placeholder.jpg';
      const basePrice = Number(p.basePrice ?? (p as any).price ?? 0);
      const stockQty = Number(p.stockQuantity ?? p.inventoryCount ?? 0);
      return {
        id: p.id,
        title: p.title,
        handle: p.handle || p.slug || p.id,
        status: (p.status as any) || 'ACTIVE',
        price: basePrice,
        basePrice,
        baseMrp: (p as any).baseMrp,
        sku: p.sku || `SKU-${p.id.slice(-6).toUpperCase()}`,
        images: imgList.length > 0 ? imgList : [cover],
        coverImageUrl: cover,
        tags: Array.isArray(p.tags) ? p.tags : [],
        importedFrom: (p as any).importedFrom,
        specifications: (p as any).specifications || {},
        featuredMedia: {
          preview: {
            image: {
              url: cover,
              altText: p.title,
            },
          },
        },
        position: startIndex + idx + 1,
        inventoryCount: stockQty,
        stockQuantity: stockQty,
        vendor: (p as any).vendor || 'Store Catalog',
        category: p.category,
      };
    });

    return {
      totalCount,
      products: formattedProducts,
      pageInfo: {
        hasNextPage,
        hasPreviousPage,
        startCursor: formattedProducts[0]?.id || '',
        endCursor: formattedProducts[formattedProducts.length - 1]?.id || '',
      },
    };
  }

  /**
   * Reorders products in a collection when sortOrder === 'MANUAL'.
   */
  public static reorderCollectionProducts(
    collectionId: string,
    moves: Array<{ id: string; newPosition: number }>,
    storeId?: string
  ): boolean {
    const collection = this.getCollection(collectionId, storeId);
    if (!collection) return false;

    if (!(collection as any).manualPositions) {
      (collection as any).manualPositions = {};
    }

    moves.forEach(({ id, newPosition }) => {
      (collection as any).manualPositions[id] = newPosition;
    });

    collection.sortOrder = 'MANUAL';
    collection.updatedAt = new Date().toISOString();
    db.save();
    this.notifyCollectionChanged(collection, storeId || collection.storeId);
    return true;
  }

  /**
   * Attaches product IDs to a collection (manual attachment + tags if matching frontpage)
   */
  public static addProductsToCollection(
    collectionId: string,
    productIds: string[],
    storeId?: string
  ): CollectionState | null {
    db.reloadProductsFromDisk();
    this.ensureSeedData(storeId);
    const collection = (db.collections || []).find(
      (c: any) => String(c.id) === String(collectionId) || c.handle === collectionId
    );
    if (!collection) return null;

    const currentManual = new Set<string>(collection.manualProductIds || []);
    const currentExclude = new Set<string>(collection.excludeProductIds || []);
    for (const pid of productIds) {
      if (pid) {
        currentManual.add(pid);
        currentExclude.delete(pid);
      }
    }
    collection.manualProductIds = Array.from(currentManual);
    collection.excludeProductIds = Array.from(currentExclude);
    collection.updatedAt = new Date().toISOString();
    db.save();
    this.notifyCollectionChanged(collection, storeId || collection.storeId);
    return this.getCollection(collection.id, storeId);
  }

  /**
   * Removes product IDs from a collection
   */
  public static removeProductsFromCollection(
    collectionId: string,
    productIds: string[],
    storeId?: string
  ): CollectionState | null {
    db.reloadProductsFromDisk();
    this.ensureSeedData(storeId);
    const collection = (db.collections || []).find(
      (c: any) => String(c.id) === String(collectionId) || c.handle === collectionId
    );
    if (!collection) return null;

    const toRemove = new Set(productIds);
    collection.manualProductIds = (collection.manualProductIds || []).filter((id: string) => !toRemove.has(id));
    const currentExclude = new Set<string>(collection.excludeProductIds || []);
    for (const pid of productIds) {
      if (pid) currentExclude.add(pid);
    }
    collection.excludeProductIds = Array.from(currentExclude);
    collection.updatedAt = new Date().toISOString();
    db.save();
    this.notifyCollectionChanged(collection, storeId || collection.storeId);
    return this.getCollection(collection.id, storeId);
  }

  /**
   * Live-preview evaluation of a ruleSet without persisting to DB.
   */
  public static previewRuleSet(
    ruleSet: CollectionRuleSet | null,
    manualProductIds: string[] = [],
    excludeProductIds: string[] = [],
    sortOrder: CollectionSortOrder = 'BEST_SELLING',
    storeId?: string
  ): { totalCount: number; products: CollectionProductItem[] } {
    db.reloadProductsFromDisk();
    let pool: Product[] = db.products || [];
    if (storeId) {
      const storeProducts = pool.filter((p: Product) => !p.storeId || p.storeId === storeId || p.storeId === 'store_artisan_01');
      if (storeProducts.length > 0) pool = storeProducts;
    }
    let matched = filterProductsByCollectionRules(pool, ruleSet, manualProductIds, excludeProductIds);
    matched = sortCollectionProducts(matched, sortOrder, {});
    const items: CollectionProductItem[] = matched.slice(0, 60).map((p: Product, idx: number) => {
      const imgList = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
      const cover = (p as any).coverImageUrl || imgList[0] || '/cdn/shop/files/placeholder.jpg';
      const basePrice = Number(p.basePrice ?? (p as any).price ?? 0);
      const stockQty = Number(p.stockQuantity ?? p.inventoryCount ?? 0);
      return {
        id: p.id,
        title: p.title,
        handle: p.handle || p.slug || p.id,
        status: (p.status as any) || 'ACTIVE',
        price: basePrice,
        basePrice,
        baseMrp: (p as any).baseMrp,
        sku: p.sku || `SKU-${p.id.slice(-6).toUpperCase()}`,
        images: imgList.length > 0 ? imgList : [cover],
        coverImageUrl: cover,
        tags: Array.isArray(p.tags) ? p.tags : [],
        importedFrom: (p as any).importedFrom,
        specifications: (p as any).specifications || {},
        featuredMedia: { preview: { image: { url: cover, altText: p.title } } },
        position: idx + 1,
        inventoryCount: stockQty,
        stockQuantity: stockQty,
        vendor: (p as any).vendor || (p as any).brand || 'Store Catalog',
        category: p.category,
      };
    });
    return { totalCount: matched.length, products: items };
  }

  /**
   * Builds published storefront collection snapshots (metadata + ordered productIds)
   */
  public static buildPublishedCollectionsSnapshot(storeId?: string): any[] {
    const collections = this.getCollections(storeId);
    return collections
      .filter((c) => c.isPublished !== false)
      .map((col) => {
        const res = this.getCollectionProducts(col.id, { limit: 250, sort: col.sortOrder }, storeId);
        let rawImg = String(col.image?.url || (col as any).imageUrl || '').trim();
        if (rawImg.startsWith('uploads/')) rawImg = '/' + rawImg;
        if (!rawImg && res.products.length > 0) {
          const firstProdImg = String(res.products[0]?.featuredMedia?.preview?.image?.url || '').trim();
          if (firstProdImg) {
            rawImg = firstProdImg.startsWith('uploads/') ? '/' + firstProdImg : firstProdImg;
          }
        }
        return {
          id: col.id,
          storeId: col.storeId || storeId || 'dtech-cart',
          title: col.title,
          handle: col.handle,
          descriptionHtml: col.descriptionHtml || '',
          image: rawImg ? { ...(col.image || {}), url: rawImg, altText: col.image?.altText || col.title } : null,
          imageUrl: rawImg,
          sortOrder: col.sortOrder || 'BEST_SELLING',
          collectionType: col.collectionType || (col.ruleSet?.rules?.length ? 'SMART' : 'MANUAL'),
          ruleSet: col.ruleSet || null,
          seo: col.seo || { title: col.title, description: '' },
          productsCount: res.totalCount,
          productIds: res.products.map((p) => p.id),
          products: res.products,
          featured: Boolean(col.featured),
          isPublished: col.isPublished !== false,
          updatedAt: col.updatedAt || new Date().toISOString(),
        };
      });
  }

  /**
   * Auto-silently writes published/<storeId>/data/collections.json for every active storefront
   */
  public static writePublishedCollectionsSnapshot(storeId?: string): void {
    try {
      const publishedDir = path.join(process.cwd(), 'published');
      if (!fs.existsSync(publishedDir)) return;
      const storeFolders = fs.readdirSync(publishedDir).filter((entry) => {
        const full = path.join(publishedDir, entry);
        return fs.statSync(full).isDirectory();
      });

      const targets = storeFolders.filter((folder) => {
        if (!storeId || storeId === 'ALL') return true;
        return isTenantMatch(folder, storeId);
      });

      for (const folder of targets) {
        const dataDir = path.join(publishedDir, folder, 'data');
        if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
        const snapshot = this.buildPublishedCollectionsSnapshot(folder);
        fs.writeFileSync(path.join(dataDir, 'collections.json'), JSON.stringify(snapshot, null, 2), 'utf-8');

        // Also copy any referenced /uploads/... collection images into published/<folder>/uploads/...
        const publicUploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
        for (const item of snapshot) {
          const img = String(item?.imageUrl || item?.image?.url || '').trim();
          if (!img.startsWith('/uploads/')) continue;
          const rel = img.split('?')[0].replace(/^\/+/, '');
          const srcFile = path.resolve(process.cwd(), 'public', rel);
          if (srcFile.startsWith(publicUploadsRoot) && fs.existsSync(srcFile) && !fs.statSync(srcFile).isDirectory()) {
            const destFile = path.join(publishedDir, folder, rel);
            const destDir = path.dirname(destFile);
            if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
            fs.copyFileSync(srcFile, destFile);
          }
        }
      }
    } catch (err: any) {
      console.warn('[CollectionService.writePublishedCollectionsSnapshot] Warning:', err?.message);
    }
  }

  /**
   * Syncs a single collection & its matched products to Supabase public.collections and public.collection_products
   */
  public static async syncCollectionToSupabase(collection: CollectionState, storeId?: string): Promise<boolean> {
    if (!isSupabaseConfigured()) return false;
    try {
      const resolvedStoreId = collection.storeId || storeId || 'dtech-cart';
      const isSmart = collection.collectionType === 'SMART' || Boolean(collection.ruleSet?.rules?.length);
      const baseRow = {
        id: collection.id,
        store_id: resolvedStoreId,
        title: collection.title,
        handle: collection.handle,
        description_html: collection.descriptionHtml || '',
        image_url: collection.image?.url || null,
        image_alt: collection.image?.altText || collection.title,
        sort_order: collection.sortOrder || 'BEST_SELLING',
        template_suffix: collection.templateSuffix || '',
        seo_title: collection.seo?.title || collection.title,
        seo_description: collection.seo?.description || '',
        collection_type: isSmart ? 'SMART' : 'MANUAL',
        applied_disjunctively: Boolean(collection.ruleSet?.appliedDisjunctively),
        rules: collection.ruleSet?.rules || [],
        exclude_rules: collection.ruleSet?.excludeRules || [],
        metafields: collection.metafields || [],
        publications_count: collection.publicationsCount ?? 1,
        featured: Boolean(collection.featured),
        is_published: collection.isPublished !== false,
        updated_at: new Date().toISOString(),
      };
      const extendedRow = {
        ...baseRow,
        manual_product_ids: collection.manualProductIds || [],
        exclude_product_ids: collection.excludeProductIds || [],
        manual_positions: (collection as any).manualPositions || {},
        exclude_applied_disjunctively: collection.ruleSet?.excludeAppliedDisjunctively !== false,
      };

      const { error } = await supabaseAdmin.from('collections').upsert(extendedRow, { onConflict: 'id' });
      if (error) {
        await supabaseAdmin.from('collections').upsert(baseRow, { onConflict: 'id' });
      }

      const matched = this.getCollectionProducts(collection.id, { limit: 250, sort: collection.sortOrder }, resolvedStoreId);
      await supabaseAdmin.from('collection_products').delete().eq('collection_id', collection.id);
      if (matched.products.length > 0) {
        const joinRows = matched.products.map((p, idx) => ({
          id: `${collection.id}_${p.id}`,
          collection_id: collection.id,
          product_id: p.id,
          position: idx + 1,
        }));
        await supabaseAdmin.from('collection_products').upsert(joinRows, { onConflict: 'id' });
      }
      return true;
    } catch (err: any) {
      console.warn('[syncCollectionToSupabase] Warning:', err?.message);
      return false;
    }
  }

  public static async deleteCollectionFromSupabase(collectionId: string): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      await supabaseAdmin.from('collection_products').delete().eq('collection_id', collectionId);
      await supabaseAdmin.from('collections').delete().eq('id', collectionId);
    } catch (err: any) {
      console.warn('[deleteCollectionFromSupabase] Warning:', err?.message);
    }
  }

  private static notifyCollectionChanged(collection: CollectionState, storeId?: string): void {
    this.writePublishedCollectionsSnapshot(storeId || collection.storeId);
    void this.syncCollectionToSupabase(collection, storeId || collection.storeId);
  }

  /**
   * Re-evaluates all store collections after a product add/update/delete/import
   */
  public static syncStoreCollectionsSnapshot(storeId?: string): void {
    const collections = this.getCollections(storeId);
    this.writePublishedCollectionsSnapshot(storeId);
    if (isSupabaseConfigured()) {
      for (const col of collections) {
        void this.syncCollectionToSupabase(col, storeId || col.storeId);
      }
    }
  }
}
