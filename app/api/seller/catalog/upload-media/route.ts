import { NextRequest, NextResponse } from 'next/server';
import { uploadStoreMedia, type StoreAssetType } from '@/lib/storage/supabase-storage';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

const VALID_TYPES = new Set<StoreAssetType>([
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
]);

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const rawStoreId = (formData.get('storeId') as string) || extractStoreIdFromRequest(request);
      const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
      const rawType = String(formData.get('assetType') || 'products').trim() as StoreAssetType;
      const assetType: StoreAssetType = VALID_TYPES.has(rawType) ? rawType : 'products';
      const file = formData.get('file') as File | null;
      if (!file || typeof (file as any).arrayBuffer !== 'function') {
        return NextResponse.json({ success: false, error: 'Missing file in form data' }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const res = await uploadStoreMedia({
        storeId,
        assetType,
        fileName: file.name || `upload_${Date.now()}.png`,
        fileBuffer: buffer,
        mimeType: file.type || 'image/png',
        ownerRole: assetType === 'admin' ? 'SUPERADMIN' : 'SELLER',
      });
      if (!res.success) {
        return NextResponse.json({ success: false, error: res.error || 'Upload failed' }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        url: res.publicUrl || res.url,
        publicUrl: res.publicUrl || res.url,
        storageType: res.storageType,
        storageBucket: res.storageBucket,
        storagePath: res.storagePath,
      });
    }

    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(
      String(body.storeId || extractStoreIdFromRequest(request, body) || 'artisancrafts'),
      'artisancrafts'
    );
    const rawType = String(body.assetType || 'products').trim() as StoreAssetType;
    const assetType: StoreAssetType = VALID_TYPES.has(rawType) ? rawType : 'products';
    const rawBase64 = String(body.base64Data || body.dataUrl || body.data || '').trim();
    if (!rawBase64) {
      return NextResponse.json({ success: false, error: 'Missing base64Data or file' }, { status: 400 });
    }
    const dataMatch = rawBase64.match(/^data:([^;]+);base64,(.+)$/);
    const mimeType = String(body.mimeType || dataMatch?.[1] || 'image/png').trim();
    const base64Payload = dataMatch ? dataMatch[2] : rawBase64;
    const fileBuffer = Buffer.from(base64Payload, 'base64');
    const fileName = String(body.fileName || body.filename || `upload_${Date.now()}.png`).trim();

    const res = await uploadStoreMedia({
      storeId,
      assetType,
      fileName,
      fileBuffer,
      mimeType,
      ownerRole: assetType === 'admin' ? 'SUPERADMIN' : 'SELLER',
    });

    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error || 'Upload failed' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      url: res.publicUrl || res.url,
      publicUrl: res.publicUrl || res.url,
      storageType: res.storageType,
      storageBucket: res.storageBucket,
      storagePath: res.storagePath,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Media upload failed' },
      { status: 500 }
    );
  }
}
