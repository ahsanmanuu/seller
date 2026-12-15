/**
 * Builder Authorization & Multi-Tenant Isolation Guards
 */

import { db } from "../db/database.js";

export class BuilderAuthorization {
  /**
   * Verifies that the seller has write permissions for the requested store.
   */
  public static verifyStoreAccess(storeId: string, sellerId?: string): { authorized: boolean; error?: string; store?: any } {
    if (!storeId) {
      return { authorized: false, error: "storeId is required" };
    }

    const cleanStoreId = storeId.trim();
    const store = db.stores.find((s: any) => s.id === cleanStoreId || s.slug === cleanStoreId);

    if (!store) {
      return { authorized: false, error: `Store with ID "${storeId}" does not exist` };
    }

    // In multi-tenant environments, verify seller owns or is member of store
    const storeObj = store as any;
    if (sellerId && storeObj.sellerId && storeObj.sellerId !== sellerId) {
      return { authorized: false, error: "Unauthorized: You do not own this store builder project." };
    }

    return { authorized: true, store };
  }

  /**
   * Verifies that an asset belongs to the store.
   */
  public static verifyAssetOwnership(assetStoreId: string, requestingStoreId: string): boolean {
    return assetStoreId === requestingStoreId;
  }
}
