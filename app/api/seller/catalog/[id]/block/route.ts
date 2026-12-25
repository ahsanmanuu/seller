import { NextRequest, NextResponse } from 'next/server';
import { toggleBlockCatalogProduct } from '@/lib/data/catalog-service';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const storeId = resolveSellerTargetStoreId(request, undefined, 'store_artisan_01');

    const updated = await toggleBlockCatalogProduct(id, storeId);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Product status changed to ${updated.status}`,
      product: updated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}

