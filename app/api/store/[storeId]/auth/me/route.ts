import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { ordersService } from '@/lib/data/orders';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ storeId: string }> }
) {
  try {
    const { storeId } = await context.params;
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: No token provided' },
        { status: 401 }
      );
    }

    const user = verifyBuyerToken(token);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Invalid session' },
        { status: 401 }
      );
    }

    let orders: any[] = [];
    try {
      const allOrders = await ordersService.list();
      orders = allOrders.filter((o) => o.email?.toLowerCase() === user.email.toLowerCase());
    } catch {}

    return NextResponse.json({
      success: true,
      storeId,
      user,
      orders,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

