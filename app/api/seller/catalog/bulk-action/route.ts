import { NextRequest, NextResponse } from 'next/server';
import { deleteCatalogProduct, getCatalogProducts, updateCatalogProduct } from '@/lib/data/catalog-service';
import { CollectionService } from '@/src/services/collectionService';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import { recordStockAdjustment } from '@/lib/data/stock-adjustments';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(request, body, 'artisancrafts');

    const action = String(body.action || '').trim().toUpperCase();
    const productIds: string[] = Array.isArray(body.productIds) ? body.productIds.filter(Boolean) : [];
    if (!action || productIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Action and at least one productId are required.' },
        { status: 400 }
      );
    }

    let affectedCount = 0;
    let message = 'Bulk catalog action completed.';

    switch (action) {
      case 'BULK_PUBLISH':
      case 'BULK_ACTIVE': {
        for (const id of productIds) {
          const updated = await updateCatalogProduct(id, { status: 'ACTIVE' }, storeId);
          if (updated) affectedCount++;
        }
        message = `Activated ${affectedCount} product(s) on storefront.`;
        break;
      }
      case 'BULK_DRAFT': {
        for (const id of productIds) {
          const updated = await updateCatalogProduct(id, { status: 'DRAFT' }, storeId);
          if (updated) affectedCount++;
        }
        message = `Moved ${affectedCount} product(s) to Draft.`;
        break;
      }
      case 'BULK_BLOCK': {
        for (const id of productIds) {
          const updated = await updateCatalogProduct(id, { status: 'BLOCKED' }, storeId);
          if (updated) affectedCount++;
        }
        message = `Placed ${affectedCount} product(s) on Blocked/Hold.`;
        break;
      }
      case 'BULK_RESTOCK': {
        const delta = Number(body.delta) || 10;
        const { products } = getCatalogProducts({ storeId, limit: 500 });
        for (const id of productIds) {
          const p = products.find((item) => item.id === id);
          if (p) {
            const nextQty = Math.max(0, (Number(p.stockQuantity ?? p.inventoryCount) || 0) + delta);
            const updated = await updateCatalogProduct(
              id,
              { stockQuantity: nextQty, inventoryCount: nextQty, status: nextQty > 0 && p.status === 'OUT_OF_STOCK' ? 'ACTIVE' : p.status },
              storeId
            );
            if (updated) {
              affectedCount++;
              try {
                recordStockAdjustment({
                  storeId,
                  productId: id,
                  sku: p.sku,
                  delta: nextQty - (Number(p.stockQuantity ?? p.inventoryCount) || 0),
                  quantityBefore: Number(p.stockQuantity ?? p.inventoryCount) || 0,
                  quantityAfter: nextQty,
                  reason: `Bulk restock (${action})`,
                  actor: 'seller',
                });
              } catch {}
            }
          }
        }
        message = `Restocked +${delta} units across ${affectedCount} product(s).`;
        break;
      }
      case 'BULK_DELETE': {
        for (const id of productIds) {
          const ok = await deleteCatalogProduct(id, storeId);
          if (ok) affectedCount++;
        }
        message = `Deleted ${affectedCount} product(s) from catalog.`;
        break;
      }
      case 'BULK_ASSIGN_COLLECTION': {
        const collectionId = String(body.collectionId || '').trim();
        if (!collectionId) {
          return NextResponse.json({ success: false, error: 'collectionId is required.' }, { status: 400 });
        }
        const col = CollectionService.addProductsToCollection(collectionId, productIds, storeId);
        if (!col) {
          return NextResponse.json({ success: false, error: 'Target collection not found.' }, { status: 404 });
        }
        affectedCount = productIds.length;
        message = `Added ${affectedCount} product(s) to "${col.title}".`;
        break;
      }
      default:
        return NextResponse.json({ success: false, error: `Unknown bulk action: ${action}` }, { status: 400 });
    }

    return NextResponse.json({ success: true, affectedCount, message });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Bulk catalog operation failed' },
      { status: 500 }
    );
  }
}
