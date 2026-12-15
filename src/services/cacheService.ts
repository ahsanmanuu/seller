interface CacheEntry<T = unknown> {
  value: T;
  expiresAt: number;
  createdAt: number;
  tags: string[];
}

interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  evictions: number;
  size: number;
}

class CacheService {
  private store = new Map<string, CacheEntry>();
  private maxEntries = 1_000;
  private stats: CacheStats = { hits: 0, misses: 0, sets: 0, evictions: 0, size: 0 };

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) {
      this.stats.misses += 1;
      return null;
    }
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      this.stats.misses += 1;
      this.stats.size = this.store.size;
      return null;
    }
    this.stats.hits += 1;
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number, tags: string[] = []): void {
    if (this.store.size >= this.maxEntries) {
      this.evictOldest();
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + Math.max(1_000, ttlMs),
      createdAt: Date.now(),
      tags,
    });
    this.stats.sets += 1;
    this.stats.size = this.store.size;
  }

  delete(key: string): boolean {
    const deleted = this.store.delete(key);
    this.stats.size = this.store.size;
    return deleted;
  }

  invalidateTag(tag: string): number {
    let removed = 0;
    for (const [key, entry] of this.store) {
      if (entry.tags.includes(tag)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    this.stats.size = this.store.size;
    return removed;
  }

  clear(): void {
    this.store.clear();
    this.stats.size = 0;
  }

  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestCreated = Number.POSITIVE_INFINITY;
    for (const [key, entry] of this.store) {
      if (entry.createdAt < oldestCreated) {
        oldestCreated = entry.createdAt;
        oldestKey = key;
      }
    }
    if (oldestKey) {
      this.store.delete(oldestKey);
      this.stats.evictions += 1;
    }
  }

  getStats(): CacheStats {
    return { ...this.stats, size: this.store.size };
  }
}

export const cacheService = new CacheService();
