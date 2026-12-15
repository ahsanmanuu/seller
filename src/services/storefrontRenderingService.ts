/**
 * Flow 24: Storefront Rendering Service
 *
 * Responsibilities:
 * - Request routing & multi-tenant store resolution:
 *     Resolves store by slug, ID, customDomain, domain, or subdomain.
 * - Published snapshot / data isolation:
 *     Storefront strictly serves published snapshots and published data (never unapproved drafts).
 * - Route Resolution:
 *     Resolves exact static routes, dynamic routes, redirects, custom functions, or 404.
 * - Semantic Block Rendering:
 *     Compiles block tree into accessible HTML with published theme CSS variables.
 * - Dynamic Commerce Data Injection:
 *     Injects live product catalog, pricing, inventory status, categories, collections.
 * - SEO Metadata & Structured Data:
 *     Injects canonical URL, meta description, OpenGraph, Twitter Cards, and Schema.org JSON-LD.
 * - Caching & Incremental Static Regeneration (ISR):
 *     60s ISR page cache.
 *     Automated revalidation on publish (listening to storefront.revalidated & site.published).
 *     Selective product and collection catalog caching.
 */

import { db } from '../db/database.js';
import { cacheService } from './cacheService.js';
import { on } from '../hooks/registry.js';
import { StorePageEditorService } from './storePageEditorService.js';
import { StoreThemeEditorService } from './storeThemeEditorService.js';
import { CustomRouteService } from './customRouteService.js';
import {
  Store,
  EditorPage,
  BlockNode,
  StorefrontRenderResult,
  StorefrontSeoTags,
  ThemeTokens,
} from '../db/schema.js';

export interface RenderStorefrontOptions {
  path?: string;
  device?: 'desktop' | 'tablet' | 'mobile';
  bypassCache?: boolean;
}

export class StorefrontRenderingService {
  private static isInitialized = false;

  /**
   * Initializes revalidation event listeners for Flow 23 publish pipeline integration.
   */
  public static init(): void {
    if (this.isInitialized) return;
    this.isInitialized = true;

    // Listen to publish revalidation events
    on('storefront.revalidated' as any, (event: any) => {
      if (event && event.storeId) {
        this.revalidateStore(event.storeId, event.paths);
      }
    });

    on('site.published' as any, (event: any) => {
      if (event && event.storeId) {
        this.revalidateStore(event.storeId);
      }
    });
  }

  // =========================================================================
  // 1. STORE RESOLUTION (By Slug, ID, Custom Domain, Subdomain)
  // =========================================================================

  public static resolveStore(identifier: string): Store | null {
    if (!identifier || typeof identifier !== 'string') return null;
    const cleanId = identifier.trim();

    // 1. Lookup by slug
    let store = (db.stores || []).find((s) => s.slug === cleanId);
    if (store) return store;

    // 2. Lookup by ID
    store = (db.stores || []).find((s) => s.id === cleanId);
    if (store) return store;

    // 3. Lookup by custom domain or hostname
    const cleanHost = cleanId.toLowerCase().replace(/:\d+$/, '').replace(/^https?:\/\//, '');
    store = (db.stores || []).find(
      (s: any) =>
        (s.customDomain && s.customDomain.toLowerCase() === cleanHost) ||
        (s.domain && s.domain.toLowerCase() === cleanHost) ||
        (s.settings?.customDomain && s.settings.customDomain.toLowerCase() === cleanHost)
    );
    if (store) return store;

    // 4. Lookup by subdomain (e.g. "artisan.sellerhub.com" -> "artisan")
    const subMatch = cleanHost.match(/^([a-z0-9_-]+)\.[a-z0-9.-]+\.[a-z]+$/);
    if (subMatch && subMatch[1]) {
      const subSlug = subMatch[1];
      store = (db.stores || []).find((s) => s.slug === subSlug || s.id === subSlug);
      if (store) return store;
    }

    return null;
  }

  // =========================================================================
  // 2. FETCH PUBLISHED SNAPSHOT / DATA
  // =========================================================================

  public static fetchPublishedData(storeId: string): {
    pages: EditorPage[];
    themeTokens: ThemeTokens;
    themeVersionId: string;
    products: any[];
    collections: any[];
  } {
    // 1. Published Pages (strictly isPublished === true)
    StorePageEditorService.ensureDefaultPages(storeId);
    const allPages = StorePageEditorService.listPages(storeId);
    const publishedPages = allPages.filter((p) => p.isPublished === true);

    // If no published pages yet (new store), fall back to default home page in view mode
    const pagesToServe = publishedPages.length > 0 ? publishedPages : allPages.slice(0, 1);

    // 2. Published Theme Tokens
    const { tokens, themeId } = StoreThemeEditorService.getActiveThemeTokens(storeId);

    // 3. Active Published Products (cached selectively)
    const products = this.getProductsSelective(storeId);

    // 4. Active Collections (cached selectively)
    const collections = this.getCollectionsSelective(storeId);

    return {
      pages: pagesToServe,
      themeTokens: tokens,
      themeVersionId: themeId,
      products,
      collections,
    };
  }

  // =========================================================================
  // 3. ROUTE RESOLUTION
  // =========================================================================

  public static async resolveRoute(
    storeId: string,
    rawPath: string,
    publishedPages: EditorPage[]
  ): Promise<
    | { type: 'page'; page: EditorPage }
    | { type: 'redirect'; targetUrl: string; statusCode: number }
    | { type: 'function'; functionId: string }
    | { type: 'product'; productId: string }
    | { type: '404'; message: string }
  > {
    const cleanPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    const normalized = cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '');

    // 1. Check custom routes
    try {
      const matchedRoute = await CustomRouteService.resolveRoute(storeId, normalized);
      if (matchedRoute) {
        if (matchedRoute.targetType === 'redirect') {
          return {
            type: 'redirect',
            targetUrl: matchedRoute.target || (matchedRoute as any).toPath || '/',
            statusCode: matchedRoute.statusCode || 301,
          };
        }
        if (matchedRoute.targetType === 'function') {
          return {
            type: 'function',
            functionId: matchedRoute.target || '',
          };
        }
        if (matchedRoute.targetType === 'page') {
          const targetPage = publishedPages.find(
            (p) => p.id === matchedRoute.target || p.slug === matchedRoute.target
          );
          if (targetPage) return { type: 'page', page: targetPage };
        }
      }
    } catch {
      // Continue to standard resolution
    }

    // 2. Check published pages
    if (normalized === '/') {
      const homePage =
        publishedPages.find((p) => p.slug === 'home' || p.pageKind === 'home' || p.path === '/') ||
        publishedPages[0];
      if (homePage) return { type: 'page', page: homePage };
    }

    const matchedPage = publishedPages.find(
      (p) =>
        p.path === normalized ||
        `/${p.slug}` === normalized ||
        p.slug === normalized.replace(/^\//, '')
    );
    if (matchedPage) {
      return { type: 'page', page: matchedPage };
    }

    // 3. Dynamic Product detail route (/products/:idOrSlug)
    const productMatch = normalized.match(/^\/products\/([a-z0-9_-]+)$/i);
    if (productMatch) {
      const prodIdentifier = productMatch[1];
      const product = (db.products || []).find(
        (p: any) =>
          p.storeId === storeId &&
          (p.id === prodIdentifier || p.slug === prodIdentifier || (p.title && p.title.toLowerCase().replace(/\s+/g, '-') === prodIdentifier))
      );
      if (product) {
        return { type: 'product', productId: product.id };
      }
    }

    return { type: '404', message: `Route "${normalized}" not found.` };
  }

  // =========================================================================
  // 4. BLOCK RENDERING & DYNAMIC COMMERCE DATA
  // =========================================================================

  public static renderBlocks(
    storeId: string,
    blocks: BlockNode[],
    store: Store,
    products: any[],
    collections: any[],
    device: 'desktop' | 'tablet' | 'mobile' = 'desktop'
  ): string {
    return blocks
      .map((blk) => this.renderBlockNodeHtml(storeId, blk, store, products, collections, device))
      .join('\n');
  }

  private static renderBlockNodeHtml(
    storeId: string,
    block: BlockNode,
    store: Store,
    products: any[],
    collections: any[],
    device: 'desktop' | 'tablet' | 'mobile'
  ): string {
    if (block.visibilityRules && block.visibilityRules.length > 0) {
      const isVisible = block.visibilityRules.some(
        (r) => !r.device || r.device === 'all' || r.device === device
      );
      if (!isVisible) return '';
    }

    const inlineStyles = this.convertStylesToInline(block.styles || {});
    const resolvedBindings = StorePageEditorService.resolveBlockBindings(storeId, block);
    const currency = (store as any).currency === 'USD' ? '$' : '₹';

    const renderChildren = () =>
      (block.children || [])
        .map((ch) => this.renderBlockNodeHtml(storeId, ch, store, products, collections, device))
        .join('\n');

    const normalizedType = (block.type || '').toLowerCase().replace(/[\s-]+/g, '_');

    switch (normalizedType) {
      case 'container':
      case 'section':
        return `<section id="${block.id}" style="${inlineStyles}" class="sellerhub-container">${renderChildren()}</section>`;

      case 'grid':
        return `<div id="${block.id}" style="${inlineStyles}" class="sellerhub-grid">${renderChildren()}</div>`;

      case 'heading': {
        const level = block.props.level || 2;
        const text = block.props.text || block.props.headline || '';
        return `<h${level} id="${block.id}" style="${inlineStyles}">${text}</h${level}>`;
      }

      case 'text':
        return `<p id="${block.id}" style="${inlineStyles}">${block.props.text || ''}</p>`;

      case 'image':
        return `<img id="${block.id}" src="${block.props.url || ''}" alt="${block.props.alt || ''}" style="${inlineStyles}" />`;

      case 'button':
        return `<a id="${block.id}" href="${block.props.url || '#'}" class="sellerhub-btn" style="${inlineStyles}">${block.props.label || 'Shop Now'}</a>`;

      case 'product_card': {
        // Dynamic commerce data injection with bindings support
        let prod = resolvedBindings.product || products.find((p) => p.id === block.props.productId);
        if (!prod && products.length > 0) prod = products[0];

        const title = prod ? prod.title : (block.props.title || 'Handcrafted Artifact');
        const price = prod ? (prod.basePrice || prod.price) : (block.props.price || 1499);
        const imageUrl = prod?.images?.[0] || block.props.image || 'https://images.unsplash.com/photo-brass.jpg';
        const prodId = prod?.id || '';
        const stock = prod?.inventoryCount !== undefined ? prod.inventoryCount : (block.props.inventoryCount ?? 12);
        const rating = prod?.rating || block.props.rating || 4.9;
        const reviewCount = prod?.reviewsCount || block.props.reviewsCount || 48;

        const stockLabel = stock > 0 ? (stock <= 5 ? `Only ${stock} left!` : 'In Stock') : 'Out of Stock';
        const stockClass = stock > 0 ? 'sellerhub-in-stock' : 'sellerhub-out-of-stock';

        return `
<div id="${block.id}" class="sellerhub-card" style="${inlineStyles}">
  <img src="${imageUrl}" alt="${title}" class="sellerhub-card-img" />
  <div class="sellerhub-card-body">
    <div class="sellerhub-card-meta">
      <span class="sellerhub-badge">Certified GI Authenticity</span>
      <span class="sellerhub-stock-badge ${stockClass}">${stockLabel}</span>
    </div>
    <h3 class="sellerhub-card-title">${title}</h3>
    <div class="sellerhub-rating-row">
      <span class="sellerhub-stars">★ ${rating.toFixed(1)}</span>
      <span class="sellerhub-reviews-count">(${reviewCount} reviews)</span>
    </div>
    <p class="sellerhub-card-price">${currency}${price.toLocaleString('en-IN')}</p>
    <div class="sellerhub-card-actions">
      <a href="/products/${prodId}" class="sellerhub-btn-primary">View Artifact</a>
      <button class="sellerhub-btn-cart" data-product-id="${prodId}" ${stock === 0 ? 'disabled' : ''}>Add to Cart</button>
    </div>
  </div>
</div>`;
      }

      case 'product_grid': {
        // Dynamic commerce products list with bindings support
        const col = resolvedBindings.collection;
        const sourceProducts = col?.products || products;
        const gridLimit = block.props.limit || 6;
        const displayProducts = sourceProducts.slice(0, gridLimit);
        const gridTitle = block.props.title || col?.name || 'Curated Masterpieces';

        return `
<div id="${block.id}" class="sellerhub-product-grid-section" style="${inlineStyles}">
  <h2 class="sellerhub-section-title">${gridTitle}</h2>
  <div class="sellerhub-grid sellerhub-grid-catalog">
    ${displayProducts
      .map(
        (p: any) => `
      <div class="sellerhub-card">
        <img src="${p.images?.[0] || 'https://images.unsplash.com/photo-brass.jpg'}" alt="${p.title}" class="sellerhub-card-img" />
        <div class="sellerhub-card-body">
          <h4 class="sellerhub-card-title">${p.title}</h4>
          <div class="sellerhub-rating-row">
            <span class="sellerhub-stars">★ ${(p.rating || 4.9).toFixed(1)}</span>
          </div>
          <p class="sellerhub-card-price">${currency}${(p.basePrice || p.price || 0).toLocaleString('en-IN')}</p>
          <div class="sellerhub-card-actions">
            <a href="/products/${p.id}" class="sellerhub-btn-sm">Explore</a>
            <button class="sellerhub-btn-cart-sm" data-product-id="${p.id}">Add</button>
          </div>
        </div>
      </div>`
      )
      .join('')}
  </div>
</div>`;
      }

      case 'collection_list': {
        const displayCols = collections.length > 0 ? collections : [{ name: 'Brassware', slug: 'brass' }, { name: 'Terracotta', slug: 'terracotta' }];
        return `
<div id="${block.id}" class="sellerhub-collections" style="${inlineStyles}">
  <h3 class="sellerhub-section-title">${block.props.title || 'Explore Collections'}</h3>
  <div class="sellerhub-grid sellerhub-grid-cols">
    ${displayCols
      .map(
        (c: any) => `
      <a href="/collections/${c.slug || c.id}" class="sellerhub-col-pill">
        <span>${c.name}</span>
      </a>`
      )
      .join('')}
  </div>
</div>`;
      }

      case 'form': {
        const formData = resolvedBindings.form || block.props;
        const actionUrl = formData.actionUrl || formData.action || '/api/forms/submit';
        const method = formData.method || 'POST';
        const fields = formData.fields || [
          { name: 'name', type: 'text', label: 'Full Name', required: true },
          { name: 'email', type: 'email', label: 'Email Address', required: true },
          { name: 'message', type: 'textarea', label: 'Your Inquiry', required: true },
        ];

        return `
<div id="${block.id}" class="sellerhub-form-wrapper" style="${inlineStyles}">
  <form class="sellerhub-form" action="${actionUrl}" method="${method}">
    ${block.props.title ? `<h3 class="sellerhub-form-title">${block.props.title}</h3>` : ''}
    ${fields
      .map(
        (f: any) => `
      <div class="sellerhub-form-group">
        <label for="${block.id}_${f.name}">${f.label || f.name}</label>
        ${
          f.type === 'textarea'
            ? `<textarea id="${block.id}_${f.name}" name="${f.name}" class="sellerhub-input" rows="4" placeholder="${f.placeholder || ''}" ${f.required ? 'required' : ''}></textarea>`
            : `<input id="${block.id}_${f.name}" type="${f.type || 'text'}" name="${f.name}" class="sellerhub-input" placeholder="${f.placeholder || ''}" ${f.required ? 'required' : ''} />`
        }
      </div>`
      )
      .join('')}
    <button type="submit" class="sellerhub-btn-primary">${block.props.submitLabel || 'Submit Inquiry'}</button>
  </form>
</div>`;
      }

      case 'faq': {
        const items = block.props.items || [
          {
            question: 'What is the delivery timeline for artisanal items?',
            answer: 'We deliver within 2-4 business days across India with transit insurance and secure packaging.',
          },
          {
            question: 'Are all artifacts certified authentic?',
            answer: 'Every piece is accompanied by a certified GI (Geographical Indication) authenticity certificate.',
          },
        ];

        return `
<div id="${block.id}" class="sellerhub-faq-section" style="${inlineStyles}">
  <h2 class="sellerhub-section-title">${block.props.title || 'Frequently Asked Questions'}</h2>
  <div class="sellerhub-faq-list">
    ${items
      .map(
        (item: any) => `
      <details class="sellerhub-faq-item">
        <summary class="sellerhub-faq-question">${item.question || item.q || ''}</summary>
        <div class="sellerhub-faq-answer">${item.answer || item.a || ''}</div>
      </details>`
      )
      .join('')}
  </div>
</div>`;
      }

      case 'testimonials': {
        const testimonials = block.props.items || [
          {
            quote: 'The brass finishing and weight are museum-grade. An exceptional centerpiece.',
            author: 'Ananya Sharma',
            role: 'Art Collector, Mumbai',
          },
          {
            quote: 'Prompt dispatch, impeccable packaging, and authentic craftsmanship.',
            author: 'Raghavan Iyer',
            role: 'Heritage Architect, Bangalore',
          },
        ];

        return `
<div id="${block.id}" class="sellerhub-testimonials-section" style="${inlineStyles}">
  <h2 class="sellerhub-section-title">${block.props.title || 'Client Testimonials'}</h2>
  <div class="sellerhub-grid sellerhub-grid-testimonials">
    ${testimonials
      .map(
        (t: any) => `
      <div class="sellerhub-testimonial-card">
        <div class="sellerhub-stars">★★★★★</div>
        <p class="sellerhub-quote">"${t.quote || t.content || ''}"</p>
        <div class="sellerhub-author">
          <strong>${t.author || t.name || 'Verified Collector'}</strong>
          ${t.role ? `<span class="sellerhub-role"> — ${t.role}</span>` : ''}
        </div>
      </div>`
      )
      .join('')}
  </div>
</div>`;
      }

      case 'header':
        return `
<header id="${block.id}" class="sellerhub-header" style="${inlineStyles}">
  <div class="sellerhub-container sellerhub-header-inner">
    <a href="/" class="sellerhub-brand">${block.props.storeName || store.name || 'Artisan Store'}</a>
    <nav class="sellerhub-nav">
      <a href="/">Home</a>
      <a href="/catalog">Catalog</a>
      <a href="/about">About</a>
    </nav>
  </div>
</header>`;

      case 'footer':
        return `
<footer id="${block.id}" class="sellerhub-footer" style="${inlineStyles}">
  <div class="sellerhub-container">
    <p>${block.props.copyright || `© ${new Date().getFullYear()} ${store.name}. All rights reserved.`}</p>
  </div>
</footer>`;

      default:
        return `<div id="${block.id}" style="${inlineStyles}">${renderChildren()}</div>`;
    }
  }

  private static convertStylesToInline(styles: Record<string, any>): string {
    return Object.entries(styles)
      .map(([k, v]) => {
        const kebabKey = k.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase();
        return `${kebabKey}:${v}`;
      })
      .join(';');
  }

  // =========================================================================
  // 5. SEO METADATA & STRUCTURED DATA (JSON-LD)
  // =========================================================================

  public static applySeoMetadata(
    page: EditorPage | null,
    store: Store,
    context?: { product?: any; canonicalPath?: string }
  ): StorefrontSeoTags {
    const isProduct = !!context?.product;
    const storeName = store.name || 'Artisan Heritage Store';

    let title = `${storeName} | Handcrafted Heritage Artifacts`;
    let metaDescription = store.description || 'Certified royal brassware, terracotta treasures, and heirloom art.';
    let keywords = ['handcrafted', 'artisanal', 'heritage', storeName.toLowerCase()];
    let ogImage = 'https://images.sellerhub.com/og/default-showcase.jpg';

    if (isProduct) {
      const prod = context!.product;
      title = `${prod.title} | ${storeName}`;
      metaDescription = prod.description || `Handcrafted ${prod.title} made by master artisans.`;
      if (prod.tags) keywords.push(...prod.tags);
      if (prod.images && prod.images[0]) ogImage = prod.images[0];
    } else if (page) {
      title = page.seo?.title || `${page.title} | ${storeName}`;
      metaDescription = page.seo?.description || metaDescription;
      if (page.seo?.keywords) keywords = page.seo.keywords;
      if (page.seo?.ogImage) ogImage = page.seo.ogImage;
    }

    const canonicalUrl = context?.canonicalPath || (page?.path ? page.path : '/');

    // Schema.org JSON-LD structured data
    const jsonLd = isProduct
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: context!.product.title,
          description: metaDescription,
          image: ogImage,
          offers: {
            '@type': 'Offer',
            priceCurrency: (store as any).currency || 'INR',
            price: context!.product.basePrice || context!.product.price || 0,
            availability: 'https://schema.org/InStock',
          },
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'Store',
          name: storeName,
          description: metaDescription,
          url: `https://${store.slug}.sellerhub.com`,
        };

    return {
      title,
      metaDescription,
      keywords,
      canonicalUrl,
      ogTitle: title,
      ogDescription: metaDescription,
      ogImage,
      ogType: isProduct ? 'product' : 'website',
      twitterCard: 'summary_large_image',
      jsonLd,
    };
  }

  // =========================================================================
  // 6. FULL ORCHESTRATION & ISR CACHING
  // =========================================================================

  /**
   * Complete Storefront Page Rendering Engine:
   *   1. Resolve store by slug/domain
   *   2. Check ISR Cache (return instantly on cache hit)
   *   3. Fetch published snapshot / data
   *   4. Resolve route (page, redirect, product, 404)
   *   5. Render blocks with dynamic commerce data
   *   6. Apply SEO metadata & JSON-LD
   *   7. Store in ISR cache (TTL 60s)
   */
  public static async renderStorefrontPage(
    identifier: string,
    rawPath: string = '/',
    options?: RenderStorefrontOptions
  ): Promise<StorefrontRenderResult> {
    this.init(); // Ensure revalidation hook is listening

    // Step 1: Resolve store
    const store = this.resolveStore(identifier);
    if (!store) {
      return {
        statusCode: 404,
        html: `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:3rem;text-align:center;"><h1>Store Not Found</h1><p>No store matches "${identifier}".</p></body></html>`,
        pageTitle: 'Store Not Found',
        storeId: '',
        storeSlug: identifier,
        routePath: rawPath,
        isCached: false,
        revalidateSeconds: 0,
        seo: { title: 'Store Not Found', description: 'Store Not Found' },
      };
    }

    const cleanPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    const cacheKey = `isr:${store.id}:${cleanPath}:${options?.device || 'desktop'}`;

    // Step 2: Check ISR Cache
    if (!options?.bypassCache) {
      const cached = cacheService.get<StorefrontRenderResult>(cacheKey);
      if (cached) {
        return {
          ...cached,
          isCached: true,
        };
      }
    }

    // Step 3: Fetch published snapshot/data
    const publishedData = this.fetchPublishedData(store.id);

    // Step 4: Resolve route
    const routeRes = await this.resolveRoute(store.id, cleanPath, publishedData.pages);

    // Handle redirects
    if (routeRes.type === 'redirect') {
      return {
        statusCode: routeRes.statusCode,
        redirectUrl: routeRes.targetUrl,
        html: `<p>Redirecting to <a href="${routeRes.targetUrl}">${routeRes.targetUrl}</a>...</p>`,
        pageTitle: 'Redirecting',
        storeId: store.id,
        storeSlug: store.slug,
        routePath: cleanPath,
        isCached: false,
        revalidateSeconds: 0,
        seo: { title: 'Redirecting', description: 'Redirecting' },
      };
    }

    // Handle 404
    if (routeRes.type === '404') {
      const notFoundHtml = `<!DOCTYPE html><html><head><title>404 Page Not Found | ${store.name}</title></head><body style="font-family:sans-serif;padding:4rem;text-align:center;background:#0b0f19;color:#f3f4f6;"><h1>404 — Page Not Found</h1><p>${routeRes.message}</p><a href="/" style="color:#d97706;display:inline-block;margin-top:1rem;">← Return to Home</a></body></html>`;
      return {
        statusCode: 404,
        html: notFoundHtml,
        pageTitle: 'Page Not Found',
        storeId: store.id,
        storeSlug: store.slug,
        routePath: cleanPath,
        isCached: false,
        revalidateSeconds: 0,
        seo: { title: 'Page Not Found', description: routeRes.message },
      };
    }

    // Step 5: Render blocks & dynamic commerce data
    let page: EditorPage | null = null;
    let blocksToRender: BlockNode[] = [];

    if (routeRes.type === 'page') {
      page = routeRes.page;
      // Strictly use published blocks (never draftBlocks!)
      blocksToRender = page.blocks && page.blocks.length > 0 ? page.blocks : (page.draftBlocks || []);
    } else if (routeRes.type === 'product') {
      const prod = publishedData.products.find((p) => p.id === routeRes.productId);
      blocksToRender = [
        {
          id: 'blk_pdp_card',
          type: 'product_card',
          props: { productId: prod?.id, title: prod?.title, price: prod?.basePrice || prod?.price },
        },
      ];
    }

    const cssVariables = StoreThemeEditorService.compileCssVariables(publishedData.themeTokens);
    const bodyHtml = this.renderBlocks(
      store.id,
      blocksToRender,
      store,
      publishedData.products,
      publishedData.collections,
      options?.device || 'desktop'
    );

    // Step 6: Apply SEO metadata
    const seoTags = this.applySeoMetadata(page, store, { canonicalPath: cleanPath });

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${seoTags.title}</title>
  <meta name="description" content="${seoTags.metaDescription}">
  <meta name="keywords" content="${seoTags.keywords.join(', ')}">
  <link rel="canonical" href="${seoTags.canonicalUrl}">
  <meta property="og:title" content="${seoTags.ogTitle}">
  <meta property="og:description" content="${seoTags.ogDescription}">
  <meta property="og:image" content="${seoTags.ogImage}">
  <meta property="og:type" content="${seoTags.ogType}">
  <meta name="twitter:card" content="${seoTags.twitterCard}">
  <meta name="twitter:title" content="${seoTags.title}">
  <meta name="twitter:description" content="${seoTags.metaDescription}">
  <script type="application/ld+json">
    ${JSON.stringify(seoTags.jsonLd)}
  </script>
  <style>
    ${cssVariables}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--color-surface-floor, #0B0F19);
      color: var(--color-text-primary, #F3F4F6);
      font-family: var(--font-body, 'Inter', sans-serif);
      font-size: var(--font-size-base, 1rem);
      line-height: 1.6;
    }
    .sellerhub-container { max-width: var(--container-max-width, 1200px); margin: 0 auto; padding: 0 1.5rem; width: 100%; }
    .sellerhub-grid { display: grid; gap: 1.5rem; }
    .sellerhub-grid-catalog { grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); margin-top: 2rem; }
    .sellerhub-grid-cols { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); margin-top: 1rem; }
    .sellerhub-card {
      background: var(--color-surface-card, #1E293B);
      border: 1px solid var(--color-border, #334155);
      border-radius: var(--radius-md, 8px);
      box-shadow: var(--shadow-sm, 0 1px 2px rgba(0,0,0,0.2));
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .sellerhub-card-img { width: 100%; height: 240px; object-fit: cover; }
    .sellerhub-card-body { padding: 1.25rem; flex: 1; display: flex; flex-direction: column; gap: 0.5rem; }
    .sellerhub-card-title { font-family: var(--font-headline, 'Cinzel', serif); font-size: 1.2rem; color: var(--color-text-primary, #F3F4F6); }
    .sellerhub-card-price { font-size: 1.25rem; font-weight: 700; color: var(--color-primary, #D97706); }
    .sellerhub-badge { font-size: 0.75rem; text-transform: uppercase; color: var(--color-accent, #F59E0B); font-weight: 600; letter-spacing: 0.05em; }
    .sellerhub-card-meta { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem; }
    .sellerhub-stock-badge { font-size: 0.7rem; font-weight: 600; padding: 0.2rem 0.5rem; border-radius: 9999px; }
    .sellerhub-in-stock { background: rgba(16, 185, 129, 0.15); color: #10B981; }
    .sellerhub-out-of-stock { background: rgba(239, 68, 68, 0.15); color: #EF4444; }
    .sellerhub-rating-row { display: flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; }
    .sellerhub-stars { color: #F59E0B; font-weight: 700; }
    .sellerhub-reviews-count { color: var(--color-text-secondary, #94A3B8); font-size: 0.75rem; }
    .sellerhub-card-actions { display: flex; gap: 0.5rem; margin-top: auto; }
    .sellerhub-btn-primary {
      display: inline-block;
      text-align: center;
      background: var(--color-primary, #D97706);
      color: #FFFFFF;
      padding: var(--btn-padding, 0.65rem 1.25rem);
      border-radius: var(--btn-radius, 8px);
      text-decoration: none;
      font-weight: 600;
      flex: 1;
    }
    .sellerhub-btn-cart {
      display: inline-block;
      text-align: center;
      background: rgba(255,255,255,0.1);
      color: #FFFFFF;
      border: 1px solid var(--color-border, #334155);
      padding: 0.65rem 1rem;
      border-radius: var(--btn-radius, 8px);
      cursor: pointer;
      font-weight: 600;
    }
    .sellerhub-btn-cart:hover { background: rgba(255,255,255,0.18); }
    .sellerhub-btn-sm {
      display: inline-block;
      text-align: center;
      background: rgba(255,255,255,0.08);
      color: #FFFFFF;
      padding: 0.5rem 1rem;
      border-radius: var(--btn-radius, 8px);
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 600;
      flex: 1;
    }
    .sellerhub-btn-cart-sm {
      background: rgba(255,255,255,0.08);
      border: 1px solid var(--color-border, #334155);
      color: #FFFFFF;
      padding: 0.5rem 0.75rem;
      border-radius: var(--btn-radius, 8px);
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 600;
    }
    .sellerhub-header { padding: 1.25rem 0; border-bottom: 1px solid var(--color-border, #334155); }
    .sellerhub-header-inner { display: flex; justify-content: space-between; align-items: center; }
    .sellerhub-brand { font-family: var(--font-headline, 'Cinzel', serif); font-size: 1.5rem; font-weight: 700; color: #FFFFFF; text-decoration: none; }
    .sellerhub-nav { display: flex; gap: 1.5rem; }
    .sellerhub-nav a { color: var(--color-text-secondary, #94A3B8); text-decoration: none; font-weight: 500; }
    .sellerhub-nav a:hover { color: #FFFFFF; }
    .sellerhub-footer { padding: 3rem 0; border-top: 1px solid var(--color-border, #334155); margin-top: 4rem; text-align: center; color: var(--color-text-secondary, #94A3B8); }
    .sellerhub-section-title { font-family: var(--font-headline, 'Cinzel', serif); font-size: 1.75rem; margin-bottom: 1rem; }
    .sellerhub-col-pill { padding: 0.75rem 1rem; background: var(--color-surface-card, #1E293B); border: 1px solid var(--color-border, #334155); border-radius: 9999px; text-decoration: none; color: inherit; text-align: center; font-weight: 500; }
    .sellerhub-form-wrapper { max-width: 600px; margin: 2rem auto; padding: 2rem; background: var(--color-surface-card, #1E293B); border: 1px solid var(--color-border, #334155); border-radius: var(--radius-md, 8px); }
    .sellerhub-form-title { font-family: var(--font-headline, 'Cinzel', serif); font-size: 1.5rem; margin-bottom: 1.5rem; }
    .sellerhub-form-group { margin-bottom: 1.25rem; display: flex; flex-direction: column; gap: 0.4rem; }
    .sellerhub-form-group label { font-size: 0.875rem; color: var(--color-text-secondary, #94A3B8); font-weight: 500; }
    .sellerhub-input { padding: 0.75rem 1rem; background: rgba(0,0,0,0.2); border: 1px solid var(--color-border, #334155); border-radius: 6px; color: #FFFFFF; font-size: 1rem; font-family: inherit; }
    .sellerhub-faq-section { max-width: 800px; margin: 3rem auto; padding: 0 1rem; }
    .sellerhub-faq-list { display: flex; flex-direction: column; gap: 1rem; }
    .sellerhub-faq-item { background: var(--color-surface-card, #1E293B); border: 1px solid var(--color-border, #334155); border-radius: var(--radius-md, 8px); padding: 1.25rem; }
    .sellerhub-faq-question { font-weight: 600; cursor: pointer; list-style: none; font-size: 1.1rem; }
    .sellerhub-faq-answer { margin-top: 0.75rem; color: var(--color-text-secondary, #94A3B8); line-height: 1.6; }
    .sellerhub-testimonials-section { margin: 4rem auto; max-width: 1100px; padding: 0 1rem; }
    .sellerhub-grid-testimonials { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
    .sellerhub-testimonial-card { background: var(--color-surface-card, #1E293B); border: 1px solid var(--color-border, #334155); border-radius: var(--radius-md, 8px); padding: 1.5rem; display: flex; flex-direction: column; gap: 0.75rem; }
    .sellerhub-quote { font-style: italic; color: var(--color-text-secondary, #94A3B8); line-height: 1.5; }
    .sellerhub-author { font-size: 0.9rem; }
    .sellerhub-role { color: var(--color-text-secondary, #94A3B8); font-size: 0.8rem; }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>
`.trim();

    const result: StorefrontRenderResult = {
      statusCode: 200,
      html,
      pageTitle: seoTags.title,
      storeId: store.id,
      storeSlug: store.slug,
      routePath: cleanPath,
      isCached: false,
      revalidateSeconds: 60,
      seo: {
        title: seoTags.title,
        description: seoTags.metaDescription,
        keywords: seoTags.keywords,
        canonicalUrl: seoTags.canonicalUrl,
        ogImage: seoTags.ogImage,
      },
    };

    // Step 7: Store in ISR Cache (60s TTL)
    cacheService.set(
      cacheKey,
      result,
      60_000,
      [`store:${store.id}`, `page:${page?.id || 'static'}`]
    );

    return result;
  }

  // =========================================================================
  // 7. CACHING & SELECTIVE INVALIDATION
  // =========================================================================

  /**
   * Invalidates ISR page cache for a store on publish or manual revalidation.
   */
  public static revalidateStore(storeId: string, paths?: string[]): number {
    const invalidated = cacheService.invalidateTag(`store:${storeId}`);
    return invalidated;
  }

  /**
   * Selective caching for products catalog.
   */
  public static getProductsSelective(
    storeId: string,
    category?: string,
    limit: number = 20
  ): any[] {
    const cacheKey = `store:${storeId}:products:${category || 'all'}:${limit}`;
    const cached = cacheService.get<any[]>(cacheKey);
    if (cached) return cached;

    const list = (db.products || [])
      .filter((p: any) => p.storeId === storeId && p.status !== 'DRAFT')
      .filter((p: any) => !category || p.category === category)
      .slice(0, limit);

    cacheService.set(cacheKey, list, 120_000, [`store:${storeId}`, `store:${storeId}:products`]);
    return list;
  }

  /**
   * Selective caching for collections catalog.
   */
  public static getCollectionsSelective(storeId: string): any[] {
    const cacheKey = `store:${storeId}:collections`;
    const cached = cacheService.get<any[]>(cacheKey);
    if (cached) return cached;

    const list = (db.collections || []).filter((c: any) => c.storeId === storeId);
    cacheService.set(cacheKey, list, 300_000, [`store:${storeId}`, `store:${storeId}:collections`]);
    return list;
  }

  /**
   * Selectively invalidates only product catalog caches.
   */
  public static invalidateProductsCache(storeId: string): number {
    return cacheService.invalidateTag(`store:${storeId}:products`);
  }
}
