import { prisma } from '../prisma';
import fallbackInventoryData from './fallback/inventory.json';
import { InventoryData } from './types';
import { readDbJsonProducts } from './catalog-service';
import { getTenantStoreAliases, isTenantMatch } from '../security/tenant';
import { emitRealtimeEvent } from '../realtime/event-bus';
export type { InventoryData };

function loadFallbackInventory(): InventoryData[] {
  return fallbackInventoryData as unknown as InventoryData[];
}

export function computeStockStatus(quantity: number, threshold: number): string {
  if (quantity <= 0) return 'out_of_stock';
  if (quantity <= threshold) return 'low_stock';
  return 'in_stock';
}

export const inventoryService = {
  /**
   * List all inventory records with optional status filter across Prisma and Catalog
   */
  async list(filters?: { stockStatus?: string; storeId?: string }): Promise<InventoryData[]> {
    try {
      const where: any = {};
      if (filters?.stockStatus) where.stockStatus = filters.stockStatus;
      if (filters?.storeId) {
        where.product = { storeId: { in: getTenantStoreAliases(filters.storeId) } };
      }

      const items = await prisma.inventoryItem.findMany({
        where,
        include: { product: true },
        orderBy: { updatedAt: 'desc' },
      });

      // Overlay catalog products from data/db.json so URL imports and catalog products have inventory records
      const catalogProducts = readDbJsonProducts().filter((cp) =>
        filters?.storeId ? isTenantMatch(cp.storeId, filters.storeId) : true
      );
      const existingProductIds = new Set(items.map((i) => i.productId?.toLowerCase()));

      for (const cp of catalogProducts) {
        if (!existingProductIds.has(cp.id.toLowerCase())) {
          const qty = cp.stockQuantity ?? 10;
          const status =
            cp.status === 'OUT_OF_STOCK' || qty <= 0
              ? 'out_of_stock'
              : qty <= (cp.lowStockThreshold || 5)
                ? 'low_stock'
                : 'in_stock';

          if (!filters?.stockStatus || filters.stockStatus === status) {
            items.push({
              id: `inv_${cp.id}`,
              productId: cp.id,
              sku: cp.sku || `SKU-${cp.id}`,
              stockQuantity: qty,
              stockStatus: status,
              lowStockThreshold: cp.lowStockThreshold || 5,
              updatedAt: cp.updatedAt || new Date().toISOString(),
              product: {
                id: cp.id,
                storeId: cp.storeId || 'store_artisan_01',
                name: cp.title || (cp as any).name || 'Artisan Craft',
                price: typeof cp.basePrice === 'number' ? cp.basePrice * 100 : (cp as any).price || 0,
                category: cp.category || 'General',
              },
            } as any);
          }
        }
      }

      // Only merge fallback artisan inventory for unscoped calls or legacy artisan seed store
      if (!filters?.storeId || isTenantMatch('artisancrafts', filters.storeId)) {
        const fallbackItems = loadFallbackInventory();
        for (const fb of fallbackItems) {
          const existingIdx = items.findIndex((i) => i.sku?.toLowerCase() === fb.sku?.toLowerCase());
          if (existingIdx >= 0) {
            if ((items[existingIdx] as any).stockQuantity === 0) {
              items[existingIdx] = fb as any;
            }
          } else {
            items.push(fb as any);
          }
        }
      }

      return items as InventoryData[];
    } catch (err) {
      console.warn('[InventoryService.list] Prisma error, using fallback JSON:', err);
      if (filters?.storeId && !isTenantMatch('artisancrafts', filters.storeId)) {
        return [];
      }
      let items = loadFallbackInventory();
      if (filters?.stockStatus) items = items.filter((i) => i.stockStatus === filters.stockStatus);
      return items;
    }
  },

  /**
   * Get an inventory item by ID, ProductId, or SKU
   */
  async get(idOrProductIdOrSku: string, storeId?: string): Promise<InventoryData | null> {
    try {
      const item = await prisma.inventoryItem.findFirst({
        where: {
          OR: [
            { id: idOrProductIdOrSku },
            { productId: idOrProductIdOrSku },
            { sku: idOrProductIdOrSku },
          ],
        },
        include: { product: true },
      });
      if (item) {
        if (storeId && !isTenantMatch((item.product as any)?.storeId, storeId)) {
          return null;
        }
        return item as InventoryData;
      }
    } catch (err) {
      console.warn('[InventoryService.get] Prisma error, using fallback JSON:', err);
    }

    const catalogMatch = readDbJsonProducts().find(
      (cp) =>
        (cp.id === idOrProductIdOrSku || cp.sku === idOrProductIdOrSku) &&
        (!storeId || isTenantMatch(cp.storeId, storeId))
    );
    if (catalogMatch) {
      const qty = catalogMatch.stockQuantity ?? 10;
      const threshold = catalogMatch.lowStockThreshold || 5;
      return {
        id: `inv_${catalogMatch.id}`,
        productId: catalogMatch.id,
        sku: catalogMatch.sku || `SKU-${catalogMatch.id}`,
        stockQuantity: qty,
        stockStatus: computeStockStatus(qty, threshold),
        lowStockThreshold: threshold,
        updatedAt: catalogMatch.updatedAt || new Date().toISOString(),
        product: {
          id: catalogMatch.id,
          storeId: catalogMatch.storeId || 'store_artisan_01',
          name: catalogMatch.title || (catalogMatch as any).name || 'Artisan Craft',
          price: typeof catalogMatch.basePrice === 'number' ? catalogMatch.basePrice * 100 : (catalogMatch as any).price || 0,
          category: catalogMatch.category || 'General',
        },
      };
    }

    if (storeId && !isTenantMatch('artisancrafts', storeId)) {
      return null;
    }
    const items = loadFallbackInventory();
    return (
      items.find(
        (i) =>
          i.id === idOrProductIdOrSku ||
          i.productId === idOrProductIdOrSku ||
          i.sku === idOrProductIdOrSku
      ) || null
    );
  },

  /**
   * Create an inventory record
   */
  async create(data: Omit<InventoryData, 'id' | 'updatedAt' | 'product'> & { id?: string }): Promise<InventoryData> {
    const computedStatus = data.stockStatus || computeStockStatus(data.stockQuantity, data.lowStockThreshold);
    try {
      const created = await prisma.inventoryItem.create({
        data: {
          ...data,
          stockStatus: computedStatus,
        },
        include: { product: true },
      });
      emitRealtimeEvent({ table: 'products', eventType: 'INSERT', storeId: created.product?.storeId || null, recordId: created.productId });
      return created as InventoryData;
    } catch (err) {
      console.warn('[InventoryService.create] Prisma error, returning in-memory mock:', err);
      return {
        ...data,
        id: data.id || `inv_${Date.now()}`,
        stockStatus: computedStatus,
        updatedAt: new Date().toISOString(),
      };
    }
  },

  /**
   * Update stock count or threshold
   */
  async update(id: string, data: Partial<Omit<InventoryData, 'id' | 'updatedAt' | 'product'>>): Promise<InventoryData | null> {
    try {
      const current = await prisma.inventoryItem.findUnique({ where: { id } });
      const newQuantity = data.stockQuantity !== undefined ? data.stockQuantity : (current?.stockQuantity ?? 0);
      const newThreshold = data.lowStockThreshold !== undefined ? data.lowStockThreshold : (current?.lowStockThreshold ?? 5);
      const stockStatus = data.stockStatus || computeStockStatus(newQuantity, newThreshold);

      const updated = await prisma.inventoryItem.update({
        where: { id },
        data: {
          ...data,
          stockStatus,
        },
        include: { product: true },
      });
      emitRealtimeEvent({ table: 'products', eventType: 'UPDATE', storeId: updated.product?.storeId || null, recordId: updated.productId });
      return updated as InventoryData;
    } catch (err) {
      console.warn('[InventoryService.update] Prisma error:', err);
      const existing = await this.get(id);
      if (!existing) return null;
      return { ...existing, ...data, updatedAt: new Date().toISOString() };
    }
  },

  /**
   * Delete an inventory record
   */
  async delete(id: string): Promise<boolean> {
    try {
      await prisma.inventoryItem.delete({ where: { id } });
      return true;
    } catch (err) {
      console.warn('[InventoryService.delete] Prisma error:', err);
      return false;
    }
  },
};

