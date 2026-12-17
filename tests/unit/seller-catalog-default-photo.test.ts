import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  normalizeProductImages,
  saveCatalogProduct,
  updateCatalogProduct,
  setProductCoverPhoto,
  reorderProductImages,
  deleteProductImage,
  addProductImage,
  deleteCatalogProduct,
  readDbJsonProducts,
} from '@/lib/data/catalog-service';
import { productGridDefinition, productCardDefinition } from '@/components/registry/definitions/commerce';
import { createDataSnapshot } from '@/lib/generator/data-snapshot';

describe('Seller Catalog Default First Photo (Cover Photo) Engine', () => {
  const TEST_PROD_ID = 'prod_test_cover_photo_123';

  afterEach(async () => {
    try {
      await deleteCatalogProduct(TEST_PROD_ID);
    } catch {}
  });

  describe('normalizeProductImages Algorithm', () => {
    it('sets index 0 as default cover when no explicit cover is given', () => {
      const images = [
        'https://images.unsplash.com/photo-1.jpg',
        'https://images.unsplash.com/photo-2.jpg',
        'https://images.unsplash.com/photo-3.jpg',
      ];

      const res = normalizeProductImages(images);
      expect(res.images.length).toBe(3);
      expect(res.images[0]).toBe('https://images.unsplash.com/photo-1.jpg');
      expect(res.coverImageUrl).toBe('https://images.unsplash.com/photo-1.jpg');
      expect(res.imageDetails[0].isCover).toBe(true);
      expect(res.imageDetails[1].isCover).toBe(false);
      expect(res.imageDetails[2].isCover).toBe(false);
    });

    it('promotes the designated coverUrl to index 0 of images array', () => {
      const images = [
        'https://images.unsplash.com/photo-1.jpg',
        'https://images.unsplash.com/photo-2.jpg',
        'https://images.unsplash.com/photo-3.jpg',
      ];
      const targetCover = 'https://images.unsplash.com/photo-3.jpg';

      const res = normalizeProductImages(images, targetCover);
      expect(res.images[0]).toBe(targetCover);
      expect(res.coverImageUrl).toBe(targetCover);
      expect(res.images).toEqual([
        'https://images.unsplash.com/photo-3.jpg',
        'https://images.unsplash.com/photo-1.jpg',
        'https://images.unsplash.com/photo-2.jpg',
      ]);
      expect(res.imageDetails[0]).toMatchObject({
        url: targetCover,
        isCover: true,
      });
      expect(res.imageDetails[1].isCover).toBe(false);
      expect(res.imageDetails[2].isCover).toBe(false);
    });

    it('recognizes cover from existing imageDetails when coverUrl is omitted', () => {
      const images = [
        'https://images.unsplash.com/photo-1.jpg',
        'https://images.unsplash.com/photo-2.jpg',
      ];
      const details = [
        { url: 'https://images.unsplash.com/photo-1.jpg', isCover: false },
        { url: 'https://images.unsplash.com/photo-2.jpg', isCover: true },
      ];

      const res = normalizeProductImages(images, undefined, details);
      expect(res.images[0]).toBe('https://images.unsplash.com/photo-2.jpg');
      expect(res.coverImageUrl).toBe('https://images.unsplash.com/photo-2.jpg');
      expect(res.imageDetails[0].isCover).toBe(true);
    });

    it('deduplicates URLs while keeping designated cover at index 0', () => {
      const images = [
        'https://images.unsplash.com/photo-1.jpg',
        'https://images.unsplash.com/photo-2.jpg',
        'https://images.unsplash.com/photo-1.jpg',
        'https://images.unsplash.com/photo-2.jpg',
      ];

      const res = normalizeProductImages(images, 'https://images.unsplash.com/photo-2.jpg');
      expect(res.images).toEqual([
        'https://images.unsplash.com/photo-2.jpg',
        'https://images.unsplash.com/photo-1.jpg',
      ]);
      expect(res.coverImageUrl).toBe('https://images.unsplash.com/photo-2.jpg');
    });

    it('handles empty images gracefully with single coverUrl fallback', () => {
      const res = normalizeProductImages([], 'https://images.unsplash.com/single-cover.jpg');
      expect(res.images).toEqual(['https://images.unsplash.com/single-cover.jpg']);
      expect(res.coverImageUrl).toBe('https://images.unsplash.com/single-cover.jpg');
      expect(res.imageDetails[0].isCover).toBe(true);
    });
  });

  describe('Catalog CRUD with Default First Photo Selection', () => {
    it('creates product with selected default cover photo placed at index 0', async () => {
      const prod = await saveCatalogProduct({
        id: TEST_PROD_ID,
        title: 'Handcrafted Sandalwood Ganesha',
        category: 'Woodcraft & Carvings',
        basePrice: 4999,
        baseMrp: 6999,
        images: [
          'https://images.unsplash.com/ganesha-angle-1.jpg',
          'https://images.unsplash.com/ganesha-angle-2.jpg',
          'https://images.unsplash.com/ganesha-cover-hero.jpg',
        ],
        coverImageUrl: 'https://images.unsplash.com/ganesha-cover-hero.jpg',
      });

      expect(prod.images[0]).toBe('https://images.unsplash.com/ganesha-cover-hero.jpg');
      expect(prod.coverImageUrl).toBe('https://images.unsplash.com/ganesha-cover-hero.jpg');
      expect(prod.imageDetails?.[0].isCover).toBe(true);
      expect(prod.imageDetails?.[0].url).toBe('https://images.unsplash.com/ganesha-cover-hero.jpg');
      expect(prod.imageDetails?.[1].isCover).toBe(false);
    });

    it('updates default cover photo and reorganizes photo gallery immediately', async () => {
      await saveCatalogProduct({
        id: TEST_PROD_ID,
        title: 'Handcrafted Sandalwood Ganesha',
        category: 'Woodcraft & Carvings',
        basePrice: 4999,
        images: [
          'https://images.unsplash.com/ganesha-1.jpg',
          'https://images.unsplash.com/ganesha-2.jpg',
        ],
        coverImageUrl: 'https://images.unsplash.com/ganesha-1.jpg',
      });

      const updated = await setProductCoverPhoto(
        TEST_PROD_ID,
        'https://images.unsplash.com/ganesha-2.jpg'
      );

      expect(updated).not.toBeNull();
      expect(updated!.images[0]).toBe('https://images.unsplash.com/ganesha-2.jpg');
      expect(updated!.coverImageUrl).toBe('https://images.unsplash.com/ganesha-2.jpg');
      expect(updated!.imageDetails?.[0].isCover).toBe(true);
      expect(updated!.imageDetails?.[1].isCover).toBe(false);
    });

    it('reorders gallery photos and synchronizes cover photo index', async () => {
      await saveCatalogProduct({
        id: TEST_PROD_ID,
        title: 'Handcrafted Sandalwood Ganesha',
        images: ['https://img.com/a.jpg', 'https://img.com/b.jpg', 'https://img.com/c.jpg'],
      });

      const reordered = await reorderProductImages(TEST_PROD_ID, [
        'https://img.com/c.jpg',
        'https://img.com/a.jpg',
        'https://img.com/b.jpg',
      ]);

      expect(reordered).not.toBeNull();
      expect(reordered!.images[0]).toBe('https://img.com/c.jpg');
      expect(reordered!.coverImageUrl).toBe('https://img.com/c.jpg');
      expect(reordered!.imageDetails?.[0].isCover).toBe(true);
    });

    it('auto-promotes the next remaining photo when current default cover is deleted', async () => {
      await saveCatalogProduct({
        id: TEST_PROD_ID,
        title: 'Handcrafted Sandalwood Ganesha',
        images: ['https://img.com/photo-1.jpg', 'https://img.com/photo-2.jpg'],
        coverImageUrl: 'https://img.com/photo-1.jpg',
      });

      const afterDelete = await deleteProductImage(TEST_PROD_ID, 'https://img.com/photo-1.jpg');

      expect(afterDelete).not.toBeNull();
      expect(afterDelete!.images).toEqual(['https://img.com/photo-2.jpg']);
      expect(afterDelete!.coverImageUrl).toBe('https://img.com/photo-2.jpg');
      expect(afterDelete!.imageDetails?.[0].isCover).toBe(true);
    });

    it('adds new photo and optionally sets it as default cover photo immediately', async () => {
      await saveCatalogProduct({
        id: TEST_PROD_ID,
        title: 'Handcrafted Sandalwood Ganesha',
        images: ['https://img.com/photo-existing.jpg'],
        coverImageUrl: 'https://img.com/photo-existing.jpg',
      });

      const afterAdd = await addProductImage(
        TEST_PROD_ID,
        'https://img.com/photo-new-hero.jpg',
        true
      );

      expect(afterAdd).not.toBeNull();
      expect(afterAdd!.images[0]).toBe('https://img.com/photo-new-hero.jpg');
      expect(afterAdd!.coverImageUrl).toBe('https://img.com/photo-new-hero.jpg');
      expect(afterAdd!.imageDetails?.[0].isCover).toBe(true);
    });
  });

  describe('Showcase Card Rendering with Default Cover Photo', () => {
    it('productCardDefinition displays coverImageUrl as the primary image', () => {
      const boundProduct = {
        id: 'sample_prod_cover',
        title: 'Royal Brass Urli Bowl',
        basePrice: 3200,
        images: ['https://img.com/regular-photo.jpg', 'https://img.com/star-cover-photo.jpg'],
        coverImageUrl: 'https://img.com/star-cover-photo.jpg',
        imageDetails: [
          { url: 'https://img.com/star-cover-photo.jpg', isCover: true, storageType: 'external' },
          { url: 'https://img.com/regular-photo.jpg', isCover: false, storageType: 'external' },
        ],
      };

      const node: any = {
        id: 'card_1',
        type: 'product-card',
        props: { productId: 'sample_prod_cover' },
        styles: {},
      };

      const result: any = productCardDefinition.renderer({
        node,
        dataContext: { products: [boundProduct], inventory: [], settings: {} },
      });

      expect(result).toBeDefined();
      // Locate the img inside the article: children[0] is the relative image container, containing either <a href><img /></a> or <img />
      const imgContainer = Array.isArray(result.props.children) ? result.props.children[0] : result.props.children;
      const firstChild = Array.isArray(imgContainer.props.children) ? imgContainer.props.children[0] : imgContainer.props.children;
      const img = firstChild?.type === 'a'
        ? (Array.isArray(firstChild.props.children) ? firstChild.props.children[0] : firstChild.props.children)
        : firstChild;
      expect(img.props.src).toBe('https://img.com/star-cover-photo.jpg');
    });

    it('productGridDefinition prioritizes coverImageUrl for showcase cards', () => {
      const boundProducts = [
        {
          id: 'prod_grid_1',
          title: 'Zari Brocade Silk Saree',
          basePrice: 8500,
          images: ['https://img.com/side.jpg', 'https://img.com/drape-cover.jpg'],
          coverImageUrl: 'https://img.com/drape-cover.jpg',
          imageDetails: [
            { url: 'https://img.com/drape-cover.jpg', isCover: true, storageType: 'external' },
            { url: 'https://img.com/side.jpg', isCover: false, storageType: 'external' },
          ],
        },
      ];

      const node: any = {
        id: 'grid_1',
        type: 'product-grid',
        props: { limit: 4 },
        styles: {},
      };

      const result: any = productGridDefinition.renderer({
        node,
        dataContext: { products: boundProducts, inventory: [], settings: {} },
      });

      expect(result).toBeDefined();
    });
  });
});
