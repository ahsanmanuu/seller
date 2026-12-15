import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import {
  deleteCatalogProduct,
  saveCatalogProduct,
  subscribeCatalogChanges,
} from '@/lib/data/catalog-service';
import { listStockAdjustments, recordStockAdjustment } from '@/lib/data/stock-adjustments';
import { GET as listCollections, POST as createCollection } from '@/app/api/seller/collections/route';
import { DELETE as deleteCollectionRoute } from '@/app/api/seller/collections/[id]/route';

const uniq = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

describe('Catalog / Inventory / Collections pipeline', () => {
  it('records and lists stock adjustments per store', () => {
    const storeId = uniq('adjstore');
    const adj = recordStockAdjustment({
      storeId, productId: 'prod_x', sku: 'SKU-X', delta: 10, quantityBefore: 5, quantityAfter: 15, reason: 'Restock', actor: 'seller',
    });
    expect(adj.id).toBeTruthy();
    const list = listStockAdjustments(storeId, 'prod_x');
    expect(list.length).toBe(1);
    expect(list[0].delta).toBe(10);
    expect(listStockAdjustments(storeId, 'other')).toHaveLength(0);
  });

  it('enforces per-store SKU uniqueness and notifies catalog subscribers on save', async () => {
    const storeId = uniq('skustore');
    const sku = `SKU-${Date.now().toString(36).toUpperCase()}`;
    const seen: string[] = [];
    const unsub = subscribeCatalogChanges(storeId, (id) => seen.push(id));
    let firstId = '';
    try {
      const first = await saveCatalogProduct(
        { title: `SKU Test ${sku}`, sku, basePrice: 999, stockQuantity: 3 },
        storeId
      );
      firstId = first.id;
      expect(seen.length).toBeGreaterThanOrEqual(1);

      await expect(
        saveCatalogProduct({ title: `SKU Clash ${sku}`, sku, basePrice: 499 }, storeId)
      ).rejects.toThrow(/already exists/);
    } finally {
      unsub();
      if (firstId) await deleteCatalogProduct(firstId, storeId).catch(() => false);
    }
  }, 60000);

  it('seller collections routes are tenant-scoped (create/list/delete, cross-tenant 404)', async () => {
    const storeA = uniq('colstorea');
    const storeB = uniq('colstoreb');

    const createRes = await createCollection(new NextRequest(`http://localhost/api/seller/collections?storeId=${storeA}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Festive Edit', storeId: storeA }),
    }));
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const colId = created.collection.id;
    expect(created.collection.storeId).toBe(storeA);

    const listB = await listCollections(new NextRequest(`http://localhost/api/seller/collections?storeId=${storeB}`));
    const listBJson: any = await listB.json();
    expect(listBJson.collections.some((c: any) => c.id === colId)).toBe(false);

    const crossDelete = await deleteCollectionRoute(
      new NextRequest(`http://localhost/api/seller/collections/${colId}?storeId=${storeB}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: colId }) }
    );
    expect(crossDelete.status).toBe(404);

    const ownDelete = await deleteCollectionRoute(
      new NextRequest(`http://localhost/api/seller/collections/${colId}?storeId=${storeA}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: colId }) }
    );
    expect(ownDelete.status).toBe(200);
  }, 60000);
});
