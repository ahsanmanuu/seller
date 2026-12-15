import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { productGridDefinition, productDetailDefinition } from '@/components/registry/definitions/commerce';
import { SkeletonInfiniteScroll, SkeletonGrid, SkeletonDetail } from '@/components/registry/definitions/skeleton';
import PreviewLoading from '@/app/preview/loading';
import type { ComponentNode } from '@/lib/schemas/blueprint';

const product = (n: number) => ({
  id: `prod_load_${n}`,
  title: `Loading Test Product ${n}`,
  name: `Loading Test Product ${n}`,
  price: 100000,
  basePrice: 1000,
  comparePrice: 150000,
  baseMrp: 1500,
  currency: 'INR',
  category: 'Brassware',
  images: ['https://example.com/brass.jpg'],
  material: 'Brass',
  stockStatus: 'in_stock',
});

function gridNode(props: Record<string, unknown> = {}): ComponentNode {
  return {
    id: 'test_loading_grid',
    type: 'product-grid',
    name: 'Test Loading Grid',
    props: { ...productGridDefinition.defaultProps, ...props },
    styles: {},
  } as ComponentNode;
}

function renderGrid(products: unknown[], isLoading: boolean, props: Record<string, unknown> = {}) {
  const Renderer = productGridDefinition.renderer;
  return renderToStaticMarkup(
    React.createElement(Renderer, {
      node: gridNode(props),
      dataContext: {
        products,
        inventory: [],
        settings: { currency: 'INR' },
        isLoading,
      } as any,
    })
  );
}

function renderDetail(products: unknown[], isLoading: boolean) {
  const node: ComponentNode = {
    id: 'test_loading_detail',
    type: 'product-detail',
    name: 'Test Loading Detail',
    props: { ...productDetailDefinition.defaultProps },
    styles: {},
  } as ComponentNode;
  const Renderer = productDetailDefinition.renderer;
  return renderToStaticMarkup(
    React.createElement(Renderer, {
      node,
      interactive: false,
      dataContext: { products, settings: { currency: 'INR' }, isLoading },
    })
  );
}

describe('Products & Catalog loading states', () => {
  it('grid: initial load with no products shows skeleton and not the empty state', () => {
    const html = renderGrid([], true);
    expect(html).toContain('data-testid="product-grid-skeleton"');
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('No products available');
  });

  it('grid: refresh load with products shows skeleton instead of cards', () => {
    const html = renderGrid([product(1)], true);
    expect(html).toContain('data-testid="product-grid-skeleton"');
    expect(html).not.toContain('Loading Test Product 1');
  });

  it('grid: loaded empty state shows empty message and no skeleton', () => {
    const html = renderGrid([], false);
    expect(html).toContain('No products available');
    expect(html).not.toContain('data-testid="product-grid-skeleton"');
  });

  it('grid: loaded products render cards with lazy/async images and end-of-list indicator', () => {
    const html = renderGrid([product(1)], false);
    expect(html).toContain('Loading Test Product 1');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).not.toContain('data-testid="product-grid-skeleton"');
    expect(html).toContain('data-testid="product-grid-infinite-scroll"');
    expect(html).toContain('All artisan masterpieces shown');
  });

  it('grid: loading more (hasMore) shows the infinite-scroll spinner text', () => {
    const html = renderGrid([product(1), product(2), product(3)], true, { limit: 1 });
    expect(html).toContain('data-testid="product-grid-infinite-scroll"');
    expect(html).toContain('Loading more artisan masterpieces');
  });

  it('detail: loading shows detail skeleton and no product title', () => {
    const html = renderDetail([product(1)], true);
    expect(html).toContain('data-testid="product-detail-skeleton"');
    expect(html).not.toContain('Loading Test Product 1');
  });

  it('detail: loaded product renders without skeleton', () => {
    const html = renderDetail([product(1)], false);
    expect(html).not.toContain('data-testid="product-detail-skeleton"');
    expect(html).toContain('Loading Test Product 1');
  });

  it('SkeletonInfiniteScroll reflects real loading/hasMore state', () => {
    const loading = renderToStaticMarkup(
      React.createElement(SkeletonInfiniteScroll, { isLoading: true, hasMore: true, 'data-testid': 'x' })
    );
    expect(loading).toContain('Loading more artisan masterpieces');
    expect(loading).not.toContain('All artisan masterpieces shown');

    const loadingNoMore = renderToStaticMarkup(
      React.createElement(SkeletonInfiniteScroll, { isLoading: true, hasMore: false, 'data-testid': 'x' })
    );
    expect(loadingNoMore).not.toContain('All artisan masterpieces shown');

    const done = renderToStaticMarkup(
      React.createElement(SkeletonInfiniteScroll, { isLoading: false, hasMore: false, 'data-testid': 'x' })
    );
    expect(done).toContain('All artisan masterpieces shown');
  });

  it('skeleton primitives expose busy semantics', () => {
    const grid = renderToStaticMarkup(React.createElement(SkeletonGrid, { count: 2, 'data-testid': 'g' }));
    expect(grid).toContain('aria-busy="true"');
    expect(grid).toContain('data-testid="g-card-0"');

    const detail = renderToStaticMarkup(React.createElement(SkeletonDetail, { 'data-testid': 'd' }));
    expect(detail).toContain('aria-busy="true"');
    expect(detail).toContain('data-testid="d-specs"');
  });

  it('SkeletonInfiniteScroll has no fixed sentinel id and uses the reduced-motion-safe spinner class', () => {
    const html = renderToStaticMarkup(
      React.createElement(SkeletonInfiniteScroll, { isLoading: true, hasMore: true, 'data-testid': 'x' })
    );
    expect(html).not.toContain('id="sovereign-scroll-sentinel"');
    expect(html).toContain('sovereign-scroll-spinner');
  });

  it('published generator loader and sentinel expose status semantics', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const js = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf-8');
    expect(js).toContain("loaderContainer.setAttribute('aria-busy', 'true')");
    expect(js).toContain("loaderContainer.setAttribute('role', 'status')");
    expect(js).toContain("sentinel.setAttribute('aria-live', 'polite')");
    expect(js).toContain('aria-hidden="true" class="product-skeleton-card');
  });

  it('legacy catalog page announces loading and failure instead of hanging on Loading...', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const html = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/catalog.html'), 'utf-8');
    expect(html).toContain('role="status"');
    expect(html).toContain('Failed to load categories');
    expect(html).toContain('Failed to load collections');
    expect(html).toContain('role="alert"');
    expect(html).not.toContain('>Loading...</ul>');
  });

  it('seller catalog table has initial skeleton rows, busy toggling, and an error row with retry', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const html = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    expect(html).toContain('id="catalog-table-body"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('renderCatalogSkeletonRows');
    expect(html).toContain('renderCatalogErrorRow');
    expect(html).toContain('window.fetchCatalogSilently(true)');
    expect(html).toContain('setCatalogTableBusy(true)');
    expect(html).toContain('setCatalogTableBusy(false)');
    // Periodic sync must not blank already-loaded rows with skeletons
    expect(html).toContain('if (!hasLoadedProducts) renderCatalogSkeletonRows();');
    expect(html).toContain('if (!hasLoadedProducts) renderCatalogErrorRow();');
  });

  it('seller collection products loader shows busy skeleton and alert on failure', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const html = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_catalog.html'), 'utf-8');
    expect(html).toContain("container.setAttribute('aria-busy', 'true')");
    expect(html).toContain('Could not load collection products');
  });

  it('preview route loading renders a grid skeleton', () => {
    const html = renderToStaticMarkup(React.createElement(PreviewLoading));
    expect(html).toContain('data-testid="preview-route-skeleton"');
    expect(html).toContain('data-testid="product-grid-skeleton"');
    expect(html).toContain('aria-busy="true"');
  });
});
