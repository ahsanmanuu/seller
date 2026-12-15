import { describe, it, expect, beforeEach } from 'vitest';
import { CollectionService } from '@/src/services/collectionService';
import { db } from '@/src/db/database';
import { filterProductsByCollectionRules, sortCollectionProducts } from '@/src/services/collectionRuleEngine';
import { headerDefinition } from '@/components/registry/definitions/navigation';

describe('Shopify-Grade Collection Management & Rule Engine', () => {
  beforeEach(() => {
    CollectionService.ensureSeedData('store_artisan_01');
    const col = CollectionService.getCollection('646427509108', 'store_artisan_01');
    if (col) {
      col.title = 'Home page';
      col.handle = 'frontpage';
    }
  });

  it('1. seeds collection 646427509108 (Home page) and product khameera', () => {
    const col = CollectionService.getCollection('646427509108', 'store_artisan_01');
    expect(col).toBeDefined();
    expect(col?.title).toBe('Home page');
    expect(col?.handle).toBe('frontpage');
    expect(col?.ruleSet?.rules.length).toBeGreaterThan(0);

    const khameera = db.products.find((p: any) => p.id === 'khameera' || p.handle === 'khameera');
    expect(khameera).toBeDefined();
    expect(khameera?.tags).toContain('frontpage');
  });

  it('2. filters products through smart rules (tag equals frontpage)', () => {
    const col = CollectionService.getCollection('646427509108', 'store_artisan_01');
    expect(col).toBeDefined();

    const matchedProducts = filterProductsByCollectionRules(db.products, col!.ruleSet);
    expect(matchedProducts.length).toBeGreaterThan(0);
    const hasKhameera = matchedProducts.some((p: any) => p.id === 'khameera' || p.handle === 'khameera');
    expect(hasKhameera).toBe(true);
  });

  it('3. updates collection metadata and SEO fields successfully', () => {
    const updated = CollectionService.updateCollection('646427509108', {
      title: 'Home page - Curated Masterworks',
      seo: {
        title: 'Home page - Curated Masterworks · Artisan Crafts',
        description: 'Updated meta description for generative search and SEO citability.'
      }
    }, 'store_artisan_01');

    expect(updated).toBeDefined();
    expect(updated?.title).toBe('Home page - Curated Masterworks');
    expect(updated?.seo?.title).toContain('Curated Masterworks');
  });

  it('4. duplicates a collection with a unique handle and cloned rules', () => {
    const duplicated = CollectionService.duplicateCollection('646427509108', 'store_artisan_01');
    expect(duplicated).toBeDefined();
    expect(duplicated?.id).not.toBe('646427509108');
    expect(duplicated?.title).toContain('Copy of');
    expect(duplicated?.handle).toContain('copy-of');
    expect(duplicated?.ruleSet?.rules.length).toBeGreaterThan(0);
  });

  it('5. sorts collection products by price and title accurately', () => {
    const sampleProducts: any[] = [
      { id: '1', title: 'Zardozi Saree', basePrice: 4500, orderCount: 10 },
      { id: '2', title: 'Brass Diya', basePrice: 850, orderCount: 50 },
      { id: '3', title: 'Khameera Botanical', basePrice: 1850, orderCount: 80 }
    ];

    const sortedByPriceDesc = sortCollectionProducts([...sampleProducts], 'PRICE_DESC');
    expect(sortedByPriceDesc[0].id).toBe('1');
    expect(sortedByPriceDesc[sortedByPriceDesc.length - 1].id).toBe('2');

    const sortedByTitleAsc = sortCollectionProducts([...sampleProducts], 'TITLE_ASC');
    expect(sortedByTitleAsc[0].id).toBe('2'); // Brass Diya
  });

  it('6. exports header template with anti-break desktop navigation and mobile drawer', () => {
    const node: any = {
      id: 'header-test-1',
      type: 'header',
      props: {
        logoText: 'ArtisanCrafts',
        menuLinks: [
          { label: 'Home', href: '/' },
          { label: 'Shop', href: '/shop' },
          { label: 'Story', href: '/about' },
          { label: 'Contact', href: '/contact' }
        ],
        showSearch: true,
        showUserAccount: true,
        showWishlist: true,
        showCart: true
      },
      styles: {
        backgroundColor: '#0F172A'
      }
    };

    const html = headerDefinition.exportTemplate!(node);
    expect(html).toContain('sovereign-desktop-nav');
    expect(html).toContain('sovereign-mobile-drawer');
    expect(html).toContain('whitespace-nowrap');
    expect(html).toContain('mobile-menu-btn');
  });
});
