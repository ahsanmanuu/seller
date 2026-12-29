import { NextRequest, NextResponse } from 'next/server';
import { loginBuyer } from '@/lib/auth/buyer-auth';
import { buildSecureCookieOptions } from '@/lib/security/cookies';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, storeId } = body;

    const result = await loginBuyer({
      email,
      password,
      storeId: storeId || undefined,
    });

    if (!result.success) {
      if (result.blocked) {
        return NextResponse.json(
          {
            success: false,
            error: result.error,
            code: 'USER_BLOCKED',
            blocked: true,
            contactPhone: result.contactPhone,
            contactEmail: result.contactEmail,
            message: result.error,
          },
          { status: 403 }
        );
      }
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 401 }
      );
    }

    const res = NextResponse.json(
      {
        success: true,
        user: result.user,
        buyer: result.user,
        token: result.token,
      },
      { status: 200 }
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
