import { NextRequest, NextResponse } from 'next/server';
import { toggleBlockCatalogProduct } from '@/lib/data/catalog-service';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const { searchParams } = new URL(request.url);
    const storeId = searchParams.get('storeId') || 'store_artisan_01';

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

