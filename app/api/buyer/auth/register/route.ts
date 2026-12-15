import { NextRequest, NextResponse } from 'next/server';
import { registerBuyer } from '@/lib/auth/buyer-auth';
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

    return NextResponse.json(
      {
        success: true,
        user: result.user,
        buyer: result.user,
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
