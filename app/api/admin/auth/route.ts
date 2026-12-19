import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { redis } from '@/lib/redis';
import {
  ADMIN_SESSION_COOKIE,
  CSRF_COOKIE,
  appendAdminAuthAudit,
  resolveAdminSession,
  rotateAdminPassword,
  signAdminToken,
  verifyAdminCredentials,
  verifyCsrfToken,
  extractCsrfToken,
  verifyTotpToken,
} from '@/lib/auth/admin-auth';

// Safe error message extractor - ensures string output
function safeErrorMessage(err: unknown): string {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object') {
    try {
      if ('message' in err && typeof (err as any).message === 'string') return (err as any).message;
      if ('error' in err && typeof (err as any).error === 'string') return (err as any).error;
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;
const RATE_LIMIT_PREFIX = 'admin:ratelimit:';

export const dynamic = 'force-dynamic';

function getClientIdentifier(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
         request.headers.get('x-real-ip') ||
         'unknown';
}

async function checkRateLimit(identifier: string): Promise<{
  allowed: boolean;
  attempts: number;
  remaining: number;
  resetAt: number;
}> {
  const key = `${RATE_LIMIT_PREFIX}${identifier}`;
  let current: string | null = null;
  try {
    current = await redis.get(key);
  } catch (redisErr) {
    console.warn('[AdminAuth] Redis GET rate limit failed:', safeErrorMessage(redisErr));
  }
  const attempts = current ? parseInt(current, 10) : 0;
  const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - attempts);
  let resetAt = Date.now() + RATE_LIMIT_WINDOW_MS;
  if (current) {
    let ttl = -1;
    try {
      ttl = await redis.ttl(key);
    } catch (redisErr) {
      console.warn('[AdminAuth] Redis TTL rate limit failed:', safeErrorMessage(redisErr));
    }
    if (ttl > 0) resetAt = Date.now() + ttl * 1000;
  }
  return { allowed: attempts < MAX_LOGIN_ATTEMPTS, attempts, remaining, resetAt };
}

async function incrementRateLimit(identifier: string): Promise<{
  attempts: number;
  remaining: number;
  resetAt: number;
  rateLimited: boolean;
}> {
  const key = `${RATE_LIMIT_PREFIX}${identifier}`;
  let current: string | null = null;
  try {
    current = await redis.get(key);
  } catch (redisErr) {
    console.warn('[AdminAuth] Redis GET increment rate limit failed:', safeErrorMessage(redisErr));
  }
  const attempts = current ? parseInt(current, 10) : 0;
  const newAttempts = attempts + 1;
  try {
    if (newAttempts === 1) {
      await redis.set(key, String(newAttempts), 'PX', RATE_LIMIT_WINDOW_MS);
    } else {
      await redis.incr(key);
    }
  } catch (redisErr) {
    console.warn('[AdminAuth] Redis SET/INCR rate limit failed:', safeErrorMessage(redisErr));
  }
  let ttl = -1;
  try {
    ttl = await redis.ttl(key);
  } catch (redisErr) {
    console.warn('[AdminAuth] Redis TTL increment rate limit failed:', safeErrorMessage(redisErr));
  }
  const resetAt = Date.now() + (ttl > 0 ? ttl * 1000 : RATE_LIMIT_WINDOW_MS);
  return {
    attempts: newAttempts,
    remaining: Math.max(0, MAX_LOGIN_ATTEMPTS - newAttempts),
    resetAt,
    rateLimited: newAttempts >= MAX_LOGIN_ATTEMPTS,
  };
}

async function clearRateLimit(identifier: string): Promise<void> {
  const key = `${RATE_LIMIT_PREFIX}${identifier}`;
  try {
    await redis.del(key);
  } catch (redisErr) {
    console.warn('[AdminAuth] Redis DEL rate limit failed:', safeErrorMessage(redisErr));
  }
}

export async function GET(request: NextRequest) {
  const session = resolveAdminSession(request);
  if (!session) {
    return NextResponse.json({
      success: true,
      authenticated: false,
      admin: null,
    });
  }
  return NextResponse.json({
    success: true,
    authenticated: true,
    admin: {
      email: session.email,
      role: session.role,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'login').trim();
    const identifier = getClientIdentifier(request);

    // Check rate limit for all actions except logout
    if (action !== 'logout') {
      const rateLimit = await checkRateLimit(identifier);
      if (!rateLimit.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: 'Too many attempts. Please wait before trying again.',
            rateLimited: true,
            remaining: rateLimit.remaining,
            resetAt: rateLimit.resetAt,
          },
          { status: 429 }
        );
      }
    }

    if (action === 'logout') {
      const session = resolveAdminSession(request);
      if (session) {
        appendAdminAuthAudit({ event: 'LOGOUT', email: session.email });
        await clearRateLimit(identifier);
      }
      const res = NextResponse.json({ success: true, message: 'Signed out of SuperAdmin Console.' });
      res.cookies.delete(ADMIN_SESSION_COOKIE);
      return res;
    }

    if (action === 'change_password') {
      const session = resolveAdminSession(request);
      if (!session) {
        return NextResponse.json({ success: false, error: 'Admin authentication required.' }, { status: 401 });
      }
      const rotated = await rotateAdminPassword(
        session.email,
        String(body.currentPassword || ''),
        String(body.newPassword || '')
      );
      if (!rotated.success) {
        return NextResponse.json({ success: false, error: rotated.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, message: 'SuperAdmin passkey updated.' });
    }

    // Verify CSRF token for login
    const csrfToken = extractCsrfToken(request);
    if (!csrfToken || !verifyCsrfToken(csrfToken)) {
      return NextResponse.json(
        { success: false, error: 'Invalid CSRF token. Please refresh the page and try again.' },
        { status: 403 }
      );
    }

    const email = String(body.email || '').trim().toLowerCase();
    const passkey = String(body.password || body.passkey || body.token || '').trim();

    // Increment rate limit on login attempt
    const rateLimitInfo = await incrementRateLimit(identifier);

    const check = await verifyAdminCredentials(email, passkey);

    if (!check.valid) {
      appendAdminAuthAudit({
        event: 'LOGIN_FAILED',
        email: email || 'unknown',
        details: 'Invalid credentials',
      });

      return NextResponse.json(
        {
          success: false,
          error: 'Invalid SuperAdmin email or master passkey.',
          rateLimited: rateLimitInfo.rateLimited,
          remaining: rateLimitInfo.remaining,
          resetAt: rateLimitInfo.resetAt,
        },
        { status: 401 }
      );
    }

    // Check if 2FA is enabled for this admin
    let totpSecret: string | null = null;
    try {
      totpSecret = await redis.get(`admin:totp:${check.email}`);
    } catch (redisErr) {
      console.warn('[AdminAuth] Redis GET totpSecret failed:', safeErrorMessage(redisErr));
      totpSecret = null;
    }
    if (totpSecret) {
      // 2FA is enabled - require second factor
      const totpToken = String(body.totp || '').trim();
      const backupCode = String(body.backupCode || '').trim().toUpperCase();

      let verified = false;
      if (totpToken) {
        // Verify TOTP
        if (verifyTotpToken(totpSecret, totpToken)) {
          verified = true;
        }
      } else if (backupCode) {
        // Verify backup code
        let codesRaw: string | null = null;
        try {
          codesRaw = await redis.get(`admin:backup:${check.email}`);
        } catch (redisErr) {
          console.warn('[AdminAuth] Redis GET backup codes failed:', safeErrorMessage(redisErr));
          codesRaw = null;
        }
        if (codesRaw) {
          try {
            const codes = JSON.parse(codesRaw);
            const index = codes.indexOf(backupCode);
            if (index !== -1) {
              codes.splice(index, 1);
              try {
                await redis.set(`admin:backup:${check.email}`, JSON.stringify(codes));
              } catch (redisSetErr) {
                console.warn('[AdminAuth] Redis SET backup codes failed:', safeErrorMessage(redisSetErr));
              }
              verified = true;
            }
          } catch (parseErr) {
            console.warn('[AdminAuth] Failed to parse backup codes:', safeErrorMessage(parseErr));
          }
        }
      }

      if (!verified) {
        appendAdminAuthAudit({
          event: '2FA_FAILED',
          email: check.email,
          details: 'Invalid 2FA code',
        });

        return NextResponse.json(
          {
            success: false,
            error: 'Invalid 2FA code or backup code.',
            requires2FA: true,
            rateLimited: rateLimitInfo.rateLimited,
            remaining: rateLimitInfo.remaining,
            resetAt: rateLimitInfo.resetAt,
          },
          { status: 401 }
        );
      }

      appendAdminAuthAudit({
        event: '2FA_VERIFIED',
        email: check.email,
      });
    }

    // Clear rate limit on successful login
    await clearRateLimit(identifier);

    const token = signAdminToken({ email: check.email });
    appendAdminAuthAudit({ event: 'LOGIN_SUCCESS', email: check.email });

    const res = NextResponse.json({
      success: true,
      admin: {
        email: check.email,
        role: 'SUPERADMIN',
      },
      requires2FA: !!totpSecret,
    });
    const isHttps = request.headers.get('x-forwarded-proto') === 'https' || request.url.startsWith('https://');
    res.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: safeErrorMessage(err) },
      { status: 500 }
    );
  }
}