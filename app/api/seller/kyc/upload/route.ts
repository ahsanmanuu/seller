import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { uploadStoreMedia } from '@/lib/storage/supabase-storage';
import { KycDocType, recordKycDocumentUpload } from '@/lib/data/kyc-service';

export const dynamic = 'force-dynamic';

const ALLOWED_DOC_TYPES: KycDocType[] = [
  'OWNER_PHOTO',
  'PAN_CARD',
  'AADHAAR_FRONT',
  'AADHAAR_BACK',
  'GST_CERTIFICATE',
  'CANCELLED_CHEQUE',
  'SHOP_ESTABLISHMENT',
];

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

    const rawDocType = String(formData.get('docType') || 'PAN_CARD').toUpperCase() as KycDocType;
    const docType: KycDocType = ALLOWED_DOC_TYPES.includes(rawDocType) ? rawDocType : 'PAN_CARD';
    const clientOriginalBytes = Number(formData.get('originalBytes') || 0);

    const fileEntry = formData.get('file');
    const isFileLike =
      fileEntry &&
      typeof fileEntry === 'object' &&
      typeof (fileEntry as any).arrayBuffer === 'function';

    if (!isFileLike) {
      return NextResponse.json({ success: false, error: 'Document or photo file is required.' }, { status: 400 });
    }

    const file = fileEntry as File;
    const buffer = Buffer.from(await file.arrayBuffer());
    const compressedBytes = buffer.length;
    const effectiveOriginalBytes = clientOriginalBytes > 0 ? clientOriginalBytes : compressedBytes;

    const uploadResult = await uploadStoreMedia({
      storeId,
      assetType: 'kyc',
      fileName: file.name || `${docType.toLowerCase()}.webp`,
      fileBuffer: buffer,
      mimeType: file.type || 'image/webp',
      ownerRole: 'SELLER',
      metadata: { docType, privateKyc: true },
    });

    const assetUrl = uploadResult.publicUrl || uploadResult.url;
    if (!uploadResult.success || !assetUrl) {
      return NextResponse.json(
        { success: false, error: uploadResult.error || 'Failed to store compressed KYC file' },
        { status: 500 }
      );
    }

    const originalSizeKb = Math.max(1, Math.round(effectiveOriginalBytes / 1024));
    const compressedSizeKb = Math.max(1, Math.round(compressedBytes / 1024));
    const savedPercent =
      effectiveOriginalBytes > compressedBytes
        ? Math.round(((effectiveOriginalBytes - compressedBytes) / effectiveOriginalBytes) * 1000) / 10
        : 0;

    const kyc = await recordKycDocumentUpload(storeId, {
      docType,
      url: assetUrl,
      fileName: file.name || `${docType.toLowerCase()}.webp`,
      mimeType: file.type || 'image/webp',
      originalSizeKb,
      compressedSizeKb,
      savedPercent,
      lossless: true,
    });

    return NextResponse.json({
      success: true,
      url: assetUrl,
      docType,
      lossless: true,
      originalSizeKb,
      compressedSizeKb,
      savedPercent,
      kyc,
    });
  } catch (err: any) {
    console.error('[POST /api/seller/kyc/upload] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'KYC upload failed' },
      { status: 500 }
    );
  }
}
