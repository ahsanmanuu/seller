import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';

export interface RateLimitConfig {
  limit: number;
  windowMs: number;
  keyPrefix: string;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfter?: number;
}

export interface RateLimitHeaders {
  'X-RateLimit-Limit': string;
  'X-RateLimit-Remaining': string;
  'X-RateLimit-Reset': string;
  'Retry-After'?: string;
  [key: string]: string | undefined;
}

const DEFAULT_CONFIGS: Record<string, RateLimitConfig> = {
  auth: { limit: 10, windowMs: 60 * 1000, keyPrefix: 'ratelimit:auth' },
  checkout: { limit: 30, windowMs: 60 * 1000, keyPrefix: 'ratelimit:checkout' },
  payment: { limit: 30, windowMs: 60 * 1000, keyPrefix: 'ratelimit:payment' },
  general: { limit: 100, windowMs: 60 * 1000, keyPrefix: 'ratelimit:general' },
  webhook: { limit: 1000, windowMs: 60 * 1000, keyPrefix: 'ratelimit:webhook' },
};

export function getRateLimitConfig(type: keyof typeof DEFAULT_CONFIGS): RateLimitConfig {
  return DEFAULT_CONFIGS[type] ?? DEFAULT_CONFIGS.general;
}

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const key = `${config.keyPrefix}:${identifier}`;
  const windowSec = Math.ceil(config.windowMs / 1000);

  try {
    const current = await redis.get(key);
    const attempts = current ? parseInt(current, 10) : 0;
    const remaining = Math.max(0, config.limit - attempts);

    let resetAt = Date.now() + config.windowMs;
    if (current) {
      const ttl = await redis.ttl(key);
      if (ttl > 0) resetAt = Date.now() + ttl * 1000;
    }

    const allowed = attempts < config.limit;

    return {
      allowed,
      limit: config.limit,
      remaining,
      resetAt,
      retryAfter: allowed ? undefined : Math.ceil((resetAt - Date.now()) / 1000),
    };
  } catch (error) {
    console.warn('[RateLimit] Redis error, failing open:', error);
    return {
      allowed: true,
      limit: config.limit,
      remaining: config.limit,
      resetAt: Date.now() + config.windowMs,
    };
  }
}

export async function incrementRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const key = `${config.keyPrefix}:${identifier}`;
  const windowSec = Math.ceil(config.windowMs / 1000);

  try {
    const current = await redis.get(key);
    const attempts = current ? parseInt(current, 10) : 0;
    const newAttempts = attempts + 1;

    if (newAttempts === 1) {
      await redis.set(key, String(newAttempts), 'PX', config.windowMs);
    } else {
      await redis.incr(key);
    }

    const ttl = await redis.ttl(key);
    const resetAt = Date.now() + (ttl > 0 ? ttl * 1000 : config.windowMs);
    const remaining = Math.max(0, config.limit - newAttempts);
    const rateLimited = newAttempts > config.limit;

    return {
      allowed: !rateLimited,
      limit: config.limit,
      remaining,
      resetAt,
      retryAfter: rateLimited ? Math.ceil((resetAt - Date.now()) / 1000) : undefined,
    };
  } catch (error) {
    console.warn('[RateLimit] Redis error, failing open:', error);
    return {
      allowed: true,
      limit: config.limit,
      remaining: config.limit,
      resetAt: Date.now() + config.windowMs,
    };
  }
}

export function createRateLimitHeaders(result: RateLimitResult): RateLimitHeaders {
  const headers: RateLimitHeaders = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };
  if (result.retryAfter) {
    headers['Retry-After'] = String(result.retryAfter);
  }
  return headers;
}

export function createRateLimitErrorResponse(result: RateLimitResult): NextResponse {
  const headers = createRateLimitHeaders(result);
  const response = NextResponse.json(
    {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests',
      },
      meta: {
        retryAfter: result.retryAfter,
      },
    },
    {
      status: 429,
    }
  );

  Object.entries(headers).forEach(([key, value]) => {
    if (value !== undefined) {
      response.headers.set(key, value);
    }
  });

  return response;
}

export function getClientIdentifier(request: Request, useUserId: boolean = false): string {
  if (useUserId) {
    const authHeader = request.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      return `user:${authHeader.slice(7).slice(0, 32)}`;
    }
    const cookie = request.headers.get('cookie');
    if (cookie) {
      const sessionMatch = cookie.match(/sovereign_buyer_session=([^;]+)/);
      if (sessionMatch) {
        return `user:${sessionMatch[1].slice(0, 32)}`;
      }
    }
  }

  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown';
  return `ip:${ip}`;
}