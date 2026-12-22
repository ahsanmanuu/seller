import { prisma } from '../prisma';
import fs from 'fs';
import path from 'path';

import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { ensureHydratedFromSupabase } from '../storage/supabase-hydration';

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
      let stores = await prisma.store.findMany({
        orderBy: { createdAt: 'desc' },
      });
      if (stores.length === 0) {
        await ensureHydratedFromSupabase().catch(() => false);
        stores = await prisma.store.findMany({
          orderBy: { createdAt: 'desc' },
        });
      }
      if (stores.length > 0) return stores as StoreData[];
    } catch (err) {
      console.warn('[StoreService.list] Prisma error, using fallback JSON:', err);
    }

    if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
      try {
        const { data } = await supabaseAdmin.from('stores').select('*').order('created_at', { ascending: false });
        if (Array.isArray(data) && data.length > 0) {
          return data.map((s: any) => ({
            id: s.id,
            name: s.name,
            slug: s.slug,
            category: s.category,
            ownerId: s.owner_id,
            ownerEmail: s.owner_email,
            createdAt: s.created_at,
          }));
        }
      } catch {}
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
        let store = await prisma.store.findFirst({
          where: {
            OR: [{ id: idOrSlug }, { slug: idOrSlug }],
          },
        });
        if (!store) {
          await ensureHydratedFromSupabase().catch(() => false);
          store = await prisma.store.findFirst({
            where: {
              OR: [{ id: idOrSlug }, { slug: idOrSlug }],
            },
          });
        }
        if (store) return store as StoreData;
      } else {
        let store = await prisma.store.findFirst();
        if (!store) {
          await ensureHydratedFromSupabase().catch(() => false);
          store = await prisma.store.findFirst();
        }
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
   * Best-effort Supabase write-back so stores survive Render restarts
   * (local Prisma SQLite is ephemeral). Fire-and-forget; failures warn only.
   */
  async syncStoreRowToSupabase(row: any): Promise<void> {
    try {
      if (!row?.id || process.env.VITEST || !supabaseAdmin || !isSupabaseConfigured()) return;
      const { error } = await supabaseAdmin.from('stores').upsert({
        id: String(row.id),
        name: row.name || String(row.id),
        slug: row.slug || String(row.id),
        owner_email: row.ownerEmail || row.owner_email || null,
        phone: row.phone || null,
        category: row.category || null,
        description: row.description || null,
        address: row.address || null,
        city: row.city || null,
        state: row.state || null,
        pincode: row.pincode || null,
        country: row.country || 'India',
        latitude: row.latitude ?? null,
        longitude: row.longitude ?? null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });
      if (error) console.warn('[StoreService] Supabase sync warning:', error.message);
    } catch (e: any) {
      console.warn('[StoreService] Supabase sync warning:', e?.message || e);
    }
  },

  /**
   * Create a store
   */
  async create(data: Omit<StoreData, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<StoreData> {
    try {
      const created = await prisma.store.create({
        data,
      });
      void this.syncStoreRowToSupabase(created);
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
      void this.syncStoreRowToSupabase(updated);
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
      try {
        if (supabaseAdmin && isSupabaseConfigured() && !process.env.VITEST) {
          await supabaseAdmin.from('stores').delete().eq('id', id);
        }
      } catch (e: any) { console.warn('[StoreService.delete] Supabase delete warning:', e?.message || e); }
      return true;
    } catch (err) {
      console.warn('[StoreService.delete] Prisma error:', err);
      return false;
    }
  },
};

