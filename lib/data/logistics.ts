import { prisma } from '../prisma';
import fallbackLogisticsData from './fallback/logistics.json';
import { LogisticsMethodData } from './types';
import { getTenantStoreAliases, isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
export type { LogisticsMethodData };

function loadFallbackLogistics(): LogisticsMethodData[] {
  return fallbackLogisticsData as unknown as LogisticsMethodData[];
}

export const logisticsService = {
  /**
   * List all logistics methods (scoped by storeId when supplied)
   */
  async list(filters?: { activeOnly?: boolean; storeId?: string }): Promise<LogisticsMethodData[]> {
    try {
      const where: any = {};
      if (filters?.activeOnly) where.active = true;
      if (filters?.storeId) where.storeId = { in: getTenantStoreAliases(filters.storeId) };

      const methods = await prisma.logisticsMethod.findMany({
        where,
        orderBy: { cost: 'asc' },
      });
      return methods as LogisticsMethodData[];
    } catch (err) {
      console.warn('[LogisticsService.list] Prisma error, using fallback JSON:', err);
      if (filters?.storeId && !isTenantMatch('artisancrafts', filters.storeId)) {
        return [];
      }
      let list = loadFallbackLogistics();
      if (filters?.activeOnly) list = list.filter((m) => m.active);
      return list;
    }
  },

  /**
   * Get a logistics method by ID
   */
  async get(id: string, storeId?: string): Promise<LogisticsMethodData | null> {
    try {
      const method = await prisma.logisticsMethod.findUnique({ where: { id } });
      if (method) {
        if (storeId && !isTenantMatch((method as any).storeId, storeId)) return null;
        return method as LogisticsMethodData;
      }
    } catch (err) {
      console.warn('[LogisticsService.get] Prisma error, using fallback JSON:', err);
    }

    if (storeId && !isTenantMatch('artisancrafts', storeId)) return null;
    const list = loadFallbackLogistics();
    return list.find((m) => m.id === id) || null;
  },

  /**
   * Create a logistics method
   */
  async create(data: Omit<LogisticsMethodData, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<LogisticsMethodData> {
    const safeStoreId = normalizeTenantStoreId(data.storeId, 'artisancrafts');
    try {
      const created = await prisma.logisticsMethod.create({
        data: {
          ...data,
          storeId: safeStoreId,
          zones: typeof data.zones === 'string' ? data.zones : JSON.stringify(data.zones || []),
        },
      });
      return created as LogisticsMethodData;
    } catch (err) {
      console.warn('[LogisticsService.create] Prisma error, returning in-memory mock:', err);
      return {
        ...data,
        storeId: safeStoreId,
        id: data.id || `log_${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  },

  /**
   * Update a logistics method
   */
  async update(id: string, data: Partial<Omit<LogisticsMethodData, 'id' | 'createdAt' | 'updatedAt'>>): Promise<LogisticsMethodData | null> {
    if (data.storeId) {
      const owned = await this.get(id, data.storeId);
      if (!owned) return null;
    }
    try {
      const updated = await prisma.logisticsMethod.update({
        where: { id },
        data: {
          ...data,
          zones: data.zones ? (typeof data.zones === 'string' ? data.zones : JSON.stringify(data.zones)) : undefined,
        },
      });
      return updated as LogisticsMethodData;
    } catch (err) {
      console.warn('[LogisticsService.update] Prisma error:', err);
      const existing = await this.get(id);
      if (!existing) return null;
      return { ...existing, ...data, updatedAt: new Date().toISOString() };
    }
  },

  /**
   * Delete a logistics method
   */
  async delete(id: string, storeId?: string): Promise<boolean> {
    if (storeId) {
      const owned = await this.get(id, storeId);
      if (!owned) return false;
    }
    try {
      if (storeId) {
        const res = await prisma.logisticsMethod.deleteMany({
          where: { id, storeId: { in: getTenantStoreAliases(storeId) } },
        });
        return res.count > 0;
      }
      await prisma.logisticsMethod.delete({ where: { id } });
      return true;
    } catch (err) {
      console.warn('[LogisticsService.delete] Prisma error:', err);
      return false;
    }
  },
};

