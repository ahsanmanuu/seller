import { NextRequest } from 'next/server';
import { generateBuyerToken, getBuyerUserByEmail, verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { error, successCompat, withApiHandler } from '@/lib/api/response';
import { buildSecureCookieOptions } from '@/lib/security/cookies';

async function handlePost(request: NextRequest, requestId: string) {
  const authHeader = request.headers.get('Authorization') || '';
  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
  const rawToken = bearerToken || cookieToken;

  if (!rawToken) {
    return error('UNAUTHORIZED', 'No token provided', 401);
  }

  const verified = verifyBuyerToken(rawToken);
  if (!verified) {
    return error('UNAUTHORIZED', 'TOKEN_EXPIRED', 401);
  }

  const freshUser = (await getBuyerUserByEmail(verified.email, verified.storeId)) || verified;
  const nextToken = generateBuyerToken(freshUser);

  const response = successCompat(
    {
      user: freshUser,
      buyer: freshUser,
      token: nextToken,
    },
    { requestId }
  );

  response.cookies.set(
    'sovereign_buyer_session',
    nextToken,
    buildSecureCookieOptions(request, 60 * 60 * 24 * 30)
  );

  return response;
}

export const POST = withApiHandler(handlePost);
