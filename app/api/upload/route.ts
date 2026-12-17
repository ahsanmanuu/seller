import { NextRequest, NextResponse } from 'next/server';
import { uploadStoreMedia, StoreAssetType } from '@/lib/storage/supabase-storage';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const rawStoreId = (formData.get('storeId') as string) || extractStoreIdFromRequest(request);
    const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
    const rawAssetType = (formData.get('assetType') as string) || request.nextUrl.searchParams.get('assetType') || 'media';

    // Support both single-file ('file') and multi/bulk-file ('files' or multiple 'file' entries)
    const multiFiles = [
      ...formData.getAll('files'),
      ...formData.getAll('file'),
    ].filter((entry): entry is File => typeof File !== 'undefined' ? entry instanceof File : Boolean(entry && typeof (entry as any).arrayBuffer === 'function'));

    if (multiFiles.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No file was provided in the upload request.' },
        { status: 400 }
      );
    }

    const validAssetTypes: StoreAssetType[] = [
      'logos',
      'banners',
      'media',
      'videos',
      'products',
      'icons',
      'documents',
      'avatars',
      'kyc',
      'invoices',
      'manifests',
      'slips',
      'reports',
      'imports',
      'themes',
      'admin',
    ];
    const assetType: StoreAssetType = validAssetTypes.includes(rawAssetType as StoreAssetType)
      ? (rawAssetType as StoreAssetType)
      : 'media';
    const rawRole = String(formData.get('ownerRole') || '').toUpperCase();
    const ownerRole = rawRole === 'USER' || rawRole === 'SUPERADMIN' ? rawRole : 'SELLER';

    const uploadedItems = [];
    const errors: string[] = [];

    for (const file of multiFiles) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const result = await uploadStoreMedia({
        storeId,
        assetType,
        fileName: file.name,
        fileBuffer: buffer,
        mimeType: file.type,
        ownerRole: ownerRole as 'USER' | 'SELLER' | 'SUPERADMIN',
      });

      if (result.success) {
        uploadedItems.push({
          fileName: result.fileName,
          url: result.url,
          publicUrl: result.publicUrl,
          relativePath: result.relativePath,
          size: result.size,
          type: result.mimeType,
          isVideo: result.isVideo,
          storageType: result.storageType,
          assetType: result.assetType,
        });
      } else {
        errors.push(`${file.name}: ${result.error || 'Upload failed validation'}`);
      }
    }

    if (uploadedItems.length === 0) {
      return NextResponse.json(
        { success: false, error: errors[0] || 'Upload failed validation', errors },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      count: uploadedItems.length,
      data: uploadedItems[0],
      items: uploadedItems,
      urls: uploadedItems.map((item) => item.publicUrl || item.url),
      ...(errors.length > 0 ? { errors } : {}),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'File upload failed.' },
      { status: 500 }
    );
  }
}
