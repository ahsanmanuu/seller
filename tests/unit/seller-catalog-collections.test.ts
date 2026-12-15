import { describe, it, expect } from 'vitest';
import {
  deleteCatalogProduct,
  getCatalogProducts,
  saveCatalogProduct,
  updateCatalogProduct,
} from '@/lib/data/catalog-service';
import { CollectionService } from '@/src/services/collectionService';

describe('Seller Catalog & Collections Multi-Tenant Isolation & CRUD', () => {
  it('returns zero products and zero collections for an isolated fresh store', async () => {
    const freshStore = `fresh_cat_${Date.now()}`;
    const cat = getCatalogProducts({ storeId: freshStore });
    expect(cat.products).toEqual([]);
    expect(cat.summary.totalProducts).toBe(0);

    const cols = CollectionService.getCollections(freshStore);
    expect(cols).toEqual([]);
  });

  it('creates, updates, restocks, assigns to collection, and deletes products strictly per store', async () => {
    const storeId = `cat_test_${Date.now()}`;
    const saved = await saveCatalogProduct(
      {
        title: 'Handwoven Silk Stole',
        category: 'Textiles',
        basePrice: 1499,
        baseMrp: 1999,
        stockQuantity: 3,
        tags: ['silk', 'festive'],
      },
      storeId
    );
    expect(saved.id).toBeTruthy();

    const updated = await updateCatalogProduct(
      saved.id,
      { stockQuantity: 13, inventoryCount: 13, status: 'ACTIVE' },
      storeId
    );
    expect(updated?.stockQuantity).toBe(13);

    const col = CollectionService.createCollection(
      { title: 'Festive Edits', handle: `festive-${Date.now()}` },
      storeId
    );
    const assigned = CollectionService.addProductsToCollection(col.id, [saved.id], storeId);
    expect(assigned).toBeTruthy();

    const wrongStoreDelete = await deleteCatalogProduct(saved.id, 'different_store_xyz');
    expect(wrongStoreDelete).toBe(false);

    const deleted = await deleteCatalogProduct(saved.id, storeId);
    expect(deleted).toBe(true);
    CollectionService.deleteCollection(col.id, storeId);
  });
});
