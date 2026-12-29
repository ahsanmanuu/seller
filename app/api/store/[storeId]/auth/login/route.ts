import { NextRequest, NextResponse } from 'next/server';
import { loginBuyer } from '@/lib/auth/buyer-auth';
import { buildSecureCookieOptions } from '@/lib/security/cookies';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ storeId: string }> }
) {
  try {
    const { storeId } = await context.params;
    const body = await request.json();
    const { email, password } = body;

    const result = await loginBuyer({
      email,
      password,
      storeId,
    });

    if (!result.success) {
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

