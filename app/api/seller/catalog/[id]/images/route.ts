import { NextRequest, NextResponse } from 'next/server';
import {
  readDbJsonProducts,
  addProductImage,
  deleteProductImage,
  replaceProductImage,
  reorderProductImages,
  setProductCoverPhoto,
} from '@/lib/data/catalog-service';
import { uploadStoreMedia } from '@/lib/storage/supabase-storage';
import { resolveSellerTargetStoreId, resolveSellerTargetStoreIdFromForm } from '@/lib/auth/seller-auth';
import { isTenantMatch } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

/**
 * GET /api/seller/catalog/[id]/images
 * Returns the product's image gallery, indicating which is the default cover photo.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolved = await Promise.resolve(params);
    const id = resolved.id;
    const storeId = resolveSellerTargetStoreId(request, undefined, 'store_artisan_01');
    const products = readDbJsonProducts();
    const product = products.find((p) => (p.id === id || p.sku === id) && isTenantMatch(p.storeId, storeId));

    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    const coverImageUrl = product.coverImageUrl || (product.images && product.images[0]) || '';
    const images = product.images || [];
    const imageDetails = product.imageDetails || images.map((url, idx) => ({
      url,
      isCover: url === coverImageUrl || idx === 0,
      storageType: url.includes('/uploads/') ? 'local_disk' : (url.includes('supabase.co') ? 'supabase_storage' : 'external'),
    }));

    return NextResponse.json({
      success: true,
      productId: product.id,
      coverImageUrl,
      images,
      imageDetails,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/seller/catalog/[id]/images
 * Adds one or multiple images to the product gallery (via direct URL(s) or multipart bulk file upload).
 * If isCover: true, designates the first newly added photo as the default first photo immediately.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolved = await Promise.resolve(params);
    const id = resolved.id;
    let storeId = resolveSellerTargetStoreId(request, undefined, 'store_artisan_01');

    const contentType = request.headers.get('content-type') || '';

    const uploadedUrls: string[] = [];
    let isCover = false;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      storeId = resolveSellerTargetStoreIdFromForm(request, formData, 'store_artisan_01');
      const files = [...formData.getAll('files'), ...formData.getAll('file')].filter((f): f is File =>
        typeof File !== 'undefined' ? f instanceof File : Boolean(f && typeof (f as any).arrayBuffer === 'function')
      );
      isCover = formData.get('isCover') === 'true';

      if (files.length === 0) {
        return NextResponse.json({ success: false, error: 'File is required' }, { status: 400 });
      }

      for (const file of files) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const uploadRes = await uploadStoreMedia({
          storeId,
          assetType: 'products',
          fileName: file.name,
          fileBuffer: buffer,
          mimeType: file.type || 'image/jpeg',
        });
        if (uploadRes.success && (uploadRes.publicUrl || uploadRes.url)) {
          uploadedUrls.push(uploadRes.publicUrl || uploadRes.url!);
        }
      }

      if (uploadedUrls.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Failed to upload image(s)' },
          { status: 500 }
        );
      }
    } else {
      const body = await request.json();
      storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');
      if (Array.isArray(body.imageUrls)) {
        for (const u of body.imageUrls) {
          if (typeof u === 'string' && u.trim()) uploadedUrls.push(u.trim());
        }
      }
      if (typeof body.imageUrl === 'string' && body.imageUrl.trim() && !uploadedUrls.includes(body.imageUrl.trim())) {
        uploadedUrls.push(body.imageUrl.trim());
      }
      isCover = Boolean(body.isCover);
    }

    if (uploadedUrls.length === 0) {
      return NextResponse.json({ success: false, error: 'Valid imageUrl or files required' }, { status: 400 });
    }

    let updated = null;
    for (let i = 0; i < uploadedUrls.length; i++) {
      updated = await addProductImage(id, uploadedUrls[i], isCover && i === 0, storeId);
      if (!updated) break;
    }

    if (!updated) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message:
        uploadedUrls.length > 1
          ? `${uploadedUrls.length} images uploaded & synced to gallery!`
          : isCover
            ? 'Image added and set as primary default cover photo!'
            : 'Image added to gallery successfully',
      imageUrl: uploadedUrls[0],
      imageUrls: uploadedUrls,
      count: uploadedUrls.length,
      isCover,
      coverImageUrl: updated.coverImageUrl || updated.images[0],
      product: updated,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

/**
 * DELETE /api/seller/catalog/[id]/images
 * Deletes a photo from the product's gallery.
 * If the deleted photo was the default cover photo, automatically promotes the next photo to default first photo.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolved = await Promise.resolve(params);
    const id = resolved.id;
    const { searchParams } = new URL(request.url);
    const storeId = resolveSellerTargetStoreId(request, undefined, 'store_artisan_01');

    let imageUrlToDelete = searchParams.get('imageUrl');
    if (!imageUrlToDelete) {
      try {
        const body = await request.json();
        imageUrlToDelete = body.imageUrl;
      } catch {}
    }

    if (!imageUrlToDelete) {
      return NextResponse.json(
        { success: false, error: 'imageUrl is required in query or body' },
        { status: 400 }
      );
    }

    const updated = await deleteProductImage(id, imageUrlToDelete, storeId);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Photo removed. Default cover image updated.',
      coverImageUrl: updated.coverImageUrl || (updated.images && updated.images[0]) || '',
      images: updated.images,
      product: updated,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

/**
 * PATCH /api/seller/catalog/[id]/images
 * Reorders product photos and designates the default first photo.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolved = await Promise.resolve(params);
    const id = resolved.id;
    const body = await request.json();
    const storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');

    const images: string[] = body.images;
    const coverImageUrl = body.coverImageUrl;

    if (!Array.isArray(images) || images.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Array of image URLs is required' },
        { status: 400 }
      );
    }

    const updated = await reorderProductImages(id, images, coverImageUrl, storeId);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Product gallery reordered successfully',
      coverImageUrl: updated.coverImageUrl || updated.images[0],
      images: updated.images,
      product: updated,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

/**
 * PUT /api/seller/catalog/[id]/images
 * Edits / replaces an existing image slot (via multipart file upload or JSON newUrl/alt/isCover).
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    let storeId = resolveSellerTargetStoreId(request, undefined, 'store_artisan_01');
    const contentType = request.headers.get('content-type') || '';

    let index: number | undefined;
    let oldUrl: string | undefined;
    let newUrl: string | undefined;
    let alt: string | undefined;
    let isCover: boolean | undefined;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      storeId = resolveSellerTargetStoreIdFromForm(request, formData, 'store_artisan_01');
      const file = (formData.get('file') || formData.getAll('files')[0]) as File | null;
      const rawIdx = formData.get('index');
      if (rawIdx !== null && rawIdx !== '') index = Number(rawIdx);
      oldUrl = (formData.get('oldUrl') as string) || undefined;
      alt = (formData.get('alt') as string) || undefined;
      if (formData.get('isCover') !== null) {
        isCover = formData.get('isCover') === 'true';
      }

      if (file && typeof (file as any).arrayBuffer === 'function') {
        const buffer = Buffer.from(await file.arrayBuffer());
        const uploadRes = await uploadStoreMedia({
          storeId,
          assetType: 'products',
          fileName: file.name,
          fileBuffer: buffer,
          mimeType: file.type || 'image/jpeg',
        });
        if (!uploadRes.success || !(uploadRes.publicUrl || uploadRes.url)) {
          return NextResponse.json({ success: false, error: uploadRes.error || 'Upload failed' }, { status: 500 });
        }
        newUrl = uploadRes.publicUrl || uploadRes.url!;
      } else {
        newUrl = (formData.get('newUrl') as string) || undefined;
      }
    } else {
      const body = await request.json();
      storeId = resolveSellerTargetStoreId(request, body, 'store_artisan_01');
      if (typeof body.index === 'number') index = body.index;
      if (typeof body.oldUrl === 'string') oldUrl = body.oldUrl;
      if (typeof body.newUrl === 'string') newUrl = body.newUrl.trim();
      if (typeof body.alt === 'string') alt = body.alt;
      if (typeof body.isCover === 'boolean') isCover = body.isCover;
    }

    const updated = await replaceProductImage(
      id,
      { index, oldUrl, newUrl, alt, isCover },
      storeId
    );
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Product image updated & synced successfully',
      coverImageUrl: updated.coverImageUrl || updated.images[0] || '',
      images: updated.images,
      imageDetails: updated.imageDetails || [],
      product: updated,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

