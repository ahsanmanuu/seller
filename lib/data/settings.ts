import { prisma } from '../prisma';
import fallbackSettingsData from './fallback/settings.json';
import { StoreSettingsData } from './types';
import { getTenantStoreAliases, isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { ensureHydratedFromSupabase } from '../storage/supabase-hydration';
import { emitRealtimeEvent } from '../realtime/event-bus';
import { ConflictError } from '../errors/conflict-error';
export type { StoreSettingsData };

function loadFallbackSettings(): StoreSettingsData | null {
  return fallbackSettingsData as unknown as StoreSettingsData;
}

// Best-effort write-back so settings survive Render restarts (Supabase is the
// durable store; local Prisma SQLite is ephemeral). ALWAYS merges with existing
// cloud `settings` JSONB so _sellerAuth, kyc, membership, invoice, blueprint &
// domain configs are never wiped by a partial settings/branding/profile update.
async function syncStoreSettingsToSupabase(row: any): Promise<void> {
  try {
    if (!row?.storeId || process.env.VITEST) return;
    const { supabaseAdmin, isSupabaseConfigured } = await import('../storage/supabase-storage');
    if (!supabaseAdmin || !isSupabaseConfigured()) return;
    const { safeSupabaseUpsert } = await import('../geo/persist-location');
    const parse = (v: any, d: any) => { try { return typeof v === 'string' ? JSON.parse(v) : (v ?? d); } catch { return d; } };
    const parsedSocial = parse(row.socialLinks, {});
    const { data: existingRow } = await supabaseAdmin
      .from('store_settings')
      .select('settings')
      .eq('store_id', row.storeId)
      .maybeSingle();
    const prevSettings =
      existingRow?.settings && typeof existingRow.settings === 'object' && !Array.isArray(existingRow.settings)
        ? existingRow.settings
        : {};
    const prevSocial =
      prevSettings.socialLinks && typeof prevSettings.socialLinks === 'object' && !Array.isArray(prevSettings.socialLinks)
        ? prevSettings.socialLinks
        : {};
    const mergedSocial = {
      ...prevSocial,
      ...(parsedSocial && typeof parsedSocial === 'object' && !Array.isArray(parsedSocial) ? parsedSocial : {}),
    };
    // Preserve _sellerAuth if the incoming update omitted passwordHash/salt
    if (!mergedSocial._sellerAuth?.passwordHash && prevSocial._sellerAuth?.passwordHash) {
      mergedSocial._sellerAuth = { ...prevSocial._sellerAuth, ...(mergedSocial._sellerAuth || {}) };
    }
    const preservedTopAuth =
      mergedSocial._sellerAuth?.passwordHash
        ? mergedSocial._sellerAuth
        : prevSettings._sellerAuth;
    const settings: Record<string, any> = {
      ...prevSettings,
      storeName: row.storeName || prevSettings.storeName || '',
      logoUrl: row.logoUrl ?? prevSettings.logoUrl ?? '',
      faviconUrl: row.faviconUrl ?? prevSettings.faviconUrl ?? '',
      email: row.email || prevSettings.email || '',
      phone: row.phone || prevSettings.phone || '',
      address: row.address || prevSettings.address || '',
      city: row.city ?? prevSettings.city ?? null,
      state: row.state ?? prevSettings.state ?? null,
      pincode: row.pincode ?? prevSettings.pincode ?? null,
      country: row.country || prevSettings.country || 'India',
      latitude: row.latitude ?? prevSettings.latitude ?? null,
      longitude: row.longitude ?? prevSettings.longitude ?? null,
      socialLinks: mergedSocial,
      paymentMethods: parse(row.paymentMethods, prevSettings.paymentMethods || []),
      policies: parse(row.policies, prevSettings.policies || {}),
      ...(preservedTopAuth ? { _sellerAuth: preservedTopAuth } : {}),
    };
    await safeSupabaseUpsert(
      'store_settings',
      {
        store_id: row.storeId,
        settings,
        address: settings.address,
        city: settings.city,
        state: settings.state,
        pincode: settings.pincode,
        country: settings.country,
        latitude: settings.latitude,
        longitude: settings.longitude,
        updated_at: new Date().toISOString(),
      },
      'store_id'
    );
  } catch (e: any) {
    console.warn('[SettingsService] Supabase sync warning:', e?.message || e);
  }
}

export const settingsService = {
  /**
   * List all settings records (optionally scoped by tenant storeId)
   */
  async list(storeId?: string): Promise<StoreSettingsData[]> {
    try {
      const where: any = storeId ? { storeId: { in: getTenantStoreAliases(storeId) } } : undefined;
      let records = await prisma.storeSettings.findMany(where ? { where } : undefined);
      if (records.length === 0) {
        await ensureHydratedFromSupabase().catch(() => false);
        records = await prisma.storeSettings.findMany(where ? { where } : undefined);
      }
      if (records.length > 0) return records as StoreSettingsData[];
    } catch (err) {
      console.warn('[SettingsService.list] Prisma error, using fallback JSON:', err);
    }

    if (storeId && !isTenantMatch('artisancrafts', storeId)) {
      return [];
    }
    const fallback = loadFallbackSettings();
    return fallback ? [fallback] : [];
  },

  /**
   * Get store settings by ID or storeId, or return primary active store settings
   */
  async get(id?: string, storeId?: string): Promise<StoreSettingsData | null> {
    try {
      if (storeId) {
        const aliases = getTenantStoreAliases(storeId);
        let settings = await prisma.storeSettings.findFirst({
          where: id ? { id, storeId: { in: aliases } } : { storeId: { in: aliases } },
        });
        if (!settings) {
          await ensureHydratedFromSupabase().catch(() => false);
          settings = await prisma.storeSettings.findFirst({
            where: id ? { id, storeId: { in: aliases } } : { storeId: { in: aliases } },
          });
        }
        if (settings) return settings as StoreSettingsData;
      } else if (id) {
        let settings = await prisma.storeSettings.findUnique({ where: { id } });
        if (!settings) {
          await ensureHydratedFromSupabase().catch(() => false);
          settings = await prisma.storeSettings.findUnique({ where: { id } });
        }
        if (settings) return settings as StoreSettingsData;
      } else {
        let settings = await prisma.storeSettings.findFirst();
        if (!settings) {
          await ensureHydratedFromSupabase().catch(() => false);
          settings = await prisma.storeSettings.findFirst();
        }
        if (settings) return settings as StoreSettingsData;
      }
    } catch (err) {
      console.warn('[SettingsService.get] Prisma error, using fallback JSON:', err);
    }

    const scopeTarget = storeId || id;
    if (scopeTarget && !isTenantMatch('artisancrafts', scopeTarget)) {
      return null;
    }
    return loadFallbackSettings();
  },

  /**
   * Create store settings
   */
  async create(data: Omit<StoreSettingsData, 'id' | 'updatedAt'> & { id?: string }): Promise<StoreSettingsData> {
    const safeStoreId = normalizeTenantStoreId(data.storeId, 'artisancrafts');
    try {
      const created = await prisma.storeSettings.create({
        data: {
          ...data,
          storeId: safeStoreId,
          socialLinks: typeof data.socialLinks === 'string' ? data.socialLinks : JSON.stringify(data.socialLinks || {}),
          paymentMethods: typeof data.paymentMethods === 'string' ? data.paymentMethods : JSON.stringify(data.paymentMethods || []),
          policies: typeof data.policies === 'string' ? data.policies : JSON.stringify(data.policies || {}),
        },
      });
      emitRealtimeEvent({ table: 'store_settings', eventType: 'INSERT', storeId: safeStoreId, recordId: created.id });
      void syncStoreSettingsToSupabase(created);
      return created as StoreSettingsData;
    } catch (err) {
      console.warn('[SettingsService.create] Prisma error, returning in-memory mock:', err);
      return {
        ...data,
        storeId: safeStoreId,
        id: data.id || `settings_${Date.now()}`,
        updatedAt: new Date().toISOString(),
      };
    }
  },

  /**
   * Update store settings with optimistic locking
   */
  async update(
    id: string,
    data: Partial<Omit<StoreSettingsData, 'id' | 'updatedAt'>> & { expectedVersion?: number }
  ): Promise<StoreSettingsData | null> {
    const { contactPhone, contactEmail, expectedVersion, ...otherFields } = data as any;
    const phone = otherFields.phone || contactPhone;
    const email = otherFields.email || contactEmail;

    try {
      // Build where clause with version check for optimistic locking
      const whereClause: any = { id };
      if (expectedVersion !== undefined) {
        whereClause.version = expectedVersion;
      }

      const updated = await prisma.storeSettings.update({
        where: whereClause,
        data: {
          ...otherFields,
          ...(phone ? { phone } : {}),
          ...(email ? { email } : {}),
          socialLinks: data.socialLinks ? (typeof data.socialLinks === 'string' ? data.socialLinks : JSON.stringify(data.socialLinks)) : undefined,
          paymentMethods: data.paymentMethods ? (typeof data.paymentMethods === 'string' ? data.paymentMethods : JSON.stringify(data.paymentMethods)) : undefined,
          policies: data.policies ? (typeof data.policies === 'string' ? data.policies : JSON.stringify(data.policies)) : undefined,
          version: { increment: 1 },
        },
      });
      emitRealtimeEvent({ table: 'store_settings', eventType: 'UPDATE', storeId: updated.storeId, recordId: updated.id });
      void syncStoreSettingsToSupabase(updated);
      return updated as StoreSettingsData;
    } catch (err: any) {
      // Handle P2025 (record not found) - version mismatch
      if (err.code === 'P2025' && expectedVersion !== undefined) {
        // Get current version for conflict response
        const current = await prisma.storeSettings.findUnique({ where: { id }, select: { version: true } });
        const serverVersion = (current as { version?: number } | null)?.version || 0;
        throw new ConflictError(
          'Record was modified by another user. Please refresh and try again.',
          serverVersion,
          expectedVersion
        );
      }
      console.warn('[SettingsService.update] Prisma error:', err);
      const existing = await this.get(id);
      if (!existing) return null;
      return { ...existing, ...data, phone: phone || existing.phone, email: email || existing.email, updatedAt: new Date().toISOString() };
    }
  },

  /**
   * Delete store settings
   */
  async delete(id: string): Promise<boolean> {
    try {
      await prisma.storeSettings.delete({ where: { id } });
      return true;
    } catch (err) {
      console.warn('[SettingsService.delete] Prisma error:', err);
      return false;
    }
  },
};

