import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { resolveAdminSession } from '@/lib/auth/admin-auth';

/**
 * Shared guard for SuperAdmin API routes.
 * Accepts either a valid HttpOnly HMAC session cookie (sellerhub_admin_session)
 * or a configured ADMIN_API_TOKEN (x-admin-token / Bearer).
 */
export function requireAdminApiGate(request: NextRequest): NextResponse | null {
  const session = resolveAdminSession(request);
  if (session) return null;

  const configured = String(process.env.ADMIN_API_TOKEN || '').trim();
  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        {
          success: false,
          error: 'Admin authentication required (sign in at /admin/login or configure ADMIN_API_TOKEN)',
          code: 'ADMIN_UNAUTHORIZED',
        },
        { status: 401 }
      );
    }
    return null;
  }

  const headerToken = String(request.headers.get('x-admin-token') || '').trim();
  const authHeader = String(request.headers.get('authorization') || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const provided = headerToken || bearerToken;
  const a = Buffer.from(configured);
  const b = Buffer.from(provided);
  if (!provided || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json(
      { success: false, error: 'Admin authentication required', code: 'ADMIN_UNAUTHORIZED' },
      { status: 401 }
    );
  }
  return null;
}
