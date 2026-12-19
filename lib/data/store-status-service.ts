import { redis } from '../redis';
import { getTenantStoreAliases } from '../security/tenant';
import { ensureHydratedFromSupabase, syncPlatformAdminStateToSupabase } from '../storage/supabase-hydration';
import { emitRealtimeEvent } from '../realtime/event-bus';

// Persisted SuperAdmin activate/deactivate overrides (additive KV store).
// Rankings, stores-overview and the seller lock gate all read the same source.

export interface StoreStatusOverride {
  isActive: boolean;
  updatedAt: string;
}

function slugKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-');
}

const keyOf = (slug: string) => `admin:store-status:${slug}`;

export async function getStoreStatusOverride(...ids: Array<string | undefined | null>): Promise<StoreStatusOverride | null> {
  for (const raw of ids) {
    if (!raw) continue;
    for (const alias of getTenantStoreAliases(slugKey(raw))) {
      try {
        const value = await redis.get(keyOf(alias.toLowerCase()));
        if (value) {
          const parsed = JSON.parse(value);
          if (parsed && typeof parsed.isActive === 'boolean') return parsed as StoreStatusOverride;
        }
      } catch {}
    }
  }
  await ensureHydratedFromSupabase().catch(() => false);
  for (const raw of ids) {
    if (!raw) continue;
    for (const alias of getTenantStoreAliases(slugKey(raw))) {
      try {
        const value = await redis.get(keyOf(alias.toLowerCase()));
        if (value) {
          const parsed = JSON.parse(value);
          if (parsed && typeof parsed.isActive === 'boolean') return parsed as StoreStatusOverride;
        }
      } catch {}
    }
  }
  return null;
}

export async function setStoreStatusOverride(rawId: string, isActive: boolean): Promise<StoreStatusOverride> {
  const slug = slugKey(rawId);
  const record: StoreStatusOverride = { isActive: Boolean(isActive), updatedAt: new Date().toISOString() };
  for (const alias of getTenantStoreAliases(slug)) {
    const k = alias.toLowerCase();
    try {
      await redis.set(keyOf(k), JSON.stringify(record));
    } catch {}
    await syncPlatformAdminStateToSupabase('storeStatusOverrides', k, record).catch(() => undefined);
  }
  emitRealtimeEvent({ table: 'stores', eventType: 'UPDATE', storeId: slug, recordId: slug });
  return record;
}
