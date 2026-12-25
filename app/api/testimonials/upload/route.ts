import { NextRequest, NextResponse } from 'next/server';
import { saveTestimonialAvatarFromBuffer } from '@/lib/data/testimonials-service';

export const dynamic = 'force-dynamic';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const storeId = String(formData.get('storeId') || 'platform').trim();

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ success: false, error: 'Image file is required.' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Only JPEG, PNG, WebP, or GIF images are allowed.' },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Avatar/photo must be 2 MB or smaller.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await saveTestimonialAvatarFromBuffer(buffer, file.name || 'avatar.jpg', file.type, storeId);
    return NextResponse.json({ success: true, url }, { status: 201 });
  } catch (err: any) {
    console.error('[POST /api/testimonials/upload] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to upload image.' },
      { status: 500 }
    );
  }
}
