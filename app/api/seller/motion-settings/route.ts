import { NextRequest, NextResponse } from 'next/server';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';
import {
  DEFAULT_MOTION_CONFIG,
  getStoreMotionConfig,
  MOTION_EFFECT_META,
  MOTION_PRESETS,
  saveStoreMotionConfig,
} from '@/lib/motion/motion-config';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveSellerTargetStoreId(request, undefined, 'artisancrafts');
    const motion = await getStoreMotionConfig(storeId);
    return NextResponse.json({
      success: true,
      storeId,
      motion,
      presets: MOTION_PRESETS,
      effectsMeta: MOTION_EFFECT_META,
      defaults: DEFAULT_MOTION_CONFIG,
    });
  } catch (err: any) {
    console.error('[GET /api/seller/motion-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load motion settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveSellerTargetStoreId(request, body, 'artisancrafts');
    const patch = body.reset ? DEFAULT_MOTION_CONFIG : (body.motion || body);
    const saved = await saveStoreMotionConfig(storeId, patch);
    return NextResponse.json({
      success: true,
      storeId,
      motion: saved,
    });
  } catch (err: any) {
    console.error('[POST /api/seller/motion-settings] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save motion settings' },
      { status: 400 }
    );
  }
}
