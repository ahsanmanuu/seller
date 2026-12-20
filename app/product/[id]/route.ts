import { NextRequest, NextResponse } from 'next/server';
import { readDbJsonProducts } from '@/lib/data/catalog-service';
import { productsService } from '@/lib/data/products';
import { supabaseAdmin, isSupabaseConfigured } from '@/lib/storage/supabase-storage';
import { extractStoreIdFromRequest, normalizeTenantStoreId, isTenantMatch } from '@/lib/security/tenant';
import { renderStitchHtml } from '@/lib/stitch-renderer';

/**
 * GET /api/product/[id]?storeId=...
 *
 * Fetches a single product by ID or slug across all data layers:
 * 1. data/db.json catalog (primary source for URL-imports & seller catalog)
 * 2. Supabase products table
 * 3. Prisma SQLite product table
 * 4. Fallback products (only for legacy artisan seed store)
 *
 * Returns JSON product data with full specifications, images, price, checkout fields.
 * Also supports HTML rendering for the Stitch product_detail_page.html when Accept header is text/html.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const idOrSlug = searchParams.get('id') || searchParams.get('productId') || '';
    const rawStoreId = searchParams.get('storeId') || '';
    const acceptHtml = request.headers.get('accept')?.includes('text/html');

    // Also support Next.js dynamic route param via pathname
    let pathId = '';
    const pathnameMatch = request.nextUrl.pathname.match(/\/product\/([^/?]+)/);
    if (pathnameMatch?.[1]) {
      pathId = pathnameMatch[1];
    }
    const resolvedId = idOrSlug || pathId;

    if (!resolvedId) {
      return NextResponse.json(
        { success: false, error: 'Product ID or slug is required.' },
        { status: 400 }
      );
    }

    const storeId = rawStoreId ? normalizeTenantStoreId(rawStoreId) : undefined;

    // 1. Try data/db.json catalog (primary source)
    let product: any = null;
    try {
      const catalogProducts = readDbJsonProducts();
      const matchCatalog = catalogProducts.find(
        (p) =>
          (p.id.toLowerCase() === resolvedId.toLowerCase() ||
            (p.slug && p.slug.toLowerCase() === resolvedId.toLowerCase()) ||
            (p.handle && p.handle.toLowerCase() === resolvedId.toLowerCase())) &&
          (!storeId || isTenantMatch(p.storeId, storeId))
      );
      if (matchCatalog) {
        product = matchCatalog;
      }
    } catch {}

    // 2. Try Supabase
    if (!product && isSupabaseConfigured() && supabaseAdmin) {
      try {
        let supaQuery = supabaseAdmin
          .from('products')
          .select('*')
          .or(`id.eq.${resolvedId},slug.eq.${resolvedId}`);
        if (storeId) {
          supaQuery = supaQuery.in('store_id', [storeId]);
        }
        const { data: supaProd } = await supaQuery.maybeSingle();
        if (supaProd) {
          product = {
            id: supaProd.id,
            storeId: supaProd.store_id,
            title: supaProd.title,
            slug: supaProd.slug,
            handle: supaProd.slug,
            description: supaProd.description || '',
            price: supaProd.base_price ? supaProd.base_price * 100 : 0,
            basePrice: supaProd.base_price || 0,
            comparePrice: supaProd.base_mrp ? supaProd.base_mrp * 100 : null,
            baseMrp: supaProd.base_mrp || null,
            currency: 'INR',
            images: Array.isArray(supaProd.images) ? supaProd.images : [],
            coverImageUrl: supaProd.cover_image_url || null,
            category: supaProd.category || 'General',
            tags: Array.isArray(supaProd.tags) ? supaProd.tags : [],
            featured: false,
            active: supaProd.status !== 'BLOCKED',
            stockQuantity: supaProd.stock_quantity ?? 0,
            stockStatus: supaProd.stock_quantity <= 0 ? 'out_of_stock' : 'in_stock',
            specifications: supaProd.specifications || {},
            sourceUrl: supaProd.source_url,
            sourceDomain: supaProd.source_domain,
            importedFrom: supaProd.imported_from || undefined,
            material: supaProd.material,
            dimensions: supaProd.dimensions,
            weight: supaProd.weight,
            origin: supaProd.origin,
            craftTechnique: supaProd.craft_technique,
            giTagStatus: supaProd.gi_tag_status,
            artisanGuild: supaProd.artisan_guild,
            certifiedPurity: supaProd.certified_purity,
            warranty: supaProd.warranty,
            warrantyDetails: supaProd.warranty_details,
            returnPolicy: supaProd.return_policy,
            dispatchTime: supaProd.dispatch_time,
            deliveryTime: supaProd.delivery_time,
            supportPhone: supaProd.support_phone,
            supportEmail: supaProd.support_email,
            supportWhatsapp: supaProd.support_whatsapp,
            supportHours: supaProd.support_hours,
            isCodAvailable: supaProd.is_cod_available,
            storeAssuredTag: supaProd.store_assured_tag,
            hsnCode: supaProd.hsn_code,
            gstRate: supaProd.gst_rate,
            videoUrl: supaProd.video_url,
            videoAspectRatio: supaProd.video_aspect_ratio,
            imageDetails: supaProd.image_details || [],
            variants: supaProd.variants || [],
            weightGrams: supaProd.weight_grams,
            dimensionsCm: supaProd.dimensions_cm,
            createdAt: supaProd.created_at,
            updatedAt: supaProd.updated_at,
          };
        }
      } catch {}
    }

    // 3. Try Prisma SQLite
    if (!product) {
      try {
        const where: any = {
          OR: [{ id: resolvedId }, { slug: resolvedId }],
        };
        if (storeId) {
          where.storeId = { in: [storeId] };
        }
        const prismaProduct = await (globalThis as any).prisma?.product?.findFirst
          ? await (globalThis as any).prisma.product.findFirst({ where, include: { inventory: true } })
          : null;
        if (prismaProduct) {
          const images: string[] = typeof prismaProduct.images === 'string'
            ? (() => { try { return JSON.parse(prismaProduct.images); } catch { return [prismaProduct.images]; } })()
            : Array.isArray(prismaProduct.images) ? prismaProduct.images : [];
          const tags: string[] = typeof prismaProduct.tags === 'string'
            ? (() => { try { return JSON.parse(prismaProduct.tags); } catch { return [prismaProduct.tags]; } })()
            : Array.isArray(prismaProduct.tags) ? prismaProduct.tags : [];
          const price = prismaProduct.price || 0;
          const comparePrice = prismaProduct.comparePrice || null;
          product = {
            id: prismaProduct.id,
            storeId: prismaProduct.storeId,
            name: prismaProduct.name,
            title: prismaProduct.name,
            slug: prismaProduct.slug,
            description: prismaProduct.description,
            price,
            basePrice: price > 999 && price % 100 === 0 ? Math.round(price / 100) : price,
            comparePrice,
            baseMrp: comparePrice && comparePrice > 999 && comparePrice % 100 === 0 ? Math.round(comparePrice / 100) : comparePrice,
            currency: prismaProduct.currency || 'INR',
            images,
            tags,
            category: prismaProduct.category,
            featured: prismaProduct.featured,
            active: prismaProduct.active,
            stockQuantity: prismaProduct.inventory?.stockQuantity ?? 10,
            stockStatus: prismaProduct.inventory?.stockStatus || 'in_stock',
            sku: prismaProduct.inventory?.sku,
            createdAt: prismaProduct.createdAt,
            updatedAt: prismaProduct.updatedAt,
          };
        }
      } catch {}
    }

    if (!product) {
      if (acceptHtml) {
        return renderStitchHtml('product_detail_page.html', true);
      }
      return NextResponse.json(
        { success: false, error: 'Product not found.' },
        { status: 404 }
      );
    }

    // Normalize images
    const images: string[] = Array.isArray(product.images) ? product.images : [];
    const coverImageUrl = product.coverImageUrl || (images[0] || '');

    const result = {
      success: true,
      data: {
        ...product,
        images,
        coverImageUrl,
        id: product.id,
        title: product.title || product.name || 'Artisan Craft',
        slug: product.slug || product.handle || product.id,
        priceInPaise: typeof product.price === 'number' ? product.price : Math.round((product.basePrice || 0) * 100),
        priceInRupees: product.basePrice || (typeof product.price === 'number' && product.price >= 100000 && product.price % 100 === 0 ? product.price / 100 : product.price || 0),
        comparePriceInRupees: product.comparePrice
          ? (typeof product.comparePrice === 'number' && product.comparePrice >= 100000 && product.comparePrice % 100 === 0 ? product.comparePrice / 100 : product.comparePrice)
          : null,
        storeId: product.storeId || (storeId || 'artisancrafts'),
        stockStatus: product.stockStatus || 'in_stock',
        stockQuantity: product.stockQuantity ?? 0,
        category: product.category || 'General',
        currency: product.currency || 'INR',
        description: product.description || '',
        specifications: product.specifications || {},
        compactSpecifications: product.compactSpecifications || {},
        manufacturingInfo: product.manufacturingInfo || {},
        warrantyInfo: product.warrantyInfo || {},
        supportInfo: product.supportInfo || {},
        imageDetails: product.imageDetails || [],
        variants: product.variants || [],
        isCodAvailable: product.isCodAvailable !== false,
        isGiTagged: Boolean(product.isGiTagged),
        storeAssuredTag: product.storeAssuredTag || 'Quality Assured',
        material: product.material || '',
        dimensions: product.dimensions || '',
        weight: product.weight || '',
        origin: product.origin || '',
        craftTechnique: product.craftTechnique || '',
        giTagStatus: product.giTagStatus || '',
        artisanGuild: product.artisanGuild || '',
        certifiedPurity: product.certifiedPurity || '',
        warranty: product.warranty || '',
        warrantyDetails: product.warrantyDetails || '',
        returnPolicy: product.returnPolicy || '7-Day Hassle-Free Returns & Replacements',
        dispatchTime: product.dispatchTime || 'Dispatches within 24–48 Business Hours',
        deliveryTime: product.deliveryTime || 'Free Express Delivery in 3–5 Business Days',
        supportPhone: product.supportPhone || '',
        supportEmail: product.supportEmail || '',
        supportWhatsapp: product.supportWhatsapp || '',
        supportHours: product.supportHours || '',
        hsnCode: product.hsnCode || '',
        gstRate: product.gstRate || 0,
        materialIcon: product.materialIcon || '✨',
        rating: product.rating || 4.8,
        reviewCount: product.reviewCount || 0,
        sku: product.sku || '',
        brand: product.brand || '',
        manufacturer: product.manufacturer || '',
        packer: product.packer || '',
        importer: product.importer || '',
        careInstructions: product.careInstructions || '',
        importedFrom: product.importedFrom || '',
        sourceUrl: product.sourceUrl || '',
        sourceDomain: product.sourceDomain || '',
        createdAt: product.createdAt || new Date().toISOString(),
        updatedAt: product.updatedAt || new Date().toISOString(),
      },
    };

    if (acceptHtml) {
      // Render the Stitch product detail page with product data injected as a global
      const html = await renderProductDetailHtml(result.data);
      return new NextResponse(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'X-Frame-Options': 'SAMEORIGIN',
        },
      });
    }

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch product.' },
      { status: 500 }
    );
  }
}

/**
 * Renders the product_detail_page.html Stitch design with product data injected as a global variable
 * so the client-side product-detail component can hydrate without an additional fetch.
 */
async function renderProductDetailHtml(product: any): Promise<string> {
  const fs = await import('fs');
  const path = await import('path');
  const filePath = path.join(process.cwd(), 'stitch-designs', 'product_detail_page.html');
  let html = fs.readFileSync(filePath, 'utf8');

  // Inject product data as a global variable before the closing </head>
  const productJson = JSON.stringify(product);
  const injectScript = `<script id="sovereign-product-data" type="application/json">${productJson}</script>
<script>
window.__SOVEREIGN_PRODUCT__ = ${productJson};
window.__SOVEREIGN_STORE__ = window.__SOVEREIGN_STORE__ || { name: '${(product.storeName || 'Store').replace(/'/g, "\\'")}', slug: '${(product.storeId || 'store').replace(/'/g, "\\'")}' };
</script>`;

  const headIdx = html.toLowerCase().indexOf('</head>');
  if (headIdx >= 0) {
    html = html.slice(0, headIdx) + injectScript + '\n' + html.slice(headIdx);
  }

  // Also update the page title with product name
  const titleRegex = /<title>(.*?)<\/title>/i;
  if (titleRegex.test(html)) {
    html = html.replace(titleRegex, `<title>${product.title || 'Product Details'} | ${product.storeName || 'Store'}</title>`);
  }

  return html;
}