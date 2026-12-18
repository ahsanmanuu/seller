import { NextRequest, NextResponse } from 'next/server';
import {
  verifyBuyerToken,
  updateBuyerProfile,
  changeBuyerPassword,
  getBuyerUserByEmail,
} from '@/lib/auth/buyer-auth';
import { ordersService } from '@/lib/data/orders';
import { listBuyerAddresses } from '@/lib/data/addresses';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import { successCompat, error, withApiHandler, ApiResponse } from '@/lib/api/response';

async function handleGet(request: NextRequest, _requestId: string) {
  // Ensure local data is hydrated from Supabase after Render sleep/restart
  await ensureHydratedFromSupabase(false);

  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');

  if (!token) {
    return error('UNAUTHORIZED', 'No token provided', 401);
  }

  const tokenUser = verifyBuyerToken(token);
  if (!tokenUser) {
    return error('UNAUTHORIZED', 'Invalid or expired session', 401);
  }

  const hydrated = await getBuyerUserByEmail(tokenUser.email, tokenUser.storeId);
  const user = hydrated || tokenUser;

  // Load recent orders & saved addresses for this customer
  let orders: any[] = [];
  let addresses: any[] = [];
  try {
    const allOrders = await ordersService.list();
    orders = allOrders.filter((o) => o.email?.toLowerCase() === user.email.toLowerCase());
  } catch {}
  try {
    addresses = await listBuyerAddresses(user.email);
  } catch {}

  return successCompat({ user, orders, addresses }, { requestId: _requestId });
}

async function handlePatch(request: NextRequest, _requestId: string): Promise<NextResponse<ApiResponse<{ supabaseSynced?: boolean; message: string; user?: any; token?: string }>>> {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');

  if (!token) {
    return error('UNAUTHORIZED', 'No token provided', 401);
  }

  const sessionUser = verifyBuyerToken(token);
  if (!sessionUser) {
    return error('UNAUTHORIZED', 'Invalid or expired session', 401);
  }

  const body = await request.json();
  const { action, name, phone, avatar, storeId, currentPassword, newPassword } = body;

  if (action === 'change_password') {
    const res = await changeBuyerPassword({
      email: sessionUser.email,
      currentPassword,
      newPassword,
    });
    if (!res.success) {
      return error('VALIDATION_ERROR', res.error || 'Password change failed', 400);
    }
    return successCompat({
      supabaseSynced: Boolean(res.supabaseSynced),
      message: 'Password updated successfully',
    }, { requestId: _requestId });
  }

  // Default action: update profile details
  const res = await updateBuyerProfile({
    email: sessionUser.email,
    name,
    phone,
    avatar,
    storeId: storeId || sessionUser.storeId,
  });

  if (!res.success) {
    return error('VALIDATION_ERROR', res.error || 'Profile update failed', 400);
  }

  return successCompat({
    message: 'Profile updated successfully',
    user: res.user,
    token: res.token,
  }, { requestId: _requestId });
}

export const GET = withApiHandler(handleGet);
export const PATCH = withApiHandler(handlePatch);

