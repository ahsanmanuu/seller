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

async function readStoreStatusLocal(...ids: Array<string | undefined | null>): Promise<StoreStatusOverride | null> {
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

export async function getStoreStatusOverride(...ids: Array<string | undefined | null>): Promise<StoreStatusOverride | null> {
  const localHit = await readStoreStatusLocal(...ids);
  if (localHit) return localHit;
  await ensureHydratedFromSupabase().catch(() => false);
  return await readStoreStatusLocal(...ids);
}

/**
 * Batch lookup for multiple stores (avoids N+1 hydration calls in rankings & admin overview).
 */
export async function getStoreStatusOverridesBatch(
  entries: Array<{ id?: string | null; slug?: string | null }>
): Promise<Map<string, StoreStatusOverride>> {
  const out = new Map<string, StoreStatusOverride>();
  if (!entries.length) return out;
  let needHydrate = false;
  for (const e of entries) {
    const hit = await readStoreStatusLocal(e.id, e.slug);
    if (hit) {
      if (e.id) out.set(String(e.id).toLowerCase(), hit);
      if (e.slug) out.set(String(e.slug).toLowerCase(), hit);
    } else {
      needHydrate = true;
    }
  }
  if (needHydrate) {
    await ensureHydratedFromSupabase().catch(() => false);
    for (const e of entries) {
      const k1 = e.id ? String(e.id).toLowerCase() : '';
      const k2 = e.slug ? String(e.slug).toLowerCase() : '';
      if ((k1 && out.has(k1)) || (k2 && out.has(k2))) continue;
      const hit = await readStoreStatusLocal(e.id, e.slug);
      if (hit) {
        if (k1) out.set(k1, hit);
        if (k2) out.set(k2, hit);
      }
    }
  }
  return out;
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
