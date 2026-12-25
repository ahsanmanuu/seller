import { describe, it, expect } from 'vitest';
import vm from 'vm';
import fs from 'fs';
import path from 'path';
import { generateStoreJs } from '@/lib/generator/js';

describe('Published & Future-Publishing Storefront Product Cards', () => {
  const js = generateStoreJs();

  it('generates syntactically valid store.js without unescaped template literal regexes', () => {
    expect(() => new vm.Script(js, { filename: 'store.js' })).not.toThrow();
    expect(js).toContain('/\\/store\\/([^/]+)/');
    expect(js).not.toContain('//store/([^/]+)/');
  });

  it('resolves storeId from window.__SOVEREIGN_STORE__ and meta[name="store-slug"] and fetches in parallel with 4500ms timeout', () => {
    expect(js).toContain('window.__SOVEREIGN_STORE__');
    expect(js).toContain('meta[name="store-slug"]');
    expect(js).toContain('Promise.allSettled([jsonPromise, apiPromise])');
    expect(js).toContain('4500');
    expect(js).toContain('window.__SOVEREIGN_PRODUCTS__ = merged');
  });

  it('auto-mounts product grid into empty-SSR storefronts and listens for sellerhub:realtime updates', () => {
    expect(js).toContain('function ensureGridElement(hostSection)');
    expect(js).toContain('function hideEmptyStates(hostSection)');
    expect(js).toContain('data-runtime-mounted');
    expect(js).toContain('liveMatchesSsr');
    expect(js).toContain("window.addEventListener('sellerhub:realtime'");
  });

  it('keeps an empty hidden .sovereign-products-grid placeholder in commerce.tsx and guards tailwind in published route', () => {
    const commerce = fs.readFileSync(
      path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'),
      'utf8'
    );
    expect(commerce).toContain('data-empty-ssr="true"');
    expect(commerce).toContain('data-empty-state="true"');

    const route = fs.readFileSync(
      path.resolve(process.cwd(), 'app/published/[...slug]/route.ts'),
      'utf8'
    );
    expect(route).toContain('window.tailwind = window.tailwind || {};');
  });

  it('includes idempotent migration 026 for public.products storefront sync and realtime publication', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/026_ensure_products_storefront_sync.sql'),
      'utf8'
    );
    expect(sql).toContain('CREATE INDEX IF NOT EXISTS idx_products_store_status_updated');
    expect(sql).toContain('products_public_read_active');
    expect(sql).toContain("UPPER(COALESCE(status, 'ACTIVE'))");
    expect(sql).toContain('ALTER PUBLICATION supabase_realtime ADD TABLE public.products');
  });

  it('ensures product grids and product cards are never hidden at opacity: 0 by scroll-reveal CSS', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/css.ts'), 'utf8');
    expect(css).toContain('.sovereign-product-card[data-animate]');
    expect(css).toContain('.sovereign-product-grid-section[data-animate]');
  });

  it('keeps all existing published/*/assets/js/store.js files syntactically valid', () => {
    const pubDir = path.resolve(process.cwd(), 'published');
    if (!fs.existsSync(pubDir)) return;
    for (const d of fs.readdirSync(pubDir)) {
      const storeJs = path.join(pubDir, d, 'assets', 'js', 'store.js');
      if (!fs.existsSync(storeJs)) continue;
      const content = fs.readFileSync(storeJs, 'utf8');
      expect(() => new vm.Script(content, { filename: `${d}/store.js` })).not.toThrow();
    }
  });
});
