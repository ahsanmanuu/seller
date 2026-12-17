import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isSupabaseConfigured } from '@/lib/storage/supabase-storage';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';

export const dynamic = 'force-dynamic';

export async function GET() {
  const start = Date.now();
  void ensureHydratedFromSupabase().catch(() => false);
  
  // Check database connectivity
  let dbStatus = 'unknown';
  let dbLatency = 0;
  try {
    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatency = Date.now() - dbStart;
    dbStatus = 'healthy';
  } catch {
    dbStatus = 'unhealthy';
  }

  const mem = process.memoryUsage();
  const uptime = process.uptime();
  
  const health = {
    status: dbStatus === 'healthy' ? 'UP' : 'DEGRADED',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(uptime),
    memory: {
      rss: Math.round(mem.rss / 1024 / 1024),
      heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
    },
    database: {
      status: dbStatus,
      latencyMs: dbLatency,
    },
    supabase: {
      configured: isSupabaseConfigured(),
    },
    nodeEnv: process.env.NODE_ENV,
    version: process.env.npm_package_version ?? '1.0.0',
  };

  const statusCode = health.status === 'UP' ? 200 : 503;
  return NextResponse.json(health, { status: statusCode });
}