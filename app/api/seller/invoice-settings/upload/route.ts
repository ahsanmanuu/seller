import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { uploadStoreMedia } from '@/lib/storage/supabase-storage';
import { getInvoiceSettingsHub, recordInvoiceAssetUpload } from '@/lib/data/invoice-settings-service';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const rawStore = String(
      formData.get('storeId') ||
        extractStoreIdFromRequest(request) ||
        resolveAuthenticatedSellerStoreId(request) ||
        'artisancrafts'
    ).trim();
    const storeId = normalizeTenantStoreId(rawStore, 'artisancrafts');

    const rawRole = String(formData.get('assetRole') || 'logo').toLowerCase();
    const assetRole: 'logo' | 'signature' = rawRole === 'signature' ? 'signature' : 'logo';
    const clientOriginalBytes = Number(formData.get('originalBytes') || 0);

    const fileEntry = formData.get('file');
    const isFileLike =
      fileEntry &&
      typeof fileEntry === 'object' &&
      typeof (fileEntry as any).arrayBuffer === 'function';

    if (!isFileLike) {
      return NextResponse.json({ success: false, error: 'Image file is required.' }, { status: 400 });
    }

    const file = fileEntry as File;
    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length === 0) {
      return NextResponse.json({ success: false, error: 'Uploaded image file is empty.' }, { status: 400 });
    }

    const compressedBytes = buffer.length;
    const effectiveOriginalBytes = clientOriginalBytes > 0 ? clientOriginalBytes : compressedBytes;

    const uploadResult = await uploadStoreMedia({
      storeId,
      assetType: 'logos',
      fileName: file.name || `invoice-${assetRole}.webp`,
      fileBuffer: buffer,
      mimeType: file.type || 'image/webp',
    });

    const assetUrl = uploadResult.publicUrl || uploadResult.url;
    if (!uploadResult.success || !assetUrl) {
      return NextResponse.json(
        { success: false, error: uploadResult.error || 'Failed to store compressed invoice image.' },
        { status: 500 }
      );
    }

    const originalSizeKb = Math.max(1, Math.round(effectiveOriginalBytes / 1024));
    const compressedSizeKb = Math.max(1, Math.round(compressedBytes / 1024));
    const savedPercent =
      effectiveOriginalBytes > compressedBytes
        ? Math.round(((effectiveOriginalBytes - compressedBytes) / effectiveOriginalBytes) * 1000) / 10
        : 0;

    const { syncedSlugs } = await recordInvoiceAssetUpload(storeId, {
      assetRole,
      url: assetUrl,
      fileName: file.name || `invoice-${assetRole}.webp`,
      mimeType: file.type || 'image/webp',
      originalSizeKb,
      compressedSizeKb,
      savedPercent,
      lossless: true,
    });

    const hub = await getInvoiceSettingsHub(storeId);

    return NextResponse.json({
      success: true,
      url: assetUrl,
      assetRole,
      lossless: true,
      originalSizeKb,
      compressedSizeKb,
      savedPercent,
      syncedSlugs,
      ...hub,
    });
  } catch (err: any) {
    console.error('[POST /api/seller/invoice-settings/upload] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Invoice asset upload failed' },
      { status: 500 }
    );
  }
}
