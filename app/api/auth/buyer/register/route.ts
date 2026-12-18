import { NextRequest, NextResponse } from 'next/server';
import { registerBuyer } from '@/lib/auth/buyer-auth';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';

export async function POST(request: NextRequest) {
  try {
    // Ensure local data is hydrated from Supabase after Render sleep/restart
    await ensureHydratedFromSupabase(true);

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
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    const res = NextResponse.json(
      {
        success: true,
        user: result.user,
        buyer: result.user,
        token: result.token,
      },
      { status: 201 }
    );
    if (result.token) {
      res.cookies.set('sovereign_buyer_session', result.token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

