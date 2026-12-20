import { NextRequest, NextResponse } from 'next/server';
import {
  getBuyerStorefrontSocialConfig,
  reactToSocialPost,
} from '@/lib/data/social-media-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const config = await getBuyerStorefrontSocialConfig(storeId);
    return NextResponse.json({ success: true, ...config });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load buyer social media config' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(
      String(body.storeId || extractStoreIdFromRequest(request, body) || 'artisancrafts')
    );
    const postId = String(body.postId || '').trim();
    const reaction = body.reaction === 'dislike' ? 'dislike' : 'like';
    if (!postId) {
      return NextResponse.json({ success: false, error: 'postId is required' }, { status: 400 });
    }
    const result = await reactToSocialPost(storeId, postId, reaction);
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to record social reaction' },
      { status: 400 }
    );
  }
}
