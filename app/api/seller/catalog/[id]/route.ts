import { NextRequest, NextResponse } from 'next/server';
import { getCatalogProducts, updateCatalogProduct, deleteCatalogProduct } from '@/lib/data/catalog-service';
import { isTenantMatch } from '@/lib/security/tenant';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

function resolveCatalogStoreId(request: NextRequest, body?: any): string {
  return resolveSellerTargetStoreId(request, body, 'store_artisan_01');
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    const storeId = resolveCatalogStoreId(request);
    const { products } = getCatalogProducts({ storeId, limit: 500 });
    const product = products.find((p) => (p.id === id || p.sku === id) && isTenantMatch(p.storeId, storeId));

    if (!product) {
      return NextResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      product,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    const body = await request.json();
    const storeId = resolveCatalogStoreId(request, body);

    if (typeof body.defaultImageIndex === 'number' && Array.isArray(body.images) && body.images[body.defaultImageIndex]) {
      body.coverImageUrl = body.images[body.defaultImageIndex];
    }

    const updated = await updateCatalogProduct(id, body, storeId);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Product not found to update' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Product "${updated.title}" updated successfully`,
      product: updated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    const storeId = resolveCatalogStoreId(request);

    const deleted = await deleteCatalogProduct(id, storeId);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Product not found to delete' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Product permanently removed from catalog',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}

