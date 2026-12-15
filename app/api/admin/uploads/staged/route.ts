import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { filename, mimeType, fileSize } = await req.json();

    const validMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!mimeType || !validMimes.includes(mimeType.toLowerCase())) {
      return NextResponse.json(
        { error: 'Invalid file type. Only JPEG, PNG, and WebP images are allowed.', code: 'INVALID_IMAGE_MIME' },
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
    const stagedUrl = `/cdn/shop/files/${stagedId}_${cleanFilename}`;

    return NextResponse.json({
      resourceUrl: stagedUrl,
      uploadUrl: `/api/seller/catalog/upload-media`,
      stagedTargets: [
        {
          url: stagedUrl,
          resourceUrl: stagedUrl,
          parameters: [
            { name: 'Content-Type', value: mimeType },
            { name: 'key', value: `collections/${stagedId}_${cleanFilename}` },
          ],
        },
      ],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Staged upload generation failed' }, { status: 400 });
  }
}
