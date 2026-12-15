import { NextRequest, NextResponse } from 'next/server';
import { productsService } from '@/lib/data/products';
import { inventoryService } from '@/lib/data/inventory';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeId = extractStoreIdFromRequest(request);
    const category = searchParams.get('category') || undefined;
    const featured = searchParams.get('featured') === 'true' ? true : searchParams.get('featured') === 'false' ? false : undefined;
    const active = searchParams.get('active') !== null ? searchParams.get('active') === 'true' : undefined;
    const importedOnly = searchParams.get('importedOnly') === 'true';
    const inStockOnly = searchParams.get('inStockOnly') === 'true';
    const source = searchParams.get('source') || undefined;
    const search = searchParams.get('search') || undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit') || '0', 10) : undefined;

    const products = await productsService.list({
      storeId,
      category,
      featured,
      active,
      importedOnly,
      inStockOnly,
      source,
      search,
      limit,
    });
    return NextResponse.json({ success: true, count: products.length, data: products });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const storeId = extractStoreIdFromRequest(request, body, 'artisancrafts');
    const {
      name,
      slug,
      description = '',
      price,
      comparePrice,
      currency = 'INR',
      images = [],
      category = 'General',
      tags = [],
      featured = false,
      active = true,
      sku,
      stockQuantity = 10,
      lowStockThreshold = 5,
      stockStatus,
      brand,
      manufacturer,
      packer,
      importer,
      material,
      dimensions,
      weight,
      origin,
      warranty,
      warrantyDetails,
      warrantyClaimUrl,
      returnPolicy,
      dispatchTime,
      deliveryTime,
      careInstructions,
      supportPhone,
      supportEmail,
      supportWhatsapp,
      supportHours,
      hsnCode,
      gstRate,
      manualUrl,
      complianceInfo,
      videoUrl,
      isCodAvailable,
      specifications,
    } = body;

    if (!name || typeof price !== 'number') {
      return NextResponse.json(
        { success: false, error: 'Product name and numerical price are required.' },
        { status: 400 }
      );
    }

    const generatedSlug =
      slug ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    // Create corresponding SKU before mirror sync
    const generatedSku =
      sku ||
      `SKU-${name.substring(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const product = await productsService.create({
      storeId,
      name,
      slug: generatedSlug,
      description,
      price,
      comparePrice: comparePrice || null,
      currency,
      images: typeof images === 'string' ? images : JSON.stringify(images),
      category,
      tags: typeof tags === 'string' ? tags : JSON.stringify(tags),
      featured,
      active,
      sku: generatedSku,
      stockQuantity,
      brand,
      manufacturer,
      packer,
      importer,
      material,
      dimensions,
      weight,
      origin,
      warranty,
      warrantyDetails,
      warrantyClaimUrl,
      returnPolicy,
      dispatchTime,
      deliveryTime,
      careInstructions,
      supportPhone,
      supportEmail,
      supportWhatsapp,
      supportHours,
      hsnCode,
      gstRate,
      manualUrl,
      complianceInfo,
      videoUrl,
      isCodAvailable,
      specifications,
    } as any);

    const inventory = await inventoryService.create({
      productId: product.id,
      sku: generatedSku,
      stockQuantity,
      lowStockThreshold,
      stockStatus: stockStatus || (stockQuantity <= 0 ? 'out_of_stock' : stockQuantity <= lowStockThreshold ? 'low_stock' : 'in_stock'),
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          ...product,
          inventory,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const storeId = extractStoreIdFromRequest(request, body);
    const { id, stockQuantity, stockStatus, lowStockThreshold, sku, ...productUpdates } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Product ID is required for update.' }, { status: 400 });
    }

    const updatedProduct = await productsService.update(id, { ...productUpdates, storeId });
    if (!updatedProduct) {
      return NextResponse.json({ success: false, error: 'Product not found for this store.' }, { status: 404 });
    }

    // If stock fields are provided, update inventory
    let updatedInventory = null;
    if (stockQuantity !== undefined || stockStatus !== undefined || lowStockThreshold !== undefined || sku !== undefined) {
      const existingInv = await inventoryService.get(id, storeId);
      if (existingInv) {
        updatedInventory = await inventoryService.update(existingInv.id, {
          stockQuantity,
          stockStatus,
          lowStockThreshold,
          sku,
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        ...updatedProduct,
        inventory: updatedInventory,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');
    let body: any = undefined;

    if (!id) {
      try {
        body = await request.json();
        id = body.id;
      } catch {}
    }

    if (!id) {
      return NextResponse.json({ success: false, error: 'Product ID is required for deletion.' }, { status: 400 });
    }

    const storeId = extractStoreIdFromRequest(request, body);
    const deleted = await productsService.delete(id, storeId);
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Product not found for this store.' }, { status: 404 });
    }
    return NextResponse.json({ success: deleted });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

