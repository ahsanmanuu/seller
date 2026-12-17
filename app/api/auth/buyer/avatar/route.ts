import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken, updateBuyerProfile } from '@/lib/auth/buyer-auth';
import { uploadStoreMedia } from '@/lib/storage/supabase-storage';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return NextResponse.json({ success: false, error: 'Unauthorized: No token provided' }, { status: 401 });
    }

    const sessionUser = verifyBuyerToken(token);
    if (!sessionUser) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Invalid or expired session' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const storeId = String(formData.get('storeId') || sessionUser.storeId || 'artisancrafts').trim() || 'artisancrafts';

    if (!file) {
      return NextResponse.json({ success: false, error: 'No avatar image file provided.' }, { status: 400 });
    }

    if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      return NextResponse.json(
        { success: false, error: 'Please upload a valid PNG, JPEG, WebP, or GIF image.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Avatar image must be between 1 byte and 5MB.' },
        { status: 400 }
      );
    }

    const sanitizedName = (file.name || 'avatar.png').replace(/[^a-zA-Z0-9._-]/g, '_');
    const uploadResult = await uploadStoreMedia({
      storeId,
      assetType: 'avatars',
      fileName: `${sessionUser.id || 'buyer'}_${sanitizedName}`,
      fileBuffer: buffer,
      mimeType: file.type || 'image/png',
      ownerRole: 'USER',
      metadata: { buyerId: sessionUser.id, buyerEmail: sessionUser.email },
    });

    if (!uploadResult.success || !uploadResult.publicUrl) {
      return NextResponse.json(
        { success: false, error: uploadResult.error || 'Failed to store avatar image.' },
        { status: 400 }
      );
    }

    const profileRes = await updateBuyerProfile({
      email: sessionUser.email,
      avatar: uploadResult.publicUrl,
      storeId,
    });

    if (!profileRes.success) {
      return NextResponse.json(
        { success: false, error: profileRes.error || 'Uploaded avatar but failed to update user profile.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      avatarUrl: uploadResult.publicUrl,
      storageType: uploadResult.storageType,
      user: profileRes.user,
      token: profileRes.token,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Avatar upload failed.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return NextResponse.json({ success: false, error: 'Unauthorized: No token provided' }, { status: 401 });
    }

    const sessionUser = verifyBuyerToken(token);
    if (!sessionUser) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Invalid or expired session' }, { status: 401 });
    }

    const res = await updateBuyerProfile({
      email: sessionUser.email,
      avatar: '',
      storeId: sessionUser.storeId,
    });

    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error || 'Failed to remove avatar.' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      avatarUrl: '',
      user: res.user,
      token: res.token,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

