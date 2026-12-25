import { NextRequest, NextResponse } from 'next/server';
import { readDbJsonProducts, setProductCoverPhoto } from '@/lib/data/catalog-service';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

/**
 * POST /api/seller/catalog/[id]/cover-photo
 * Designates a specific photo as the Default Primary Cover Photo for the product.
 * Immediately moves this photo to index 0 of images[] and marks isCover: true in imageDetails[].
 * Synchronizes to db.json, Supabase PostgreSQL, Prisma SQLite, and Published Storefronts.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const body = await request.json();
    const storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');

    let coverImageUrl = body.coverImageUrl;

    // Support selecting by defaultImageIndex
    if (!coverImageUrl && typeof body.defaultImageIndex === 'number') {
      const allProducts = readDbJsonProducts();
      const product = allProducts.find((p) => p.id === id || p.sku === id);
      if (product && Array.isArray(product.images) && product.images[body.defaultImageIndex]) {
        coverImageUrl = product.images[body.defaultImageIndex];
      }
    }

    if (!coverImageUrl || typeof coverImageUrl !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Valid coverImageUrl or defaultImageIndex is required' },
        { status: 400 }
      );
    }

    const updated = await setProductCoverPhoto(id, coverImageUrl.trim(), storeId);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Default first photo set successfully for "${updated.title}"`,
      coverImageUrl: updated.coverImageUrl || updated.images[0],
      product: updated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}

