import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { filename, mimeType, fileSize, storeId, scope } = body;

    const validMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'application/pdf'];
    if (!mimeType || !validMimes.includes(mimeType.toLowerCase())) {
      return NextResponse.json(
        { error: 'Invalid file type. Only JPEG, PNG, WebP, AVIF, and PDF files are allowed.', code: 'INVALID_IMAGE_MIME' },
        { status: 400 }
      );
    }

    const maxBytes = 20 * 1024 * 1024; // 20 MB
    if (fileSize && Number(fileSize) > maxBytes) {
      return NextResponse.json(
        { error: 'File size exceeds maximum allowed limit of 20MB.', code: 'FILE_TOO_LARGE' },
        { status: 400 }
      );
    }

    const stagedId = `staged_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const cleanFilename = (filename || 'collection_image.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
    const isAdminScope = scope === 'admin' || !storeId;
    const targetStoreId = String(storeId || '__platform_admin__').replace(/[^a-zA-Z0-9_-]/g, '_');
    const targetAssetType = isAdminScope ? 'admin' : 'products';
    const uploadUrl = isAdminScope
      ? `/api/upload?assetType=admin&storeId=${encodeURIComponent(targetStoreId)}&ownerRole=SUPERADMIN`
      : `/api/seller/catalog/upload-media`;
    const stagedUrl = `/uploads/${targetStoreId}/${targetAssetType}/${stagedId}_${cleanFilename}`;

    return NextResponse.json({
      resourceUrl: stagedUrl,
      uploadUrl,
      stagedTargets: [
        {
          url: uploadUrl,
          resourceUrl: stagedUrl,
          parameters: [
            { name: 'Content-Type', value: mimeType },
            { name: 'storeId', value: targetStoreId },
            { name: 'assetType', value: targetAssetType },
            { name: 'key', value: `${targetStoreId}/${targetAssetType}/${stagedId}_${cleanFilename}` },
          ],
        },
      ],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Staged upload generation failed' }, { status: 400 });
  }
}
