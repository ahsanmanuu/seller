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

export async function GET(request: NextRequest) {
  try {
    // Ensure local data is hydrated from Supabase after Render sleep/restart
    await ensureHydratedFromSupabase(true);

    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: No token provided' },
        { status: 401 }
      );
    }

    const tokenUser = verifyBuyerToken(token);
    if (!tokenUser) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Invalid or expired session' },
        { status: 401 }
      );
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

    return NextResponse.json({
      success: true,
      user,
      orders,
      addresses,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: No token provided' },
        { status: 401 }
      );
    }

    const sessionUser = verifyBuyerToken(token);
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Invalid or expired session' },
        { status: 401 }
      );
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
        return NextResponse.json({ success: false, error: res.error }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        supabaseSynced: Boolean(res.supabaseSynced),
        message: 'Password updated successfully',
      });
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
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully',
      user: res.user,
      token: res.token,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

