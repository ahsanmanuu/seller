import { NextRequest, NextResponse } from 'next/server';
import { uploadStoreMedia, listStoreMedia, deleteStoreMediaByUrl, StoreAssetType } from '@/lib/storage/supabase-storage';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { resolveAdminSession } from '@/lib/auth/admin-auth';
import { isTenantMatch } from '@/lib/security/tenant';

const PRIVATE_MEDIA_TYPES = new Set<string>(['kyc', 'invoices', 'manifests', 'slips', 'admin']);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ storeId: string }> }
) {
  try {
    const { storeId } = await context.params;
    const { searchParams } = new URL(request.url);
    const assetType = (searchParams.get('type') as StoreAssetType) || undefined;
    const includeAllTypes = searchParams.get('scope') === 'all';

    if (assetType && PRIVATE_MEDIA_TYPES.has(assetType.toLowerCase())) {
      const isAdmin = Boolean(resolveAdminSession(request));
      const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
      if (!isAdmin && (!cookieStoreId || !isTenantMatch(storeId, cookieStoreId))) {
        return NextResponse.json({ success: false, error: 'Forbidden: private store assets.' }, { status: 403 });
      }
    }

    const media = await listStoreMedia(storeId, assetType, { includeAllTypes });
    return NextResponse.json({
      success: true,
      storeId,
      count: media.length,
      data: media,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ storeId: string }> }
) {
  try {
    const { storeId } = await context.params;
    const isAdmin = Boolean(resolveAdminSession(request));
    const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
    if (cookieStoreId && !isAdmin && !isTenantMatch(storeId, cookieStoreId)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: cannot upload media to another store.' },
        { status: 403 }
      );
    }
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const rawAssetType = (formData.get('assetType') as string) || 'media';

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No media file provided.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validAssetTypes: StoreAssetType[] = ['logos', 'banners', 'media', 'videos', 'products', 'icons', 'documents', 'avatars'];
    const assetType: StoreAssetType = validAssetTypes.includes(rawAssetType as StoreAssetType)
      ? (rawAssetType as StoreAssetType)
      : 'media';

    const result = await uploadStoreMedia({
      storeId,
      assetType,
      fileName: file.name,
      fileBuffer: buffer,
      mimeType: file.type,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result,
    }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ storeId: string }> }
) {
  try {
    const { storeId } = await context.params;
    const isAdmin = Boolean(resolveAdminSession(request));
    const cookieStoreId = resolveAuthenticatedSellerStoreId(request);
    if (cookieStoreId && !isAdmin && !isTenantMatch(storeId, cookieStoreId)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: cannot delete media from another store.' },
        { status: 403 }
      );
    }
    const { searchParams } = new URL(request.url);
    const urlsToDelete: string[] = [];

    const queryUrl = searchParams.get('url');
    if (queryUrl) urlsToDelete.push(queryUrl);

    if (urlsToDelete.length === 0) {
      try {
        const body = await request.json();
        if (typeof body?.url === 'string' && body.url.trim()) {
          urlsToDelete.push(body.url.trim());
        }
        if (Array.isArray(body?.urls)) {
          for (const u of body.urls) {
            if (typeof u === 'string' && u.trim()) urlsToDelete.push(u.trim());
          }
        }
      } catch {}
    }

    if (urlsToDelete.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Media url is required' },
        { status: 400 }
      );
    }

    let deletedCount = 0;
    for (const targetUrl of urlsToDelete) {
      const ok = await deleteStoreMediaByUrl(targetUrl, storeId);
      if (ok) deletedCount++;
    }

    if (deletedCount === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Media asset not found or belongs to another store',
          storeId,
          deletedCount: 0,
          urls: urlsToDelete,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      storeId,
      deletedCount,
      urls: urlsToDelete,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete media' },
      { status: 500 }
    );
  }
}

