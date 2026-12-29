import fs from 'fs';
import path from 'path';

export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode?: string, ttlMs?: number): Promise<'OK'>;
  del(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  ttl(key: string): Promise<number>;
  publish(channel: string, message: string): Promise<number>;
  duplicate(): RedisLike & {
    subscribe(channel: string): Promise<void>;
    unsubscribe(channel?: string): Promise<void>;
    on(event: string, cb: (channel: string, message: string) => void): void;
    quit(): Promise<void>;
  };
}

interface KvEntry {
  value: string;
  expiresAt?: number;
}

const KV_FILE = path.resolve(process.cwd(), 'data', 'runtime-kv.json');
const memStore = new Map<string, KvEntry>();
const pubSubListeners = new Map<string, Set<(channel: string, message: string) => void>>();
let hydratedFromDisk = false;

function hydrateStore(): void {
  if (hydratedFromDisk) return;
  hydratedFromDisk = true;
  try {
    if (!fs.existsSync(KV_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(KV_FILE, 'utf-8'));
    if (raw && typeof raw === 'object') {
      const now = Date.now();
      for (const [k, v] of Object.entries(raw)) {
        const entry = v as KvEntry;
        if (entry && typeof entry.value === 'string' && (!entry.expiresAt || entry.expiresAt > now)) {
          memStore.set(k, entry);
        }
      }
    }
  } catch {}
}

function persistStore(): void {
  try {
    const dir = path.dirname(KV_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const now = Date.now();
    const out: Record<string, KvEntry> = {};
    for (const [k, v] of memStore.entries()) {
      if (!v.expiresAt || v.expiresAt > now) out[k] = v;
    }
    const tmpFile = `${KV_FILE}.${process.pid}.${now}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(out, null, 2), 'utf-8');
    fs.renameSync(tmpFile, KV_FILE);
  } catch {}
}

function getLiveEntry(key: string): KvEntry | null {
  hydrateStore();
  const entry = memStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt && entry.expiresAt <= Date.now()) {
    memStore.delete(key);
    persistStore();
    return null;
  }
  return entry;
}

class LocalRedisClient implements RedisLike {
  async get(key: string): Promise<string | null> {
    return getLiveEntry(key)?.value ?? null;
  }

  async set(key: string, value: string, mode?: string, ttlMs?: number): Promise<'OK'> {
    hydrateStore();
    let expiresAt: number | undefined;
    if (mode && typeof ttlMs === 'number' && ttlMs > 0) {
      const upper = mode.toUpperCase();
      expiresAt = Date.now() + (upper === 'EX' ? ttlMs * 1000 : ttlMs);
    }
    memStore.set(key, { value: String(value), ...(expiresAt ? { expiresAt } : {}) });
    if (key !== 'health:check') persistStore();
    return 'OK';
  }

  async del(key: string): Promise<number> {
    hydrateStore();
    const existed = memStore.delete(key) ? 1 : 0;
    if (existed && key !== 'health:check') persistStore();
    return existed;
  }

  async incr(key: string): Promise<number> {
    const existing = getLiveEntry(key);
    const next = (existing ? parseInt(existing.value, 10) || 0 : 0) + 1;
    memStore.set(key, { value: String(next), ...(existing?.expiresAt ? { expiresAt: existing.expiresAt } : {}) });
    persistStore();
    return next;
  }

  async ttl(key: string): Promise<number> {
    const existing = getLiveEntry(key);
    if (!existing) return -2;
    if (!existing.expiresAt) return -1;
    return Math.max(0, Math.ceil((existing.expiresAt - Date.now()) / 1000));
  }

  async publish(channel: string, message: string): Promise<number> {
    const listeners = pubSubListeners.get(channel);
    if (!listeners || listeners.size === 0) return 0;
    for (const cb of listeners) {
      try {
        cb(channel, message);
      } catch {}
    }
    return listeners.size;
  }

  duplicate() {
    const channels = new Set<string>();
    const callbacks = new Set<(channel: string, message: string) => void>();
    const dispatch = (ch: string, msg: string) => {
      for (const cb of callbacks) cb(ch, msg);
    };
    const subClient = new LocalRedisClient() as LocalRedisClient & {
      subscribe(channel: string): Promise<void>;
      unsubscribe(channel?: string): Promise<void>;
      on(event: string, cb: (channel: string, message: string) => void): void;
      quit(): Promise<void>;
    };
    subClient.subscribe = async (channel: string) => {
      channels.add(channel);
      if (!pubSubListeners.has(channel)) pubSubListeners.set(channel, new Set());
      pubSubListeners.get(channel)!.add(dispatch);
    };
    subClient.unsubscribe = async (channel?: string) => {
      const targets = channel ? [channel] : Array.from(channels);
      for (const ch of targets) {
        pubSubListeners.get(ch)?.delete(dispatch);
        channels.delete(ch);
      }
    };
    subClient.on = (event: string, cb: (channel: string, message: string) => void) => {
      if (event === 'message') callbacks.add(cb);
    };
    subClient.quit = async () => {
      await subClient.unsubscribe();
      callbacks.clear();
    };
    return subClient;
  }
}

let singletonClient: LocalRedisClient | null = null;
let realRedisClient: any = null;
let realRedisUnavailableUntil = 0;

function getRealRedisClient(): any | null {
  const url = String(process.env.REDIS_URL || '').trim();
  if (!url || process.env.VITEST || Date.now() < realRedisUnavailableUntil) return null;
  if (realRedisClient) return realRedisClient;
  try {
    // Dynamic require avoids bundler edge issues and works seamlessly in Node runtime
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const IORedis = require('ioredis');
    const client = new IORedis(url, {
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      lazyConnect: true,
      connectTimeout: 2500,
    });
    client.on('error', () => {
      realRedisUnavailableUntil = Date.now() + 30_000;
    });
    realRedisClient = client;
    return realRedisClient;
  } catch {
    realRedisUnavailableUntil = Date.now() + 30_000;
    return null;
  }
}

export function getRedisMode(): 'redis' | 'local-memory' {
  return getRealRedisClient() ? 'redis' : 'local-memory';
}

function getLocalRedis(): LocalRedisClient {
  if (!singletonClient) {
    singletonClient = new LocalRedisClient();
  }
  return singletonClient;
}

class HybridRedisClient implements RedisLike {
  async get(key: string): Promise<string | null> {
    const remote = getRealRedisClient();
    if (remote) {
      try {
        if (remote.status === 'wait') await remote.connect().catch(() => undefined);
        const val = await remote.get(key);
        if (val !== undefined) return val;
      } catch {
        realRedisUnavailableUntil = Date.now() + 30_000;
      }
    }
    return getLocalRedis().get(key);
  }

  async set(key: string, value: string, mode?: string, ttlMs?: number): Promise<'OK'> {
    const remote = getRealRedisClient();
    if (remote) {
      try {
        if (remote.status === 'wait') await remote.connect().catch(() => undefined);
        if (mode && typeof ttlMs === 'number' && ttlMs > 0) {
          await remote.set(key, String(value), mode.toUpperCase(), Math.round(ttlMs));
        } else {
          await remote.set(key, String(value));
        }
        return 'OK';
      } catch {
        realRedisUnavailableUntil = Date.now() + 30_000;
      }
    }
    return getLocalRedis().set(key, value, mode, ttlMs);
  }

  async del(key: string): Promise<number> {
    const remote = getRealRedisClient();
    if (remote) {
      try {
        if (remote.status === 'wait') await remote.connect().catch(() => undefined);
        return await remote.del(key);
      } catch {
        realRedisUnavailableUntil = Date.now() + 30_000;
      }
    }
    return getLocalRedis().del(key);
  }

  async incr(key: string): Promise<number> {
    const remote = getRealRedisClient();
    if (remote) {
      try {
        if (remote.status === 'wait') await remote.connect().catch(() => undefined);
        return await remote.incr(key);
      } catch {
        realRedisUnavailableUntil = Date.now() + 30_000;
      }
    }
    return getLocalRedis().incr(key);
  }

  async ttl(key: string): Promise<number> {
    const remote = getRealRedisClient();
    if (remote) {
      try {
        if (remote.status === 'wait') await remote.connect().catch(() => undefined);
        return await remote.ttl(key);
      } catch {
        realRedisUnavailableUntil = Date.now() + 30_000;
      }
    }
    return getLocalRedis().ttl(key);
  }

  async publish(channel: string, message: string): Promise<number> {
    const remote = getRealRedisClient();
    if (remote) {
      try {
        if (remote.status === 'wait') await remote.connect().catch(() => undefined);
        return await remote.publish(channel, message);
      } catch {
        realRedisUnavailableUntil = Date.now() + 30_000;
      }
    }
    return getLocalRedis().publish(channel, message);
  }

  duplicate() {
    return getLocalRedis().duplicate();
  }
}

let hybridClient: HybridRedisClient | null = null;

export function getRedis(): RedisLike {
  if (!hybridClient) {
    hybridClient = new HybridRedisClient();
  }
  return hybridClient;
}

export const redis = getRedis();

export async function setWithExpiry(key: string, value: string, ttlMs: number): Promise<void> {
  await redis.set(key, value, 'PX', ttlMs);
}

export async function getWithExpiry(key: string): Promise<string | null> {
  return redis.get(key);
}

export async function deleteKey(key: string): Promise<void> {
  await redis.del(key);
}

export async function incrementKey(key: string): Promise<number> {
  return redis.incr(key);
}

export async function getTtl(key: string): Promise<number> {
  return redis.ttl(key);
}

export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): Promise<{ allowed: boolean; attempts: number; remaining: number; resetAt: number }> {
  const current = await redis.get(key);
  const attempts = current ? parseInt(current, 10) : 0;
  const remaining = Math.max(0, maxAttempts - attempts);
  let resetAt = Date.now() + windowMs;
  if (current) {
    const ttl = await redis.ttl(key);
    if (ttl > 0) resetAt = Date.now() + ttl * 1000;
  }
  return { allowed: attempts < maxAttempts, attempts, remaining, resetAt };
}

export async function incrementRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): Promise<{ attempts: number; remaining: number; resetAt: number; rateLimited: boolean }> {
  const current = await redis.get(key);
  const attempts = current ? parseInt(current, 10) : 0;
  const newAttempts = attempts + 1;
  if (newAttempts === 1) {
    await redis.set(key, String(newAttempts), 'PX', windowMs);
  } else {
    await redis.incr(key);
  }
  const ttl = await redis.ttl(key);
  const resetAt = Date.now() + (ttl > 0 ? ttl * 1000 : windowMs);
  return {
    attempts: newAttempts,
    remaining: Math.max(0, maxAttempts - newAttempts),
    resetAt,
    rateLimited: newAttempts >= maxAttempts,
  };
}

export async function clearRateLimit(key: string): Promise<void> {
  await redis.del(key);
}

export async function setSession(sessionId: string, data: any, ttlMs: number): Promise<void> {
  await redis.set(`session:${sessionId}`, JSON.stringify(data), 'PX', ttlMs);
}

export async function getSession(sessionId: string): Promise<any | null> {
  const data = await redis.get(`session:${sessionId}`);
  return data ? JSON.parse(data) : null;
}

export async function deleteSession(sessionId: string): Promise<void> {
  await redis.del(`session:${sessionId}`);
}

export async function publish(channel: string, message: any): Promise<void> {
  await redis.publish(channel, JSON.stringify(message));
}

export function subscribe(channel: string, handler: (message: any) => void): () => void {
  const subscriber = redis.duplicate();
  subscriber.subscribe(channel);
  subscriber.on('message', (ch: string, msg: string) => {
    if (ch === channel) {
      try {
        handler(JSON.parse(msg));
      } catch (err) {
        console.error('[Redis Pub/Sub] Parse error:', err);
      }
    }
  });
  return () => {
    subscriber.unsubscribe(channel);
    subscriber.quit();
  };
}
