import { NextRequest, NextResponse } from 'next/server';
import { inventoryService } from '@/lib/data/inventory';
import { readDbJsonProducts, writeDbJsonProducts } from '@/lib/data/catalog-service';
import { supabaseAdmin, isSupabaseConfigured } from '@/lib/storage/supabase-storage';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const stockStatus = searchParams.get('stockStatus') || undefined;
    const storeId = extractStoreIdFromRequest(request);

    const items = await inventoryService.list({ stockStatus, storeId });
    return NextResponse.json({ success: true, count: items.length, data: items });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, productId, stockQuantity, stockStatus, lowStockThreshold, sku } = body;
    const storeId = extractStoreIdFromRequest(request, body);

    const targetId = id || productId;
    if (!targetId) {
      return NextResponse.json({ success: false, error: 'Inventory ID or Product ID is required.' }, { status: 400 });
    }

    if (stockQuantity !== undefined && (!Number.isInteger(Number(stockQuantity)) || Number(stockQuantity) < 0)) {
      return NextResponse.json({ success: false, error: 'stockQuantity must be a non-negative integer.' }, { status: 400 });
    }
    if (lowStockThreshold !== undefined && (!Number.isInteger(Number(lowStockThreshold)) || Number(lowStockThreshold) < 0)) {
      return NextResponse.json({ success: false, error: 'lowStockThreshold must be a non-negative integer.' }, { status: 400 });
    }
    if (stockStatus !== undefined && !['in_stock', 'low_stock', 'out_of_stock'].includes(String(stockStatus))) {
      return NextResponse.json({ success: false, error: 'stockStatus must be in_stock, low_stock, or out_of_stock.' }, { status: 400 });
    }

    const existing = await inventoryService.get(targetId, storeId);
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Inventory item not found.' }, { status: 404 });
    }

    const updated = await inventoryService.update(existing.id, {
      stockQuantity,
      stockStatus,
      lowStockThreshold,
      sku,
    });

    // Mirror stock / SKU change into data/db.json & Supabase so Collections and Catalog stay synced
    try {
      const pid = existing.productId || targetId;
      const allCatalog = readDbJsonProducts();
      const idx = allCatalog.findIndex((p) => p.id === pid);
      if (idx !== -1) {
        if (typeof stockQuantity === 'number') {
          allCatalog[idx].stockQuantity = stockQuantity;
          allCatalog[idx].inventoryCount = stockQuantity;
        }
        if (typeof sku === 'string' && sku.trim()) {
          allCatalog[idx].sku = sku.trim();
        }
        allCatalog[idx].updatedAt = new Date().toISOString();
        writeDbJsonProducts(allCatalog);
      }
      if (isSupabaseConfigured() && supabaseAdmin) {
        const patch: Record<string, any> = {};
        if (typeof stockQuantity === 'number') patch.stock_quantity = stockQuantity;
        if (typeof sku === 'string' && sku.trim()) patch.sku = sku.trim();
        if (Object.keys(patch).length > 0) {
          await supabaseAdmin.from('products').update(patch).eq('id', pid);
        }
      }

      // Adjustment ledger + collections snapshot refresh (previously stock went stale in collections)
      const adjStoreId = (allCatalog[idx >= 0 ? idx : -1] as any)?.storeId || storeId || (existing as any).storeId || 'artisancrafts';
      if (typeof stockQuantity === 'number' && idx !== -1) {
        try {
          const { recordStockAdjustment } = await import('@/lib/data/stock-adjustments');
          recordStockAdjustment({
            storeId: adjStoreId,
            productId: pid,
            sku: typeof sku === 'string' && sku.trim() ? sku.trim() : (existing as any).sku,
            delta: stockQuantity - (Number((existing as any).stockQuantity) || 0),
            quantityBefore: Number((existing as any).stockQuantity) || 0,
            quantityAfter: stockQuantity,
            reason: 'Inventory update via /api/data/inventory',
            actor: 'inventory',
          });
        } catch {}
      }
      try {
        const { CollectionService } = await import('@/src/services/collectionService');
        CollectionService.syncStoreCollectionsSnapshot(adjStoreId);
      } catch {}
    } catch {}

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

