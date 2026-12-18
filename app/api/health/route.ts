import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { redis } from '@/lib/redis';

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

export async function GET() {
  const [database, supabase, redisCheck] = await Promise.all([
    checkDatabase(),
    checkSupabase(),
    checkRedis(),
  ]);

  const checks = [database, supabase, redisCheck];
  const allHealthy = checks.every((c) => c.status === 'healthy');

  const response = {
    status: allHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    checks,
  };

  return NextResponse.json(response, { status: allHealthy ? 200 : 503 });
}