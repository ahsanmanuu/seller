import { NextRequest, NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 5;
const RATE_LIMIT_KEY_PREFIX = 'admin:ratelimit:';

export async function GET(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
               request.headers.get('x-real-ip') ||
               'unknown';
    const key = `${RATE_LIMIT_KEY_PREFIX}${ip}`;

    const current = await redis.get(key);
    const attempts = current ? parseInt(current, 10) : 0;
    const remaining = Math.max(0, MAX_ATTEMPTS - attempts);

    let resetAt = Date.now() + RATE_LIMIT_WINDOW_MS;
    if (current) {
      const ttl = await redis.ttl(key);
      if (ttl > 0) resetAt = Date.now() + ttl * 1000;
    }

    return NextResponse.json({
      success: true,
      rateLimited: attempts >= MAX_ATTEMPTS,
      attempts,
      remaining,
      resetAt,
      maxAttempts: MAX_ATTEMPTS,
      windowMs: RATE_LIMIT_WINDOW_MS,
    });
  } catch (err) {
    return NextResponse.json({
      success: true,
      rateLimited: false,
      attempts: 0,
      remaining: MAX_ATTEMPTS,
      resetAt: Date.now() + RATE_LIMIT_WINDOW_MS,
      maxAttempts: MAX_ATTEMPTS,
      windowMs: RATE_LIMIT_WINDOW_MS,
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    if (action === 'increment') {
      const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
                 request.headers.get('x-real-ip') ||
                 'unknown';
      const key = `${RATE_LIMIT_KEY_PREFIX}${ip}`;

      const current = await redis.get(key);
      const attempts = current ? parseInt(current, 10) : 0;
      const newAttempts = attempts + 1;

      if (newAttempts === 1) {
        await redis.set(key, String(newAttempts), 'PX', RATE_LIMIT_WINDOW_MS);
      } else {
        await redis.incr(key);
      }

      const ttl = await redis.ttl(key);
      const resetAt = Date.now() + (ttl > 0 ? ttl * 1000 : RATE_LIMIT_WINDOW_MS);

      return NextResponse.json({
        success: true,
        attempts: newAttempts,
        remaining: Math.max(0, MAX_ATTEMPTS - newAttempts),
        rateLimited: newAttempts >= MAX_ATTEMPTS,
        resetAt,
      });
    }

    if (action === 'reset') {
      const gate = requireAdminApiGate(request);
      if (gate) return gate;
      const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
                 request.headers.get('x-real-ip') ||
                 'unknown';
      const key = `${RATE_LIMIT_KEY_PREFIX}${ip}`;
      await redis.del(key);
      return NextResponse.json({ success: true, message: 'Rate limit reset' });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Rate limit operation failed' }, { status: 500 });
  }
}