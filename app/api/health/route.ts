import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { redis, getRedisMode } from '@/lib/redis';
import { getAllCircuitBreakerSnapshots } from '@/lib/resilience/circuit-breaker';

export const dynamic = 'force-dynamic';

const CHECK_TIMEOUT_MS = 3000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

async function checkDatabase(): Promise<{ name: string; status: 'healthy' | 'degraded'; latencyMs: number; error?: string }> {
  const start = Date.now();
  try {
    const result = await withTimeout(prisma.$queryRaw`SELECT 1`, CHECK_TIMEOUT_MS);
    if (result === null) {
      return { name: 'database', status: 'degraded', latencyMs: CHECK_TIMEOUT_MS, error: 'Timeout' };
    }
    return { name: 'database', status: 'healthy', latencyMs: Date.now() - start };
  } catch (err: any) {
    return { name: 'database', status: 'degraded', latencyMs: Date.now() - start, error: err.message };
  }
}

async function checkSupabase(): Promise<{ name: string; status: 'healthy' | 'degraded'; latencyMs: number; error?: string }> {
  const start = Date.now();
  if (!isSupabaseConfigured() || !supabaseAdmin) {
    return { name: 'supabase', status: 'degraded', latencyMs: 0, error: 'Not configured' };
  }
  try {
    const query = supabaseAdmin.from('stores').select('id').limit(1).maybeSingle();
    const result = await withTimeout(Promise.resolve(query as any), CHECK_TIMEOUT_MS) as { data: { id: string } | null; error: { message: string } | null } | null;
    if (result === null) {
      return { name: 'supabase', status: 'degraded', latencyMs: CHECK_TIMEOUT_MS, error: 'Timeout' };
    }
    if (result && result.error) {
      return { name: 'supabase', status: 'degraded', latencyMs: Date.now() - start, error: result.error.message };
    }
    return { name: 'supabase', status: 'healthy', latencyMs: Date.now() - start };
  } catch (err: any) {
    return { name: 'supabase', status: 'degraded', latencyMs: Date.now() - start, error: err.message };
  }
}

async function checkRedis(): Promise<{ name: string; status: 'healthy' | 'degraded'; latencyMs: number; error?: string }> {
  const start = Date.now();
  try {
    const result = await withTimeout(redis.set('health:check', 'ok', 'PX', 1000), CHECK_TIMEOUT_MS);
    if (result === null) {
      return { name: 'redis', status: 'degraded', latencyMs: CHECK_TIMEOUT_MS, error: 'Timeout' };
    }
    await redis.del('health:check');
    return { name: 'redis', status: 'healthy', latencyMs: Date.now() - start };
  } catch (err: any) {
    return { name: 'redis', status: 'degraded', latencyMs: Date.now() - start, error: err.message };
  }
}

const HEALTH_CACHE_TTL_MS = 10_000;
let cachedHealthResponse: { at: number; body: Record<string, unknown>; status: number } | null = null;

export async function GET() {
  if (cachedHealthResponse && Date.now() - cachedHealthResponse.at < HEALTH_CACHE_TTL_MS) {
    return NextResponse.json(cachedHealthResponse.body, { status: cachedHealthResponse.status });
  }

  const [database, supabase, redisCheck] = await Promise.all([
    checkDatabase(),
    checkSupabase(),
    checkRedis(),
  ]);

  const checks = [database, supabase, redisCheck];
  const dbHealthy = database.status === 'healthy';
  const allHealthy = checks.every((c) => c.status === 'healthy');
  const mem = process.memoryUsage();

  const response = {
    status: dbHealthy ? 'UP' : 'DEGRADED',
    health: allHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    memory: {
      rss: Math.round(mem.rss / 1024 / 1024),
      heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
    },
    database,
    supabase: {
      ...supabase,
      configured: isSupabaseConfigured(),
    },
    redis: {
      ...redisCheck,
      mode: getRedisMode(),
    },
    circuitBreakers: getAllCircuitBreakerSnapshots(),
    checks,
    nodeEnv: process.env.NODE_ENV,
    version: process.env.npm_package_version ?? '1.0.0',
  };

  const status = dbHealthy ? 200 : 503;
  cachedHealthResponse = { at: Date.now(), body: response, status };
  return NextResponse.json(response, { status });
}