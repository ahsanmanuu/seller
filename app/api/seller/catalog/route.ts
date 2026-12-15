import { NextRequest, NextResponse } from 'next/server';
import { getCatalogProducts, saveCatalogProduct } from '@/lib/data/catalog-service';
import { productsService } from '@/lib/data/products';
import { extractStoreIdFromRequest, isTenantMatch } from '@/lib/security/tenant';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeId = resolveSellerTargetStoreId(request, undefined, 'store_artisan_01');
    const tab = searchParams.get('tab') || 'ALL';
    const category = searchParams.get('category') || undefined;
    const status = searchParams.get('status') || undefined;
    const search = searchParams.get('search') || undefined;
    const sort = searchParams.get('sort') || undefined;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const result = getCatalogProducts({
      storeId,
      tab,
      category,
      status,
      search,
      sort,
      page,
      limit,
    });

    // Merge any store products saved in Prisma/Supabase that are not yet in db.json
    if (storeId !== 'ALL') {
      try {
        const syncedList = await productsService.list({ storeId });
        const existingIds = new Set((result.products || []).map((p: any) => String(p.id || '').toLowerCase()));
        for (const sp of syncedList) {
          if (!sp?.id || existingIds.has(String(sp.id).toLowerCase())) continue;
          if (!isTenantMatch(sp.storeId, storeId)) continue;
          if (category && category !== 'ALL' && !String(sp.category || '').toLowerCase().includes(category.toLowerCase())) continue;
          if (search && !`${sp.name || ''} ${sp.description || ''} ${sp.category || ''}`.toLowerCase().includes(search.toLowerCase())) continue;
          const basePrice = typeof (sp as any).basePrice === 'number'
            ? (sp as any).basePrice
            : (typeof sp.price === 'number' && sp.price > 999 && sp.price % 100 === 0 ? Math.round(sp.price / 100) : (sp.price || 0));
          const baseMrp = typeof (sp as any).baseMrp === 'number'
            ? (sp as any).baseMrp
            : (typeof sp.comparePrice === 'number' && sp.comparePrice > 999 && sp.comparePrice % 100 === 0 ? Math.round(sp.comparePrice / 100) : (sp.comparePrice || Math.round(basePrice * 1.4)));
          const imgs = Array.isArray(sp.images) ? sp.images : (typeof sp.images === 'string' ? (() => { try { return JSON.parse(sp.images); } catch { return [sp.images]; } })() : []);
          result.products.push({
            id: sp.id,
            storeId: sp.storeId || storeId,
            title: (sp as any).title || sp.name || 'Store Product',
            slug: sp.slug || sp.id,
            handle: sp.slug || sp.id,
            description: sp.description || sp.name || '',
            category: sp.category || 'General',
            tags: Array.isArray(sp.tags) ? sp.tags : [],
            hsnCode: (sp as any).hsnCode || '998319',
            gstRate: (sp as any).gstRate || 18,
            images: imgs,
            coverImageUrl: (sp as any).coverImageUrl || imgs[0] || '',
            basePrice,
            baseMrp,
            costPrice: Math.round(basePrice * 0.42),
            marginPercent: 58,
            variants: [],
            sku: sp.sku || `SKU-${sp.id.slice(-6).toUpperCase()}`,
            stockQuantity: sp.stockQuantity ?? 10,
            inventoryCount: sp.stockQuantity ?? 10,
            lowStockThreshold: (sp as any).lowStockThreshold ?? 5,
            status: sp.active === false ? 'BLOCKED' : 'ACTIVE',
            isGiTagged: false,
            isCodAvailable: true,
            rating: 4.8,
            reviewCount: 5,
            orderCount: 0,
            viewCount: 15,
            totalRevenueInr: 0,
            cartAbandonmentCount: 0,
            rtoCount: 0,
            rtoRate: 0,
            complaintCount: 0,
            createdAt: sp.createdAt || new Date().toISOString(),
            updatedAt: sp.updatedAt || new Date().toISOString(),
          } as any);
        }
        result.count = result.products.length;
        if (result.summary) {
          result.summary.totalProducts = Math.max(result.summary.totalProducts || 0, result.products.length);
        }
      } catch {}
    }

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch catalog' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');

    if (!body || !body.title) {
      return NextResponse.json(
        { success: false, error: 'Product title is required' },
        { status: 400 }
      );
    }

    const savedProduct = await saveCatalogProduct(body, storeId);

    return NextResponse.json(
      {
        success: true,
        message: `Product "${savedProduct.title}" saved and published to catalog`,
        product: savedProduct,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to save product' },
      { status: 500 }
    );
  }
}

