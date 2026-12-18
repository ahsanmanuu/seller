import { NextRequest, NextResponse } from 'next/server';
import { registerBuyer } from '@/lib/auth/buyer-auth';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import { successCompat, error, withApiHandler } from '@/lib/api/response';
import { authRateLimit } from '@/lib/api/rate-limit-middleware';
import { randomUUID } from 'crypto';

const handler = async (request: NextRequest, requestId: string) => {
  // Ensure local data is hydrated from Supabase after Render sleep/restart
  await ensureHydratedFromSupabase(false);

  const body = await request.json();
  const { email, password, name, phone, storeId } = body;

  const result = await registerBuyer({
    email,
    password,
    name,
    phone,
    storeId: storeId ? normalizeTenantStoreId(storeId, 'artisancrafts') : 'artisancrafts',
  });

  if (!result.success) {
    return error('VALIDATION_ERROR', result.error || 'Registration failed', 400);
  }

  const response = successCompat(
    {
      user: result.user,
      buyer: result.user,
      token: result.token,
    },
    { requestId },
    201
  );
  if (result.token) {
    const cookieOptions = {
      httpOnly: true,
      sameSite: 'lax' as const,
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    };
    response.cookies.set('sovereign_buyer_session', result.token, cookieOptions);
  }
  return response;
};

export const POST = authRateLimit(withApiHandler(handler));

