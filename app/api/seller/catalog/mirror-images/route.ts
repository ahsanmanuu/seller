import { NextRequest, NextResponse } from 'next/server';
import { mirrorProductImagesToSupabase } from '@/lib/scraper/product-extractor';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { images = [] } = body;
    const rawStoreId = extractStoreIdFromRequest(request, body, 'dtech-cart') || 'dtech-cart';
    const storeId = normalizeTenantStoreId(rawStoreId, 'dtech-cart');

    if (!Array.isArray(images) || images.length === 0) {
      return NextResponse.json(
        { success: false, error: 'At least one image URL is required to mirror.' },
        { status: 400 }
      );
    }

    const mirrored = await mirrorProductImagesToSupabase(
      images.map((u: any) => String(u || '').trim()).filter(Boolean),
      String(storeId || 'dtech-cart')
    );

    return NextResponse.json({
      success: true,
      count: mirrored.length,
      images: mirrored.map((m) => m.url),
      imageDetails: mirrored,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to mirror images to Storage CDN' },
      { status: 500 }
    );
  }
}
