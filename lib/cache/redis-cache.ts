import { redis } from '@/lib/redis';
import { registerRealtimeCacheInvalidator } from '@/lib/realtime/event-bus';

interface L1Entry {
  expiresAt: number;
  value: unknown;
}

const L1_CACHE = new Map<string, L1Entry>();
const MAX_L1_ENTRIES = 250;

registerRealtimeCacheInvalidator(() => {
  L1_CACHE.clear();
});

export interface RedisCacheOptions {
  ttlMs: number;
  skipL1?: boolean;
}

/**
 * Two-tier cache: L1 in-memory Map (microsecond hits) backed by L2 Redis
 * (shared across horizontally scaled instances when REDIS_URL is configured).
 */
export async function getOrSetCache<T>(
  key: string,
  loader: () => Promise<T>,
  options: RedisCacheOptions
): Promise<T> {
  if (process.env.VITEST) {
    return loader();
  }

  const now = Date.now();
  const fullKey = `sh_cache:${key}`;

  // 1. L1 in-memory lookup
  if (!options.skipL1) {
    const l1 = L1_CACHE.get(fullKey);
    if (l1 && l1.expiresAt > now) {
      return l1.value as T;
    }
  }

  // 2. L2 Redis lookup
  try {
    const raw = await redis.get(fullKey);
    if (raw) {
      const parsed = JSON.parse(raw) as T;
      if (!options.skipL1) {
        if (L1_CACHE.size >= MAX_L1_ENTRIES) {
          const oldest = L1_CACHE.keys().next().value;
          if (oldest) L1_CACHE.delete(oldest);
        }
        L1_CACHE.set(fullKey, { value: parsed, expiresAt: now + Math.min(options.ttlMs, 30_000) });
      }
      return parsed;
    }
  } catch {
    // Non-fatal cache miss
  }

  // 3. Loader compute & populate L1 + L2
  const value = await loader();
  if (!options.skipL1) {
    if (L1_CACHE.size >= MAX_L1_ENTRIES) {
      const oldest = L1_CACHE.keys().next().value;
      if (oldest) L1_CACHE.delete(oldest);
    }
    L1_CACHE.set(fullKey, { value, expiresAt: now + Math.min(options.ttlMs, 30_000) });
  }
  try {
    await redis.set(fullKey, JSON.stringify(value), 'PX', options.ttlMs);
  } catch {
    // Non-fatal cache write failure
  }
  return value;
}

export async function invalidateCacheKey(key: string): Promise<void> {
  const fullKey = `sh_cache:${key}`;
  L1_CACHE.delete(fullKey);
  try {
    await redis.del(fullKey);
  } catch {}
}

export function invalidateLocalCachePrefix(prefix: string): void {
  const fullPrefix = `sh_cache:${prefix}`;
  L1_CACHE.forEach((_, k) => {
    if (k.startsWith(fullPrefix)) L1_CACHE.delete(k);
  });
}
