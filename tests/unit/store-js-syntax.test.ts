import { describe, it, expect } from 'vitest';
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
});
