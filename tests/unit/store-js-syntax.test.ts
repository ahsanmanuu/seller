import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { generateStoreJs } from '@/lib/generator/js';

describe('Generated storefront store.js syntax guard', () => {
  it('emits 100% syntactically valid JavaScript with no unescaped template-literal quotes', () => {
    const js = generateStoreJs({
      id: 'syntax-check-store',
      name: "Seller's Test Store",
      slug: 'syntax-check-store',
      pages: [],
      products: [],
    } as any);
    expect(js.length).toBeGreaterThan(50000);
    expect(() => new vm.Script(js, { filename: 'store.js' })).not.toThrow();
  });

  it('self-heals already-published store.js bundles in /published/[...slug]/route.ts', () => {
    const route = fs.readFileSync(
      path.resolve(process.cwd(), 'app/published/[...slug]/route.ts'),
      'utf8'
    );
    expect(route).toContain("by the seller's High-RTO Shield.");
    expect(route).toContain('by the seller’s High-RTO Shield.');
    expect(route).toContain('assets\\/js\\/store\\.js');
  });
});
