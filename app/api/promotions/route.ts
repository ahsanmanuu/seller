import { NextRequest, NextResponse } from 'next/server';
import { promotionsService } from '@/lib/data/promotions';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const storeId = searchParams.get('storeId') || 'artisancrafts';
    const promotions = await promotionsService.getPromotionsForStore(storeId);

    return NextResponse.json({
      success: true,
      storeId,
      count: promotions.length,
      promotions,
    });
  } catch (error: any) {
    console.error('[API /api/promotions] GET Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch store promotions' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { code, cartSubtotal = 0, shippingFee = 0, storeId = 'artisancrafts', actorRole = 'buyer' } = body;

    const result = await promotionsService.validatePromoCode(
      code,
      Number(cartSubtotal) || 0,
      Number(shippingFee) || 0,
      storeId,
      actorRole
    );

    if ((result as any).forbiddenForRole) {
      return NextResponse.json({ success: false, ...result }, { status: 403 });
    }

    return NextResponse.json({
      success: result.valid,
      ...result,
    });
  } catch (error: any) {
    console.error('[API /api/promotions] POST Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to validate promo code' },
      { status: 500 }
    );
  }
}

