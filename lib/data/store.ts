import { prisma } from '../prisma';
import fs from 'fs';
import path from 'path';

export interface StoreData {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  category?: string | null;
  ownerId?: string | null;
  ownerEmail?: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

function loadFallbackStore(): StoreData | null {
  try {
    const fallbackPath = path.join(process.cwd(), 'lib/data/fallback/store.json');
    if (fs.existsSync(fallbackPath)) {
      return JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
    }
  } catch (err) {
    console.warn('[StoreService] Failed to load fallback JSON:', err);
  }
  return null;
}

export const storeService = {
  /**
   * List all stores
   */
  async list(): Promise<StoreData[]> {
    try {
      const stores = await prisma.store.findMany({
        orderBy: { createdAt: 'desc' },
      });
      if (stores.length > 0) return stores as StoreData[];
    } catch (err) {
      console.warn('[StoreService.list] Prisma error, using fallback JSON:', err);
    }

    const fallback = loadFallbackStore();
    return fallback ? [fallback] : [];
  },

  /**
   * Get store by ID or Slug
   */
  async get(idOrSlug?: string): Promise<StoreData | null> {
    try {
      if (idOrSlug) {
        const store = await prisma.store.findFirst({
          where: {
            OR: [{ id: idOrSlug }, { slug: idOrSlug }],
          },
        });
        if (store) return store as StoreData;
      } else {
        const store = await prisma.store.findFirst();
        if (store) return store as StoreData;
      }
    } catch (err) {
      console.warn('[StoreService.get] Prisma error, using fallback JSON:', err);
    }

    const fallback = loadFallbackStore();
    if (!idOrSlug) return fallback;
    return fallback && (fallback.id === idOrSlug || fallback.slug === idOrSlug) ? fallback : null;
  },

  /**
   * Create a store
   */
  async create(data: Omit<StoreData, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<StoreData> {
    try {
      const created = await prisma.store.create({
        data,
      });
      return created as StoreData;
    } catch (err) {
      console.warn('[StoreService.create] Prisma error, returning in-memory mock:', err);
      return {
        ...data,
        id: data.id || `store_${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  },

  /**
   * Update a store
   */
  async update(id: string, data: Partial<Omit<StoreData, 'id' | 'createdAt' | 'updatedAt'>>): Promise<StoreData | null> {
    try {
      const updated = await prisma.store.update({
        where: { id },
        data,
      });
      return updated as StoreData;
    } catch (err) {
      console.warn('[StoreService.update] Prisma error:', err);
      const existing = await this.get(id);
      if (!existing) return null;
      return { ...existing, ...data, updatedAt: new Date().toISOString() };
    }
  },

  /**
   * Delete a store
   */
  async delete(id: string): Promise<boolean> {
    try {
      await prisma.store.delete({ where: { id } });
      return true;
    } catch (err) {
      console.warn('[StoreService.delete] Prisma error:', err);
      return false;
    }
  },
};

