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

