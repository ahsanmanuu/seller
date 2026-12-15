import { NextRequest, NextResponse } from 'next/server';
import {
  changeBuyerPassword,
  getBuyerUserByEmail,
  updateBuyerProfile,
  verifyBuyerToken,
} from '@/lib/auth/buyer-auth';

export const dynamic = 'force-dynamic';

function resolveEmail(request: NextRequest, body?: any): string {
  let email = String(body?.email || new URL(request.url).searchParams.get('email') || '').trim().toLowerCase();
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  if (bearer) {
    const verified = verifyBuyerToken(bearer);
    if (verified?.email) email = verified.email.toLowerCase();
  }
  return email;
}

// GET /api/buyer/profile?email= — current buyer profile (name/phone/language/gstin/avatar)
export async function GET(request: NextRequest) {
  try {
    const email = resolveEmail(request);
    if (!email) return NextResponse.json({ success: false, error: 'Email is required' }, { status: 400 });
    const buyer = await getBuyerUserByEmail(email);
    if (!buyer) return NextResponse.json({ success: false, error: 'Account not found' }, { status: 404 });
    return NextResponse.json({ success: true, buyer }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load profile' }, { status: 500 });
  }
}

// POST /api/buyer/profile { action:'update_profile'|'change_password', ... }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = resolveEmail(request, body);
    if (!email) return NextResponse.json({ success: false, error: 'Email is required' }, { status: 400 });
    const action = String(body.action || 'update_profile');

    if (action === 'change_password') {
      const result = await changeBuyerPassword({
        email,
        currentPassword: String(body.currentPassword || ''),
        newPassword: String(body.newPassword || ''),
      });
      if (!result.success) {
        return NextResponse.json({ success: false, error: result.error || 'Password change failed' }, { status: 400 });
      }
      return NextResponse.json({ success: true, supabaseSynced: result.supabaseSynced });
    }

    if (action === 'update_profile') {
      const result = await updateBuyerProfile({
        email,
        name: body.name,
        phone: body.phone,
        language: body.language,
        gstin: body.gstin,
        avatar: body.avatar,
        storeId: body.storeId,
      });
      if (!result.success || !result.user) {
        return NextResponse.json({ success: false, error: result.error || 'Profile update failed' }, { status: 400 });
      }
      return NextResponse.json({ success: true, buyer: result.user, user: result.user, token: result.token });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Profile operation failed' }, { status: 500 });
  }
}
