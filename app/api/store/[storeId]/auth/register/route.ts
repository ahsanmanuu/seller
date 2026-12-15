import { NextRequest, NextResponse } from 'next/server';
import { registerBuyer } from '@/lib/auth/buyer-auth';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ storeId: string }> }
) {
  try {
    const { storeId } = await context.params;
    const body = await request.json();
    const { email, password, name, phone } = body;

    const result = await registerBuyer({
      email,
      password,
      name,
      phone,
      storeId,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        user: result.user,
        token: result.token,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

