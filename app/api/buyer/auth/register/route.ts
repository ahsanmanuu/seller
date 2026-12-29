import { NextRequest, NextResponse } from 'next/server';
import { registerBuyer } from '@/lib/auth/buyer-auth';
import { buildSecureCookieOptions } from '@/lib/security/cookies';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export async function POST(request: NextRequest) {
  try {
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
      res.cookies.set(
        'sovereign_buyer_session',
        result.token,
        buildSecureCookieOptions(request, 60 * 60 * 24 * 30)
      );
    }
    return res;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
