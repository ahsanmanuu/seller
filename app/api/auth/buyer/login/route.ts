import { NextRequest, NextResponse } from 'next/server';
import { loginBuyer } from '@/lib/auth/buyer-auth';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import { successCompat, error, withApiHandler } from '@/lib/api/response';
import { authRateLimit } from '@/lib/api/rate-limit-middleware';
import { buildSecureCookieOptions } from '@/lib/security/cookies';

const handler = async (request: NextRequest, _requestId: string) => {
  // Ensure local data is hydrated from Supabase after Render sleep/restart
  await ensureHydratedFromSupabase(false);

  const body = await request.json();
  const { email, password, storeId } = body;

  const result = await loginBuyer({
    email,
    password,
    storeId: storeId || undefined,
  });

  if (!result.success) {
    if (result.blocked) {
      return error('FORBIDDEN', result.error || 'Account blocked', 403, {
        blocked: true,
        contactPhone: result.contactPhone,
        contactEmail: result.contactEmail,
      });
    }
    return error('UNAUTHORIZED', result.error || 'Invalid credentials', 401);
  }

  const response = successCompat({
    user: result.user,
    buyer: result.user,
    token: result.token,
  }, { requestId: _requestId });
  if (result.token) {
    response.cookies.set(
      'sovereign_buyer_session',
      result.token,
      buildSecureCookieOptions(request, 60 * 60 * 24 * 30)
    );
  }
  return response;
};

export const POST = authRateLimit(withApiHandler(handler));

