import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const CHECK_TIMEOUT_MS = 3000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

export async function GET() {
  const start = Date.now();
  try {
    const result = await withTimeout(prisma.$queryRaw`SELECT 1`, CHECK_TIMEOUT_MS);
    if (result === null) {
      return NextResponse.json(
        { status: 'not ready', timestamp: new Date().toISOString(), error: 'Database timeout' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { status: 'ready', timestamp: new Date().toISOString(), latencyMs: Date.now() - start },
      { status: 200 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { status: 'not ready', timestamp: new Date().toISOString(), error: err.message },
      { status: 503 }
    );
  }
}