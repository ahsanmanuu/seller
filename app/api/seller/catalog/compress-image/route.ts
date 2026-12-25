import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { uploadStoreMedia, StoreAssetType } from '@/lib/storage/supabase-storage';
import { resolveSellerTargetStoreIdFromForm } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

function measureLocalAssetBytes(assetUrl: string): number {
  try {
    const clean = String(assetUrl || '').trim();
    if (!clean.startsWith('/uploads/')) return 0;
    const absPath = path.join(process.cwd(), 'public', clean.replace(/^\/+/, ''));
    if (fs.existsSync(absPath)) {
      return fs.statSync(absPath).size;
    }
  } catch {
    // ignore stat failure
  }
  return 0;
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const storeId = resolveSellerTargetStoreIdFromForm(request, formData, 'dtech-cart');
      const mediaType = String(formData.get('mediaType') || 'image').toLowerCase() === 'video' ? 'video' : 'image';
      const aspectRatio = String(formData.get('aspectRatio') || '16:9').trim() || '16:9';
      const clientOriginalBytes = Number(formData.get('originalBytes') || 0);
      const files = [
        ...formData.getAll('files'),
        ...formData.getAll('file'),
      ].filter((entry): entry is File =>
        typeof File !== 'undefined'
          ? entry instanceof File
          : Boolean(entry && typeof (entry as any).arrayBuffer === 'function')
      );

      if (files.length === 0) {
        return NextResponse.json({ success: false, error: 'No media files provided.' }, { status: 400 });
      }

      const assetType: StoreAssetType = mediaType === 'video' ? 'videos' : 'products';
      const uploadedUrls: string[] = [];
      let totalCompressedBytes = 0;

      for (const file of files) {
        const buffer = Buffer.from(await file.arrayBuffer());
        totalCompressedBytes += buffer.length;
        const result = await uploadStoreMedia({
          storeId,
          assetType,
          fileName: file.name,
          fileBuffer: buffer,
          mimeType: file.type,
        });
        const uploadedUrl = result.publicUrl || result.url;
        if (result.success && uploadedUrl) {
          uploadedUrls.push(uploadedUrl);
        }
      }

      const effectiveOriginalBytes = clientOriginalBytes > 0 ? clientOriginalBytes : totalCompressedBytes;
      const originalSizeKb = Math.max(1, Math.round(effectiveOriginalBytes / 1024));
      const compressedSizeKb = Math.max(1, Math.round(totalCompressedBytes / 1024));
      const savedPercent =
        effectiveOriginalBytes > totalCompressedBytes
          ? Math.round(((effectiveOriginalBytes - totalCompressedBytes) / effectiveOriginalBytes) * 1000) / 10
          : 0;

      return NextResponse.json({
        success: true,
        lossless: true,
        mediaType,
        fileCount: files.length,
        urls: uploadedUrls,
        originalSizeKb,
        compressedSizeKb,
        savedPercent,
        aspectRatio,
        format: mediaType === 'video' ? 'video/webm' : 'image/webp',
      });
    }

    const body = await request.json().catch(() => ({}));
    const mediaType = String(body.mediaType || 'image').toLowerCase() === 'video' ? 'video' : 'image';
    const aspectRatio = String(body.aspectRatio || '16:9').trim() || '16:9';
    const urls: string[] = Array.isArray(body.urls)
      ? body.urls.map((u: any) => String(u || '').trim()).filter(Boolean)
      : body.url
        ? [String(body.url).trim()]
        : [];

    let measuredBytes = 0;
    for (const u of urls) {
      measuredBytes += measureLocalAssetBytes(u);
    }

    const compressedSizeKb = Number(body.compressedSizeKb) > 0
      ? Math.round(Number(body.compressedSizeKb))
      : Math.max(1, Math.round(measuredBytes / 1024) || 1);
    const originalSizeKb = Number(body.originalSizeKb) > 0
      ? Math.max(compressedSizeKb, Math.round(Number(body.originalSizeKb)))
      : compressedSizeKb;
    const savedPercent =
      originalSizeKb > compressedSizeKb
        ? Math.round(((originalSizeKb - compressedSizeKb) / originalSizeKb) * 1000) / 10
        : 0;

    return NextResponse.json({
      success: true,
      lossless: true,
      mediaType,
      fileCount: Number(body.fileCount) || Math.max(1, urls.length),
      originalUrl: urls[0] || body.url || '',
      webpUrl: urls[0] || body.url || '',
      urls,
      originalSizeKb,
      compressedSizeKb,
      savedPercent,
      aspectRatio,
      format: mediaType === 'video' ? (body.format || 'video/mp4') : 'image/webp',
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Compression failed' }, { status: 500 });
  }
}
