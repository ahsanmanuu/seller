/**
 * Store Page Editor Service (Flow 14)
 *
 * Responsibilities:
 * - Pages lifecycle: draft blocks, saving, preview, publishing
 * - Hierarchical Block System:
 *     id, type, props, styles, children, visibility rules, data bindings
 * - Supported block types:
 *     container, section, grid, heading, text, image, button,
 *     product_card, product_grid, collection_list, form, faq,
 *     testimonials, header, footer
 * - Dynamic data bindings resolution (product, collection, custom content entry, form)
 * - Navigation menu management
 * - Responsive preview rendering
 */

import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { StoreThemeEditorService } from './storeThemeEditorService.js';
import {
  BlockNode,
  EditorPage,
  EditorNavigation,
  EditorNavigationItem,
  DataBinding,
} from '../db/schema.js';

export interface CreatePageInput {
  title: string;
  slug: string;
  path?: string;
  pageKind?: string;
  type?: string;
  blocks?: BlockNode[];
  draftBlocks?: BlockNode[];
  seo?: {
    title?: string;
    description?: string;
    ogImage?: string;
    keywords?: string[];
  };
}

export class StorePageEditorService {
  /**
   * Helper: Ensure default pages exist for a store (Home, Catalog, Contact).
   */
  public static ensureDefaultPages(storeId: string): EditorPage[] {
    if (!db.pages) db.pages = [];
    const storePages = db.pages.filter((p: any) => p.storeId === storeId);
    if (storePages.length > 0) return storePages;

    const now = new Date().toISOString();
    const defaultHome: EditorPage = {
      id: `page_home_${storeId}`,
      storeId,
      title: 'Home',
      slug: 'home',
      path: '/',
      pageKind: 'home',
      isPublished: true,
      publishedAt: now,
      version: 1,
      createdAt: now,
      updatedAt: now,
      blocks: [
        {
          id: 'blk_hdr_1',
          type: 'header',
          props: { storeName: 'ArtisanCrafts', showCart: true, showSearch: true },
          styles: { padding: '1rem 2rem', backgroundColor: 'var(--color-surface-floor)' },
        },
        {
          id: 'blk_sec_hero',
          type: 'section',
          props: { layout: 'full_width' },
          styles: { padding: 'var(--spacing-section)', backgroundColor: 'var(--color-surface-card)' },
          children: [
            {
              id: 'blk_hdg_1',
              type: 'heading',
              props: { text: 'Handcrafted Heritage Treasures', level: 1 },
              styles: { color: 'var(--color-text-primary)', fontFamily: 'var(--font-headline)', textAlign: 'center' },
            },
            {
              id: 'blk_txt_1',
              type: 'text',
              props: { text: 'Authentic royal brass, terracotta & heritage art delivered directly to your doorstep.' },
              styles: { color: 'var(--color-text-secondary)', textAlign: 'center', margin: '1rem auto' },
            },
            {
              id: 'blk_btn_1',
              type: 'button',
              props: { label: 'Explore Catalog', url: '/products', variant: 'primary' },
              styles: {
                backgroundColor: 'var(--color-primary)',
                color: '#ffffff',
                padding: 'var(--btn-padding)',
                borderRadius: 'var(--btn-radius)',
                margin: '1.5rem auto',
                display: 'block',
              },
            },
          ],
        },
        {
          id: 'blk_grid_products',
          type: 'product_grid',
          props: { title: 'Featured Creations', limit: 4 },
          styles: { padding: '3rem 2rem' },
          dataBindings: [{ type: 'collection', targetId: 'featured', query: { limit: 4 } }],
        },
        {
          id: 'blk_ftr_1',
          type: 'footer',
          props: { copyright: '© 2026 Seller Hub. All rights reserved.', showSocials: true },
          styles: { padding: '2rem', backgroundColor: 'var(--color-surface-floor)', color: 'var(--color-text-secondary)' },
        },
      ],
      draftBlocks: [
        {
          id: 'blk_hdr_1',
          type: 'header',
          props: { storeName: 'ArtisanCrafts', showCart: true, showSearch: true },
          styles: { padding: '1rem 2rem', backgroundColor: 'var(--color-surface-floor)' },
        },
        {
          id: 'blk_sec_hero',
          type: 'section',
          props: { layout: 'full_width' },
          styles: { padding: 'var(--spacing-section)', backgroundColor: 'var(--color-surface-card)' },
          children: [
            {
              id: 'blk_hdg_1',
              type: 'heading',
              props: { text: 'Handcrafted Heritage Treasures', level: 1 },
              styles: { color: 'var(--color-text-primary)', fontFamily: 'var(--font-headline)', textAlign: 'center' },
            },
            {
              id: 'blk_txt_1',
              type: 'text',
              props: { text: 'Authentic royal brass, terracotta & heritage art delivered directly to your doorstep.' },
              styles: { color: 'var(--color-text-secondary)', textAlign: 'center', margin: '1rem auto' },
            },
            {
              id: 'blk_btn_1',
              type: 'button',
              props: { label: 'Explore Catalog', url: '/products', variant: 'primary' },
              styles: {
                backgroundColor: 'var(--color-primary)',
                color: '#ffffff',
                padding: 'var(--btn-padding)',
                borderRadius: 'var(--btn-radius)',
                margin: '1.5rem auto',
                display: 'block',
              },
            },
          ],
        },
        {
          id: 'blk_grid_products',
          type: 'product_grid',
          props: { title: 'Featured Creations', limit: 4 },
          styles: { padding: '3rem 2rem' },
          dataBindings: [{ type: 'collection', targetId: 'featured', query: { limit: 4 } }],
        },
        {
          id: 'blk_ftr_1',
          type: 'footer',
          props: { copyright: '© 2026 Seller Hub. All rights reserved.', showSocials: true },
          styles: { padding: '2rem', backgroundColor: 'var(--color-surface-floor)', color: 'var(--color-text-secondary)' },
        },
      ],
    };

    db.pages.push(defaultHome);
    db.save();
    return [defaultHome];
  }

  // =========================================================================
  // 1. PAGES CRUD & LIFECYCLE
  // =========================================================================

  public static listPages(storeId: string): EditorPage[] {
    this.ensureDefaultPages(storeId);
    return (db.pages || []).filter((p: any) => p.storeId === storeId);
  }

  public static getPage(storeId: string, pageIdOrSlug: string): EditorPage | undefined {
    this.ensureDefaultPages(storeId);
    return (db.pages || []).find(
      (p: any) =>
        p.storeId === storeId &&
        (p.id === pageIdOrSlug || p.slug === pageIdOrSlug || p.path === pageIdOrSlug)
    );
  }

  public static async createPage(storeId: string, input: CreatePageInput): Promise<EditorPage> {
    if (!db.pages) db.pages = [];

    const resolvedPath = input.path
      ? (input.path.startsWith('/') ? input.path : `/${input.path}`)
      : `/${input.slug}`;

    const existing = db.pages.find(
      (p: any) => p.storeId === storeId && (p.slug === input.slug || p.path === resolvedPath)
    );
    if (existing) {
      throw new Error(`Page with slug "${input.slug}" or path "${resolvedPath}" already exists.`);
    }

    const now = new Date().toISOString();
    const pageId = `page_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const newPage: EditorPage = {
      id: pageId,
      storeId,
      title: input.title,
      slug: input.slug,
      path: resolvedPath,
      pageKind: input.pageKind || (input.type as any) || 'page',
      type: (input.type || input.pageKind || 'standard') as any,
      blocks: input.blocks || [],
      draftBlocks: input.blocks || [],
      seo: input.seo,
      isPublished: false,
      version: 0,
      createdAt: now,
      updatedAt: now,
    };

    db.pages.push(newPage);
    db.save();

    await emit('page.created' as any, {
      storeId,
      pageId: newPage.id,
      title: newPage.title,
      path: newPage.path,
    });

    return newPage;
  }

  /**
   * Save draft blocks or properties for a page (without publishing to live storefront).
   */
  public static async updatePageDraft(
    storeId: string,
    pageId: string,
    updates: {
      title?: string;
      path?: string;
      blocks?: BlockNode[];
      seo?: any;
    }
  ): Promise<EditorPage> {
    const page = this.getPage(storeId, pageId);
    if (!page) {
      throw new Error(`Page "${pageId}" not found for store "${storeId}".`);
    }

    const now = new Date().toISOString();
    if (updates.title) page.title = updates.title;
    if (updates.path) page.path = updates.path.startsWith('/') ? updates.path : `/${updates.path}`;
    if (updates.seo) page.seo = { ...(page.seo || {}), ...updates.seo };
    if (updates.blocks) {
      page.draftBlocks = updates.blocks;
    }
    page.updatedAt = now;
    db.save();

    return page;
  }

  /**
   * Publish page: Promotes draftBlocks to live blocks, updates version, and marks published.
   */
  public static async publishPage(storeId: string, pageId: string): Promise<EditorPage> {
    const page = this.getPage(storeId, pageId);
    if (!page) {
      throw new Error(`Page "${pageId}" not found for store "${storeId}".`);
    }

    const now = new Date().toISOString();
    page.blocks = page.draftBlocks && page.draftBlocks.length > 0 ? page.draftBlocks : page.blocks;
    page.isPublished = true;
    page.publishedAt = now;
    page.version = typeof page.version === 'number' && page.version > 0 ? page.version + 1 : 1;
    page.updatedAt = now;
    db.save();

    // Supabase sync
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('editor_pages').upsert(
          {
            id: page.id,
            store_id: page.storeId,
            title: page.title,
            slug: page.slug,
            path: page.path,
            page_kind: page.pageKind,
            blocks: page.blocks,
            seo: page.seo,
            is_published: true,
            published_at: page.publishedAt,
            version: page.version,
            updated_at: page.updatedAt,
          },
          { onConflict: 'id' }
        );
      } catch {}
    }

    await emit('page.created' as any, {
      storeId,
      pageId: page.id,
      title: page.title,
      version: page.version,
      action: 'published',
    });

    return page;
  }

  // =========================================================================
  // 2. BLOCK TREE MANIPULATION
  // =========================================================================

  /**
   * Add a block to the page block tree (root or nested inside container/section).
   */
  public static async addBlock(
    storeId: string,
    pageId: string,
    parentBlockId: string | null,
    block: BlockNode
  ): Promise<EditorPage> {
    const page = this.getPage(storeId, pageId);
    if (!page) throw new Error(`Page "${pageId}" not found.`);

    const blocks = page.draftBlocks && page.draftBlocks.length > 0 ? [...page.draftBlocks] : [...page.blocks];

    if (!parentBlockId) {
      blocks.push(block);
    } else {
      const added = this.insertNestedBlock(blocks, parentBlockId, block);
      if (!added) {
        throw new Error(`Parent block "${parentBlockId}" not found in page block tree.`);
      }
    }

    page.draftBlocks = blocks;
    page.updatedAt = new Date().toISOString();
    db.save();
    return page;
  }

  private static insertNestedBlock(nodes: BlockNode[], targetId: string, newBlock: BlockNode): boolean {
    for (const node of nodes) {
      if (node.id === targetId) {
        if (!node.children) node.children = [];
        node.children.push(newBlock);
        return true;
      }
      if (node.children && node.children.length > 0) {
        if (this.insertNestedBlock(node.children, targetId, newBlock)) return true;
      }
    }
    return false;
  }

  /**
   * Update a block's props, styles, visibility rules, or data bindings.
   */
  public static async updateBlock(
    storeId: string,
    pageId: string,
    blockId: string,
    updates: {
      props?: Record<string, any>;
      styles?: Record<string, any>;
      visibilityRules?: any[];
      dataBindings?: DataBinding[];
      dataBinding?: DataBinding | any;
    }
  ): Promise<EditorPage> {
    const page = this.getPage(storeId, pageId);
    if (!page) throw new Error(`Page "${pageId}" not found.`);

    const blocks = page.draftBlocks && page.draftBlocks.length > 0 ? page.draftBlocks : page.blocks;
    const found = this.mutateBlockNode(blocks, blockId, (node) => {
      if (updates.props) node.props = { ...node.props, ...updates.props };
      if (updates.styles) node.styles = { ...(node.styles || {}), ...updates.styles };
      if (updates.visibilityRules) node.visibilityRules = updates.visibilityRules;
      if ((updates as any).dataBinding) {
        node.dataBindings = [(updates as any).dataBinding];
        (node as any).dataBinding = (updates as any).dataBinding;
      }
      if (updates.dataBindings) {
        node.dataBindings = updates.dataBindings;
        (node as any).dataBinding = updates.dataBindings[0];
      }
    });

    if (!found) throw new Error(`Block "${blockId}" not found in page.`);

    page.draftBlocks = blocks;
    page.updatedAt = new Date().toISOString();
    db.save();
    return page;
  }

  private static mutateBlockNode(nodes: BlockNode[], targetId: string, mutator: (n: BlockNode) => void): boolean {
    for (const node of nodes) {
      if (node.id === targetId) {
        mutator(node);
        return true;
      }
      if (node.children && node.children.length > 0) {
        if (this.mutateBlockNode(node.children, targetId, mutator)) return true;
      }
    }
    return false;
  }

  /**
   * Remove a block from the block tree.
   */
  public static async removeBlock(storeId: string, pageId: string, blockId: string): Promise<EditorPage> {
    const page = this.getPage(storeId, pageId);
    if (!page) throw new Error(`Page "${pageId}" not found.`);

    const blocks = page.draftBlocks && page.draftBlocks.length > 0 ? page.draftBlocks : page.blocks;
    const filtered = this.filterBlockTree(blocks, blockId);

    page.draftBlocks = filtered;
    page.updatedAt = new Date().toISOString();
    db.save();
    return page;
  }

  private static filterBlockTree(nodes: BlockNode[], targetId: string): BlockNode[] {
    return nodes
      .filter((n) => n.id !== targetId)
      .map((n) => ({
        ...n,
        children: n.children ? this.filterBlockTree(n.children, targetId) : undefined,
      }));
  }

  // =========================================================================
  // 3. DATA BINDINGS RESOLUTION
  // =========================================================================

  /**
   * Resolve dynamic data bindings for a block node.
   * Supports: product, collection, custom content entry, form.
   */
  public static resolveBlockBindings(storeId: string, block: BlockNode): Record<string, any> {
    const rawBindings = block.dataBindings || ((block as any).dataBinding ? [(block as any).dataBinding] : []);
    if (!rawBindings || rawBindings.length === 0) {
      return {};
    }

    const resolved: Record<string, any> = {};

    for (const binding of rawBindings) {
      const bType = binding.type || (binding as any).source;
      switch (bType) {
        case 'product': {
          const product = binding.targetId
            ? db.products.find(
                (p: any) =>
                  p.storeId === storeId &&
                  (p.id === binding.targetId || (p as any).handle === binding.targetId || p.slug === binding.targetId)
              )
            : db.products.find((p: any) => p.storeId === storeId);

          if (product) {
            resolved.product = {
              id: product.id,
              title: product.title,
              handle: (product as any).handle || product.slug || product.id,
              price: product.pricing?.salePrice || product.pricing?.basePrice || product.basePrice || 0,
              basePrice: product.pricing?.basePrice || product.basePrice || 0,
              image: product.media?.[0] || product.images?.[0] || '',
              description: product.description,
            };
          }
          break;
        }

        case 'collection': {
          const collection = (db.collections || []).find(
            (c: any) =>
              c.storeId === storeId &&
              (c.id === binding.targetId || c.slug === binding.targetId)
          );
          const limit = binding.query?.limit || 8;
          const matchingProducts = db.products
            .filter((p: any) => p.storeId === storeId)
            .slice(0, limit)
            .map((p: any) => ({
              id: p.id,
              title: p.title,
              handle: (p as any).handle || p.slug || p.id,
              price: p.pricing?.salePrice || p.pricing?.basePrice || p.basePrice || 0,
              image: p.media?.[0] || p.images?.[0] || '',
            }));

          resolved.collection = {
            id: collection?.id || 'all-products',
            name: collection?.name || 'All Products',
            products: matchingProducts,
            totalProducts: matchingProducts.length,
          };
          break;
        }

        case 'content_entry': {
          const entry = ((db as any).customRecords || []).find(
            (r: any) => r.storeId === storeId && r.id === binding.targetId
          );
          if (entry) {
            resolved.contentEntry = entry.data || entry;
          }
          break;
        }

        case 'form': {
          resolved.form = {
            id: binding.targetId || 'contact_form',
            actionUrl: `/api/forms/${binding.targetId || 'contact'}/submit`,
            fields: [
              { name: 'name', type: 'text', label: 'Full Name', required: true },
              { name: 'email', type: 'email', label: 'Email Address', required: true },
              { name: 'message', type: 'textarea', label: 'Message', required: true },
            ],
          };
          break;
        }
      }
    }

    return resolved;
  }

  // =========================================================================
  // 4. HTML PREVIEW & CANVAS COMPILATION
  // =========================================================================

  /**
   * Render complete preview HTML for a page with active theme CSS variables and live data bindings.
   */
  public static renderPagePreview(
    storeId: string,
    pageId: string,
    options: { useDraft?: boolean; device?: 'desktop' | 'tablet' | 'mobile' } = {}
  ): { html: string; pageTitle: string; cssVariables: string; resolvedBindings: Record<string, any> } {
    const page = this.getPage(storeId, pageId);
    if (!page) throw new Error(`Page "${pageId}" not found.`);

    const { tokens } = StoreThemeEditorService.getActiveThemeTokens(storeId);
    const cssVariables = StoreThemeEditorService.compileCssVariables(tokens);

    const blocksToRender =
      options.useDraft !== false && page.draftBlocks && page.draftBlocks.length > 0
        ? page.draftBlocks
        : page.blocks;

    const bodyHtml = blocksToRender
      .map((blk) => this.renderBlockNodeHtml(storeId, blk, options.device || 'desktop'))
      .join('\n');

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${page.seo?.title || page.title}</title>
  <style>
    ${cssVariables}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--color-surface-floor);
      color: var(--color-text-primary);
      font-family: var(--font-body);
      font-size: var(--font-size-base);
      line-height: 1.6;
    }
    .sellerhub-container { max-width: var(--container-max-width); margin: 0 auto; width: 100%; }
    .sellerhub-grid { display: grid; gap: 1.5rem; }
    .sellerhub-card {
      background: var(--color-surface-card);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-sm);
      overflow: hidden;
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>
`.trim();

    const resolvedBindings: Record<string, any> = {};
    const collectBindings = (nodes: BlockNode[]) => {
      for (const node of nodes) {
        const b = this.resolveBlockBindings(storeId, node);
        Object.assign(resolvedBindings, b);
        if (node.children) collectBindings(node.children);
      }
    };
    collectBindings(blocksToRender);

    return { html, pageTitle: page.title, cssVariables, resolvedBindings };
  }

  private static renderBlockNodeHtml(
    storeId: string,
    block: BlockNode,
    device: 'desktop' | 'tablet' | 'mobile'
  ): string {
    // Visibility rules check
    if (block.visibilityRules && block.visibilityRules.length > 0) {
      const isVisible = block.visibilityRules.some(
        (r) => !r.device || r.device === 'all' || r.device === device
      );
      if (!isVisible) return '';
    }

    const resolvedBindings = this.resolveBlockBindings(storeId, block);
    const inlineStyles = this.convertStylesToInline(block.styles || {});

    const renderChildren = () =>
      (block.children || []).map((ch) => this.renderBlockNodeHtml(storeId, ch, device)).join('\n');

    switch (block.type) {
      case 'container':
      case 'section':
        return `<section id="${block.id}" style="${inlineStyles}" class="sellerhub-container">${renderChildren()}</section>`;

      case 'grid':
        return `<div id="${block.id}" style="${inlineStyles}" class="sellerhub-grid">${renderChildren()}</div>`;

      case 'heading': {
        const level = block.props.level || 2;
        const text = block.props.text || '';
        return `<h${level} id="${block.id}" style="${inlineStyles}">${text}</h${level}>`;
      }

      case 'text':
        return `<p id="${block.id}" style="${inlineStyles}">${block.props.text || ''}</p>`;

      case 'image':
        return `<img id="${block.id}" src="${block.props.url || ''}" alt="${block.props.alt || ''}" style="${inlineStyles}" />`;

      case 'button':
        return `<a id="${block.id}" href="${block.props.url || '#'}" style="${inlineStyles}">${block.props.label || 'Click here'}</a>`;

      case 'product_card': {
        const prod = resolvedBindings.product || {
          title: block.props.title || 'Heritage Brass Diya',
          price: block.props.price || 1499,
          image: block.props.image || 'https://images.unsplash.com/photo-brass-diya.jpg',
        };
        return `
<div id="${block.id}" class="sellerhub-card" style="${inlineStyles}">
  <img src="${prod.image}" alt="${prod.title}" style="width:100%;height:220px;object-fit:cover;" />
  <div style="padding:1rem;">
    <h3 style="font-family:var(--font-headline);font-size:1.25rem;">${prod.title}</h3>
    <p style="color:var(--color-primary);font-weight:bold;margin:0.5rem 0;">₹${prod.price}</p>
    <a href="/products/${prod.id || ''}" style="display:inline-block;padding:0.5rem 1rem;background:var(--color-primary);color:#fff;border-radius:var(--btn-radius);text-decoration:none;">View Product</a>
  </div>
</div>`;
      }

      case 'product_grid': {
        const col = resolvedBindings.collection;
        const products = col?.products || [
          { title: 'Royal Diya', price: 1499, image: '' },
          { title: 'Jaipur Vase', price: 2499, image: '' },
        ];
        return `
<div id="${block.id}" style="${inlineStyles}">
  <h2 style="font-family:var(--font-headline);margin-bottom:1.5rem;">${block.props.title || col?.name || 'Featured Products'}</h2>
  <div class="sellerhub-grid" style="grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));">
    ${products
      .map(
        (p: any) => `
      <div class="sellerhub-card">
        <div style="height:180px;background:#1e293b;display:flex;align-items:center;justify-content:center;">📦</div>
        <div style="padding:1rem;">
          <h4>${p.title}</h4>
          <p style="color:var(--color-primary);font-weight:bold;">₹${p.price}</p>
        </div>
      </div>`
      )
      .join('')}
  </div>
</div>`;
      }

      case 'header':
        return `
<header id="${block.id}" style="${inlineStyles}">
  <div class="sellerhub-container" style="display:flex;justify-content:space-between;align-items:center;">
    <h1 style="font-family:var(--font-headline);font-size:1.5rem;">${block.props.storeName || 'Store'}</h1>
    <nav style="display:flex;gap:1.5rem;">
      <a href="/" style="color:inherit;text-decoration:none;">Home</a>
      <a href="/catalog" style="color:inherit;text-decoration:none;">Catalog</a>
      <a href="/about" style="color:inherit;text-decoration:none;">About</a>
    </nav>
  </div>
</header>`;

      case 'footer':
        return `
<footer id="${block.id}" style="${inlineStyles}">
  <div class="sellerhub-container" style="text-align:center;">
    <p>${block.props.copyright || '© 2026 Seller Hub.'}</p>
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
  // 5. NAVIGATION MENUS
  // =========================================================================

  public static listNavigations(storeId: string): EditorNavigation[] {
    if (!db.navigations) db.navigations = [];
    let list = db.navigations.filter((n: any) => n.storeId === storeId);
    if (list.length === 0) {
      const defaultNav: EditorNavigation = {
        id: `nav_main_${storeId}`,
        storeId,
        name: 'Main Menu',
        handle: 'main-menu',
        items: [
          { id: 'item_1', label: 'Home', url: '/' },
          { id: 'item_2', label: 'Catalog', url: '/catalog' },
          { id: 'item_3', label: 'Collections', url: '/collections' },
          { id: 'item_4', label: 'Contact', url: '/contact' },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.navigations.push(defaultNav);
      db.save();
      list = [defaultNav];
    }
    return list;
  }

  public static saveNavigation(
    storeId: string,
    data: { name: string; handle: string; items: EditorNavigationItem[] }
  ): EditorNavigation {
    if (!db.navigations) db.navigations = [];
    const now = new Date().toISOString();

    let nav = db.navigations.find(
      (n: any) => n.storeId === storeId && (n.handle === data.handle || n.name === data.name)
    );

    if (nav) {
      nav.name = data.name;
      nav.handle = data.handle;
      nav.items = data.items;
      nav.updatedAt = now;
    } else {
      nav = {
        id: `nav_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`,
        storeId,
        name: data.name,
        handle: data.handle,
        items: data.items,
        createdAt: now,
        updatedAt: now,
      };
      db.navigations.push(nav);
    }
    db.save();
    return nav;
  }

  public static deleteNavigation(storeId: string, navIdOrHandle: string): boolean {
    if (!db.navigations) return false;
    const initialLen = db.navigations.length;
    db.navigations = db.navigations.filter(
      (n: any) => !(n.storeId === storeId && (n.id === navIdOrHandle || n.handle === navIdOrHandle))
    );
    if (db.navigations.length !== initialLen) {
      db.save();
      return true;
    }
    return false;
  }
}
