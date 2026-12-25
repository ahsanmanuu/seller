import { NextRequest, NextResponse } from 'next/server';
import { extractProductFromUrl } from '@/lib/scraper/product-extractor';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { url, autoMirrorImages = true, htmlOverride } = body;
    const storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');

    if (!url || typeof url !== 'string' || !url.trim()) {
      return NextResponse.json(
        { success: false, error: 'A valid e-commerce product URL is required.' },
        { status: 400 }
      );
    }

    const trimmedUrl = url.trim();
    const product = await extractProductFromUrl(trimmedUrl, {
      storeId,
      autoMirrorImages: Boolean(autoMirrorImages),
      htmlOverride,
    });

    return NextResponse.json({
      success: true,
      message: `Product specifications & photos extracted successfully from ${product.sourceDomain}`,
      sourceDomain: product.sourceDomain,
      product,
    });
  } catch (err: any) {
    console.error('[import-url route error]:', err);
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Failed to extract product specifications from URL',
      },
      { status: 500 }
    );
  }
}

