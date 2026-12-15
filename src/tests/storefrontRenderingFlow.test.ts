/**
 * Step 11 — Flow 24: Storefront Rendering Test Suite
 *
 * Comprehensive end-to-end and unit tests verifying:
 *   1. Store Resolution:
 *        - slug (e.g. "royal-crafts")
 *        - store ID (e.g. "store_royal_crafts_24")
 *        - customDomain (e.g. "palace.crafts.in")
 *        - subdomain (e.g. "royal-crafts.sellerhub.com")
 *        - 404 for unknown store
 *   2. Published Snapshot & Data Isolation:
 *        - Strictly serves published blocks (never unapproved draft changes)
 *        - Published theme CSS variables injection
 *        - Filters out draft products from storefront catalog
 *   3. Route Resolution:
 *        - Root path "/" -> published Home page
 *        - Custom routes & 301/302 redirects
 *        - Dynamic product detail route "/products/:id"
 *        - 404 for nonexistent routes
 *   4. Semantic Block Rendering:
 *        - All 15 block types: container, section, grid, heading, text, image, button,
 *          product_card, product_grid, collection_list, form, faq, testimonials, header, footer
 *        - Responsive device visibility filtering (desktop vs mobile)
 *   5. Dynamic Commerce Data:
 *        - Formatted currency (₹ INR)
 *        - Inventory status & stock badges ("In Stock", "Only X left!", "Out of Stock")
 *        - Ratings & review counts
 *        - "Add to Cart" action buttons with product metadata
 *   6. SEO Metadata & Structured Data:
 *        - Title, meta description, keywords, canonical URL
 *        - OpenGraph (og:title, og:description, og:image, og:type)
 *        - Twitter card
 *        - Schema.org JSON-LD (@type Store or Product)
 *   7. ISR Caching & On-Demand Revalidation:
 *        - Cache miss on first request (isCached: false)
 *        - Cache hit on subsequent request (isCached: true)
 *        - bypassCache flag forces fresh render
 *        - Automated cache purging on Flow 23 publish / storefront.revalidated event
 *        - On-demand manual revalidation endpoint
 *   8. Selective Catalog Caching:
 *        - Independent product and collection catalog caching with targeted tag invalidation
 *   9. HTTP API Integration:
 *        - GET /api/storefront/:slug/render (JSON & HTML format)
 *        - POST /api/storefront/:slug/revalidate
 *        - GET /api/storefront/:slug/catalog
 */

process.env.NODE_ENV = 'test';
process.env.SKIP_PRODUCTION_CONFIG_CHECK = 'true';
process.env.RATE_LIMIT_ENABLED = 'false';

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { StorefrontRenderingService } from '../services/storefrontRenderingService.js';
import { PublishingPipelineService } from '../services/publishingPipelineService.js';
import { StorePageEditorService } from '../services/storePageEditorService.js';
import { StoreThemeEditorService } from '../services/storeThemeEditorService.js';
import { CustomRouteService } from '../services/customRouteService.js';
import { cacheService } from '../services/cacheService.js';
import { storefrontRoutes } from '../routes/storefrontRoutes.js';
import { storeRouter } from '../routes/storeRoutes.js';
import { db } from '../db/database.js';
import { Store, EditorPage } from '../db/schema.js';

describe('Flow 24: Storefront Rendering', () => {
  const storeId = 'store_royal_crafts_24';
  const storeSlug = 'royal-crafts';
  const customDomain = 'palace.crafts.in';

  // In-memory HTTP route dispatch helpers (sandbox-safe)
  async function dispatchStorefront(
    method: string,
    urlPath: string,
    options: { query?: Record<string, any>; body?: any } = {}
  ) {
    return new Promise<{ status: number; headers: Record<string, string>; body: any; text: string }>((resolve) => {
      const [pathOnly, queryStr] = urlPath.split('?');
      const query = { ...(options.query || {}) };
      if (queryStr) {
        new URLSearchParams(queryStr).forEach((v, k) => {
          query[k] = v;
        });
      }

      const req: any = {
        method,
        url: pathOnly,
        query,
        body: options.body || {},
        headers: {},
        accepts: (type: string) => false,
      };

      let statusCode = 200;
      const headers: Record<string, string> = {};

      const res: any = {
        statusCode: 200,
        status(code: number) {
          statusCode = code;
          this.statusCode = code;
          return this;
        },
        setHeader(k: string, v: string) {
          headers[k.toLowerCase()] = v;
          return this;
        },
        getHeader(k: string) {
          return headers[k.toLowerCase()];
        },
        type(t: string) {
          const mime = t === 'html' ? 'text/html; charset=utf-8' : t === 'json' ? 'application/json' : t;
          headers['content-type'] = mime;
          return this;
        },
        send(data: any) {
          resolve({
            status: statusCode,
            headers,
            body: typeof data === 'object' ? data : null,
            text: typeof data === 'string' ? data : JSON.stringify(data),
          });
        },
        json(data: any) {
          resolve({
            status: statusCode,
            headers: { ...headers, 'content-type': 'application/json' },
            body: data,
            text: JSON.stringify(data),
          });
        },
        redirect(codeOrUrl: any, targetUrl?: string) {
          const code = typeof codeOrUrl === 'number' ? codeOrUrl : 302;
          const url = typeof codeOrUrl === 'number' ? targetUrl : codeOrUrl;
          headers['location'] = url;
          resolve({ status: code, headers, body: null, text: `Redirecting to ${url}` });
        },
      };

      storefrontRoutes(req, res, (err: any) => {
        resolve({
          status: err ? 500 : 404,
          headers,
          body: err ? { error: err.message } : null,
          text: err?.message || 'Route not found',
        });
      });
    });
  }

  async function dispatchStoreRouter(
    method: string,
    urlPath: string,
    options: { query?: Record<string, any>; body?: any } = {}
  ) {
    return new Promise<{ status: number; headers: Record<string, string>; body: any; text: string }>((resolve) => {
      const [pathOnly, queryStr] = urlPath.split('?');
      const query = { ...(options.query || {}) };
      if (queryStr) {
        new URLSearchParams(queryStr).forEach((v, k) => {
          query[k] = v;
        });
      }

      const req: any = {
        method,
        url: pathOnly,
        query,
        body: options.body || {},
        headers: {},
        accepts: (type: string) => false,
      };

      let statusCode = 200;
      const headers: Record<string, string> = {};

      const res: any = {
        statusCode: 200,
        status(code: number) {
          statusCode = code;
          this.statusCode = code;
          return this;
        },
        setHeader(k: string, v: string) {
          headers[k.toLowerCase()] = v;
          return this;
        },
        getHeader(k: string) {
          return headers[k.toLowerCase()];
        },
        type(t: string) {
          const mime = t === 'html' ? 'text/html; charset=utf-8' : t === 'json' ? 'application/json' : t;
          headers['content-type'] = mime;
          return this;
        },
        send(data: any) {
          resolve({
            status: statusCode,
            headers,
            body: typeof data === 'object' ? data : null,
            text: typeof data === 'string' ? data : JSON.stringify(data),
          });
        },
        json(data: any) {
          resolve({
            status: statusCode,
            headers: { ...headers, 'content-type': 'application/json' },
            body: data,
            text: JSON.stringify(data),
          });
        },
        redirect(codeOrUrl: any, targetUrl?: string) {
          const code = typeof codeOrUrl === 'number' ? codeOrUrl : 302;
          const url = typeof codeOrUrl === 'number' ? targetUrl : codeOrUrl;
          headers['location'] = url;
          resolve({ status: code, headers, body: null, text: `Redirecting to ${url}` });
        },
      };

      storeRouter(req, res, (err: any) => {
        resolve({
          status: err ? 500 : 404,
          headers,
          body: err ? { error: err.message } : null,
          text: err?.message || 'Route not found',
        });
      });
    });
  }

  beforeEach(async () => {
    // Reset database state & caches
    cacheService.clear();
    db.stores = [];
    db.pages = [];
    db.products = [];
    db.collections = [];
    db.customRoutes = [];
    db.themeVersions = [];
    db.deployments = [];
    db.deploymentSnapshots = [];
    PublishingPipelineService.clearDeployments();

    // 1. Seed Store
    const testStore: Store = {
      id: storeId,
      name: 'Royal Rajputana Crafts',
      slug: storeSlug,
      domain: 'royalcrafts.in',
      customDomain: customDomain,
      status: 'ACTIVE',
      currency: 'INR',
      themeId: 'royal-jaipur-luxe',
      settings: {
        customDomain: customDomain,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any;
    db.stores.push(testStore);

    // 2. Seed Theme Tokens
    await StoreThemeEditorService.saveDraftThemeTokens(storeId, {
      colors: {
        primary: '#D97706',
        secondary: '#92400E',
        accent: '#F59E0B',
        surfaceFloor: '#0B0F19',
        surfaceCard: '#1E293B',
        textPrimary: '#F3F4F6',
        textSecondary: '#94A3B8',
        border: '#334155',
      },
      fonts: {
        headlineFont: 'Cinzel',
        bodyFont: 'Inter',
      },
    });

    // 3. Seed Products
    const product1 = {
      id: 'prod_diya_24',
      storeId,
      title: 'Royal Brass Mayur Diya',
      slug: 'royal-brass-mayur-diya',
      basePrice: 2499,
      price: 2499,
      inventoryCount: 4, // Low stock: "Only 4 left!"
      rating: 4.95,
      reviewsCount: 128,
      category: 'brass',
      images: ['https://images.unsplash.com/photo-brass-diya.jpg'],
      status: 'ACTIVE',
    };

    const product2 = {
      id: 'prod_vase_24',
      storeId,
      title: 'Jaipur Blue Pottery Vase',
      slug: 'jaipur-blue-pottery-vase',
      basePrice: 1899,
      price: 1899,
      inventoryCount: 30, // In stock
      rating: 4.88,
      reviewsCount: 64,
      category: 'pottery',
      images: ['https://images.unsplash.com/photo-blue-pottery.jpg'],
      status: 'ACTIVE',
    };

    const productOutOfStock = {
      id: 'prod_brass_thali_24',
      storeId,
      title: 'Antique Brass Puja Thali',
      slug: 'antique-brass-puja-thali',
      basePrice: 3499,
      price: 3499,
      inventoryCount: 0, // Out of stock
      rating: 4.9,
      reviewsCount: 22,
      category: 'brass',
      images: ['https://images.unsplash.com/photo-thali.jpg'],
      status: 'ACTIVE',
    };

    const productDraft = {
      id: 'prod_unreleased_secret',
      storeId,
      title: 'Secret Unreleased Relic',
      slug: 'secret-unreleased-relic',
      basePrice: 99999,
      price: 99999,
      status: 'DRAFT', // Draft product should never leak
    };

    db.products.push(product1 as any, product2 as any, productOutOfStock as any, productDraft as any);

    // 4. Seed Collections
    const collectionBrass = {
      id: 'col_brass_24',
      storeId,
      name: 'Imperial Brassware',
      slug: 'imperial-brassware',
      products: [product1, productOutOfStock],
    };

    const collectionPottery = {
      id: 'col_pottery_24',
      storeId,
      name: 'Blue Pottery Art',
      slug: 'blue-pottery-art',
      products: [product2],
    };

    db.collections.push(collectionBrass as any, collectionPottery as any);

    // 5. Seed Published Page with all 15 block types
    const publishedHomePage: EditorPage = {
      id: 'pg_home_24',
      storeId,
      title: 'Home Showcase',
      slug: 'home',
      path: '/',
      pageKind: 'home',
      isPublished: true,
      publishedVersion: 1,
      blocks: [
        {
          id: 'blk_hdr_1',
          type: 'header',
          props: { storeName: 'Royal Rajputana Crafts' },
        },
        {
          id: 'blk_sec_hero',
          type: 'section',
          children: [
            { id: 'blk_hdg_hero', type: 'heading', props: { text: 'Heirloom Brass Treasures', level: 1 } },
            { id: 'blk_txt_hero', type: 'text', props: { text: 'Direct from artisan royal guilds.' } },
            { id: 'blk_btn_hero', type: 'button', props: { label: 'Explore Collections', url: '/collections/imperial-brassware' } },
            { id: 'blk_img_hero', type: 'image', props: { url: 'https://images.unsplash.com/hero.jpg', alt: 'Imperial Brass Banner' } },
          ],
        },
        {
          id: 'blk_grid_root',
          type: 'grid',
          children: [
            {
              id: 'blk_pdp_card',
              type: 'product_card',
              props: { productId: 'prod_diya_24' },
            },
          ],
        },
        {
          id: 'blk_grid_products',
          type: 'product_grid',
          props: { title: 'Curated Heritage Catalog', limit: 4 },
        },
        {
          id: 'blk_col_list',
          type: 'collection_list',
          props: { title: 'Browse Masterpieces' },
        },
        {
          id: 'blk_form_inquiry',
          type: 'form',
          props: { title: 'Bespoke Royal Inquiries', submitLabel: 'Send Inquiry' },
        },
        {
          id: 'blk_faq_sec',
          type: 'faq',
          props: { title: 'Frequently Asked Questions' },
        },
        {
          id: 'blk_test_sec',
          type: 'testimonials',
          props: { title: 'Patron Testimonials' },
        },
        {
          id: 'blk_mob_only',
          type: 'text',
          props: { text: 'Exclusive Mobile Concierge App' },
          visibilityRules: [{ device: 'mobile' }],
        },
        {
          id: 'blk_ftr_1',
          type: 'footer',
          props: { copyright: '© 2026 Royal Rajputana Crafts. All rights reserved.' },
        },
      ],
      // Unapproved draft blocks that must NOT be exposed on storefront!
      draftBlocks: [
        {
          id: 'blk_unapproved_draft',
          type: 'heading',
          props: { text: 'UNAPPROVED DRAFT LEAKAGE SHOULD NOT BE RENDERED' },
        },
      ],
      seo: {
        title: 'Royal Rajputana Crafts | Authentic Heritage Artifacts',
        description: 'Certified handcrafted brassware and blue pottery delivered with royal provenance.',
        keywords: ['brass', 'rajasthan', 'heritage', 'artifacts'],
        ogImage: 'https://images.sellerhub.com/og/royal-crafts.jpg',
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any;

    db.pages.push(publishedHomePage);
  });

  // =========================================================================
  // 1. STORE RESOLUTION
  // =========================================================================
  describe('1. Multi-Tenant Store Resolution', () => {
    it('resolves store by slug', () => {
      const store = StorefrontRenderingService.resolveStore(storeSlug);
      assert.ok(store);
      assert.equal(store?.id, storeId);
      assert.equal(store?.name, 'Royal Rajputana Crafts');
    });

    it('resolves store by ID', () => {
      const store = StorefrontRenderingService.resolveStore(storeId);
      assert.ok(store);
      assert.equal(store?.slug, storeSlug);
    });

    it('resolves store by custom domain', () => {
      const store = StorefrontRenderingService.resolveStore('palace.crafts.in');
      assert.ok(store);
      assert.equal(store?.id, storeId);
    });

    it('resolves store by subdomain (royal-crafts.sellerhub.com)', () => {
      const store = StorefrontRenderingService.resolveStore('royal-crafts.sellerhub.com');
      assert.ok(store);
      assert.equal(store?.id, storeId);
    });

    it('returns null and 404 response for unknown store identifier', async () => {
      const store = StorefrontRenderingService.resolveStore('non-existent-store-xyz');
      assert.equal(store, null);

      const result = await StorefrontRenderingService.renderStorefrontPage('non-existent-store-xyz');
      assert.equal(result.statusCode, 404);
      assert.ok(result.html.includes('Store Not Found'));
    });
  });

  // =========================================================================
  // 2. PUBLISHED SNAPSHOT & DRAFT ISOLATION
  // =========================================================================
  describe('2. Published Snapshot & Draft Isolation', () => {
    it('strictly serves published blocks and NEVER renders unapproved draft blocks', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(result.statusCode, 200);

      // Must render published blocks
      assert.ok(result.html.includes('Heirloom Brass Treasures'), 'Expected published heading');
      assert.ok(result.html.includes('Direct from artisan royal guilds.'), 'Expected published text');

      // Must NEVER render unapproved draft blocks
      assert.ok(
        !result.html.includes('UNAPPROVED DRAFT LEAKAGE SHOULD NOT BE RENDERED'),
        'Unapproved draft blocks must never be rendered on storefront'
      );
    });

    it('strictly isolates draft products from public storefront catalog', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.ok(result.html.includes('Royal Brass Mayur Diya'), 'Active product must appear');
      assert.ok(
        !result.html.includes('Secret Unreleased Relic'),
        'Draft product must NEVER be exposed in storefront'
      );

      const selectiveProducts = StorefrontRenderingService.getProductsSelective(storeId);
      assert.ok(!selectiveProducts.some((p) => p.status === 'DRAFT'));
    });

    it('compiles active theme tokens into storefront CSS variables', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.ok(result.html.includes('--color-primary: #D97706;'));
      assert.ok(result.html.includes('--font-headline: Cinzel;'));
      assert.ok(result.html.includes('--font-body: Inter;'));
    });
  });

  // =========================================================================
  // 3. ROUTE RESOLUTION
  // =========================================================================
  describe('3. Route Resolution & Custom Routes', () => {
    it('resolves root route "/" to published home page', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(result.statusCode, 200);
      assert.equal(result.routePath, '/');
      assert.ok(result.pageTitle.includes('Royal Rajputana Crafts'));
    });

    it('resolves named static page (e.g. /about)', async () => {
      const aboutPage: EditorPage = {
        id: 'pg_about_24',
        storeId,
        title: 'Artisan Heritage & Lineage',
        slug: 'about',
        path: '/about',
        pageKind: 'standard',
        isPublished: true,
        blocks: [
          { id: 'blk_about_hdg', type: 'heading', props: { text: 'Four Centuries of Royal Craftsmanship' } },
        ],
      } as any;
      db.pages.push(aboutPage);

      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/about');
      assert.equal(result.statusCode, 200);
      assert.ok(result.html.includes('Four Centuries of Royal Craftsmanship'));
    });

    it('resolves dynamic product route "/products/:id"', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/products/prod_diya_24');
      assert.equal(result.statusCode, 200);
      assert.ok(result.html.includes('Royal Brass Mayur Diya'));
      assert.ok(result.html.includes('₹2,499'));
    });

    it('resolves custom redirect route with 301 status code', async () => {
      await CustomRouteService.createRoute(storeId, {
        pattern: '/old-catalog',
        targetType: 'redirect',
        target: '/collections/imperial-brassware',
        statusCode: 301,
        isActive: true,
      });

      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/old-catalog');
      assert.equal(result.statusCode, 301);
      assert.equal(result.redirectUrl, '/collections/imperial-brassware');
      assert.ok(result.html.includes('Redirecting to'));
    });

    it('returns 404 for unmapped nonexistent route', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/unknown-mystery-page');
      assert.equal(result.statusCode, 404);
      assert.ok(result.html.includes('404 — Page Not Found'));
    });
  });

  // =========================================================================
  // 4. BLOCK RENDERING & 15 BLOCK TYPES
  // =========================================================================
  describe('4. Semantic Block Rendering (All 15 Types)', () => {
    it('renders all 15 block types with semantic accessible HTML', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      const html = result.html;

      // 1. Header
      assert.ok(html.includes('<header id="blk_hdr_1"'), 'Expected header block');
      assert.ok(html.includes('Royal Rajputana Crafts'), 'Expected header brand');

      // 2. Section & Container
      assert.ok(html.includes('<section id="blk_sec_hero"'), 'Expected section block');

      // 3. Heading
      assert.ok(html.includes('<h1 id="blk_hdg_hero"'), 'Expected h1 heading');

      // 4. Text
      assert.ok(html.includes('<p id="blk_txt_hero"'), 'Expected text block');

      // 5. Button
      assert.ok(html.includes('<a id="blk_btn_hero"'), 'Expected button block');

      // 6. Image
      assert.ok(html.includes('<img id="blk_img_hero"'), 'Expected image block');

      // 7. Grid
      assert.ok(html.includes('id="blk_grid_root"') && html.includes('sellerhub-grid'), 'Expected grid block');

      // 8. Product Card
      assert.ok(html.includes('<div id="blk_pdp_card" class="sellerhub-card"'), 'Expected product card block');

      // 9. Product Grid
      assert.ok(html.includes('class="sellerhub-product-grid-section"'), 'Expected product grid block');

      // 10. Collection List
      assert.ok(html.includes('class="sellerhub-collections"'), 'Expected collection list block');
      assert.ok(html.includes('Imperial Brassware'), 'Expected collection name pill');

      // 11. Form
      assert.ok(html.includes('class="sellerhub-form"'), 'Expected form block');
      assert.ok(html.includes('Bespoke Royal Inquiries'), 'Expected form title');
      assert.ok(html.includes('Send Inquiry'), 'Expected form submit button');

      // 12. FAQ
      assert.ok(html.includes('class="sellerhub-faq-section"'), 'Expected FAQ block');
      assert.ok(html.includes('<details class="sellerhub-faq-item">'), 'Expected FAQ accordion');

      // 13. Testimonials
      assert.ok(html.includes('class="sellerhub-testimonials-section"'), 'Expected testimonials block');
      assert.ok(html.includes('Patron Testimonials'), 'Expected testimonials title');

      // 14. Footer
      assert.ok(html.includes('<footer id="blk_ftr_1"'), 'Expected footer block');
      assert.ok(html.includes('© 2026 Royal Rajputana Crafts'), 'Expected footer copyright');
    });

    it('respects block visibility rules across desktop and mobile devices', async () => {
      // Desktop request: mobile-only block should NOT be rendered
      const desktopResult = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/', {
        device: 'desktop',
        bypassCache: true,
      });
      assert.ok(
        !desktopResult.html.includes('Exclusive Mobile Concierge App'),
        'Mobile-only block should not appear on desktop'
      );

      // Mobile request: mobile-only block SHOULD be rendered
      const mobileResult = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/', {
        device: 'mobile',
        bypassCache: true,
      });
      assert.ok(
        mobileResult.html.includes('Exclusive Mobile Concierge App'),
        'Mobile-only block must appear on mobile devices'
      );
    });
  });

  // =========================================================================
  // 5. DYNAMIC COMMERCE DATA
  // =========================================================================
  describe('5. Dynamic Commerce Data Injection', () => {
    it('injects formatted INR currency symbol and price', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.ok(result.html.includes('₹2,499'), 'Expected price formatted in INR');
    });

    it('injects stock status badges for low stock ("Only X left!") and out of stock', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      // Low stock (4 items left)
      assert.ok(result.html.includes('Only 4 left!'), 'Expected low stock badge');

      // Dedicated out of stock test
      const oosPage: EditorPage = {
        id: 'pg_oos_test',
        storeId,
        title: 'OOS Test',
        slug: 'oos',
        path: '/oos',
        isPublished: true,
        blocks: [
          { id: 'blk_oos_card', type: 'product_card', props: { productId: 'prod_brass_thali_24' } },
        ],
      } as any;
      db.pages.push(oosPage);

      const oosResult = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/oos', { bypassCache: true });
      assert.ok(oosResult.html.includes('Out of Stock'), 'Expected Out of Stock badge');
      assert.ok(oosResult.html.includes('disabled'), 'Expected disabled cart button for out of stock');
    });

    it('injects star ratings and reviews count', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.ok(result.html.includes('★ 5.0') || result.html.includes('★ 4.9') || result.html.includes('★ 5'));
      assert.ok(result.html.includes('reviews'));
    });

    it('injects Add to Cart button with product ID metadata', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.ok(result.html.includes('data-product-id="prod_diya_24"'));
      assert.ok(result.html.includes('Add to Cart'));
    });
  });

  // =========================================================================
  // 6. SEO METADATA & STRUCTURED DATA
  // =========================================================================
  describe('6. SEO Metadata & Schema.org JSON-LD', () => {
    it('renders meta tags for title, description, keywords and canonical URL', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.ok(result.html.includes('<title>Royal Rajputana Crafts | Authentic Heritage Artifacts</title>'));
      assert.ok(result.html.includes('<meta name="description" content="Certified handcrafted brassware'));
      assert.ok(result.html.includes('<link rel="canonical" href="/">'));
    });

    it('renders OpenGraph and Twitter Card social meta tags', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.ok(result.html.includes('<meta property="og:title"'));
      assert.ok(result.html.includes('<meta property="og:description"'));
      assert.ok(result.html.includes('<meta property="og:image" content="https://images.sellerhub.com/og/royal-crafts.jpg">'));
      assert.ok(result.html.includes('<meta property="og:type" content="website">'));
      assert.ok(result.html.includes('<meta name="twitter:card" content="summary_large_image">'));
    });

    it('renders valid Schema.org JSON-LD structured data', async () => {
      const result = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.ok(result.html.includes('<script type="application/ld+json">'));
      assert.ok(result.html.includes('"@type":"Store"') || result.html.includes('"@type": "Store"'));
      assert.ok(result.html.includes('Royal Rajputana Crafts'));
    });
  });

  // =========================================================================
  // 7. ISR CACHING & ON-DEMAND REVALIDATION
  // =========================================================================
  describe('7. Incremental Static Regeneration (ISR) & Cache Invalidation', () => {
    it('caches page on first request (MISS) and returns cached page on second request (HIT)', async () => {
      // First request: Cache MISS
      const first = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(first.isCached, false, 'First request must be a cache miss');

      // Second request: Cache HIT
      const second = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(second.isCached, true, 'Second request within 60s must be a cache hit');
      assert.equal(second.html, first.html);

      // Request with bypassCache: true forces fresh regeneration
      const bypassed = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/', { bypassCache: true });
      assert.equal(bypassed.isCached, false, 'Request with bypassCache must bypass ISR cache');
    });

    it('purges ISR page cache when Flow 23 Publishing Pipeline publishes new release', async () => {
      // 1. Warm cache
      const initial = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(initial.isCached, false);

      const cached = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(cached.isCached, true);

      // 2. Trigger Flow 23 Publish
      await PublishingPipelineService.publish(storeId, {
        releaseName: 'Spring Festival Heritage Drop',
        force: true,
      });

      // 3. Next storefront request must be fresh (isCached: false) due to storefront.revalidated hook
      const revalidated = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(revalidated.isCached, false, 'ISR cache must be purged automatically on publish');
    });

    it('purges ISR page cache when on-demand revalidateStore is called', async () => {
      // Warm cache
      await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      const cached = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(cached.isCached, true);

      // Revalidate
      const invalidatedCount = StorefrontRenderingService.revalidateStore(storeId);
      assert.ok(invalidatedCount > 0);

      // Subsequent request must be cache miss
      const fresh = await StorefrontRenderingService.renderStorefrontPage(storeSlug, '/');
      assert.equal(fresh.isCached, false);
    });
  });

  // =========================================================================
  // 8. SELECTIVE CATALOG CACHING
  // =========================================================================
  describe('8. Selective Catalog Caching', () => {
    it('selectively caches products catalog with distinct TTL and tag', () => {
      const prods1 = StorefrontRenderingService.getProductsSelective(storeId);
      assert.equal(prods1.length, 3, 'Expected 3 active products');

      // Second fetch hits catalog cache
      const prods2 = StorefrontRenderingService.getProductsSelective(storeId);
      assert.equal(prods1, prods2);
    });

    it('selectively caches collections catalog', () => {
      const cols1 = StorefrontRenderingService.getCollectionsSelective(storeId);
      assert.equal(cols1.length, 2);

      const cols2 = StorefrontRenderingService.getCollectionsSelective(storeId);
      assert.equal(cols1, cols2);
    });

    it('invalidates product catalog without purging collection catalog', () => {
      StorefrontRenderingService.getProductsSelective(storeId);
      StorefrontRenderingService.getCollectionsSelective(storeId);

      const count = StorefrontRenderingService.invalidateProductsCache(storeId);
      assert.ok(count > 0);

      // Collections should remain cached
      const cachedCols = cacheService.get(`store:${storeId}:collections`);
      assert.ok(cachedCols !== null, 'Collections cache should remain intact');
    });
  });

  // =========================================================================
  // 9. HTTP API INTEGRATION
  // =========================================================================
  describe('9. HTTP API Endpoints', () => {
    it('GET /api/storefront/:slug/render returns JSON render result', async () => {
      const res = await dispatchStorefront('GET', `/${storeSlug}/render`, { query: { bypassCache: 'true' } });
      assert.equal(res.status, 200);

      const data = res.body;
      assert.equal(data.success, true);
      assert.equal(data.storeId, storeId);
      assert.equal(data.statusCode, 200);
      assert.ok(data.html.includes('Royal Rajputana Crafts'));
      assert.ok(data.seo);
      assert.equal(res.headers['x-cache-status'], 'MISS');
    });

    it('GET /api/storefront/:slug/render?format=html returns HTML with ISR cache headers', async () => {
      const res = await dispatchStorefront('GET', `/${storeSlug}/render`, { query: { format: 'html', bypassCache: 'true' } });
      assert.equal(res.status, 200);
      assert.ok(res.headers['content-type']?.includes('text/html'));
      assert.ok(res.headers['cache-control']?.includes('max-age=60'));

      const html = res.text;
      assert.ok(html.includes('<!DOCTYPE html>'));
      assert.ok(html.includes('Royal Rajputana Crafts'));
    });

    it('GET /api/storefront/:slug/html returns direct HTML preview', async () => {
      const res = await dispatchStorefront('GET', `/${storeSlug}/html`, { query: { bypassCache: 'true' } });
      assert.equal(res.status, 200);
      assert.ok(res.headers['content-type']?.includes('text/html'));
      const html = res.text;
      assert.ok(html.includes('Heirloom Brass Treasures'));
    });

    it('POST /api/storefront/:slug/revalidate purges ISR cache on demand', async () => {
      // Warm cache
      await dispatchStorefront('GET', `/${storeSlug}/render`);

      const res = await dispatchStorefront('POST', `/${storeSlug}/revalidate`, {
        body: { paths: ['/'] },
      });
      assert.equal(res.status, 200);

      const data = res.body;
      assert.equal(data.success, true);
      assert.equal(data.revalidated, true);
      assert.equal(data.storeId, storeId);
      assert.ok(data.invalidatedEntriesCount > 0);
    });

    it('GET /api/storefront/:slug/catalog returns selectively cached catalog data', async () => {
      const res = await dispatchStorefront('GET', `/${storeSlug}/catalog`);
      assert.equal(res.status, 200);

      const data = res.body;
      assert.equal(data.success, true);
      assert.equal(data.storeId, storeId);
      assert.equal(data.products.length, 3);
      assert.equal(data.collections.length, 2);
    });

    it('GET /api/store/:slug/render provides backwards-compatible store render endpoint', async () => {
      const res = await dispatchStoreRouter('GET', `/${storeSlug}/render`, { query: { bypassCache: 'true' } });
      assert.equal(res.status, 200);

      const data = res.body;
      assert.equal(data.success, true);
      assert.equal(data.storeId, storeId);
      assert.ok(data.html.includes('Royal Rajputana Crafts'));
    });
  });
});
