import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import {
  getUserBlockOverride,
  getPlatformAdminContact,
  buildUserBlockedMessage,
} from '@/lib/data/user-block-service';

export const dynamic = 'force-dynamic';

// GET /api/buyer/auth/block-status?email=...  (or Authorization: Bearer <token>)
// Buyer-side counterpart of the seller lock-status check: powers the frozen
// account-blocked popup on storefront/dashboard pages. Polls silently and
// unfreezes automatically once SuperAdmin unblocks the user.
export async function GET(request: NextRequest) {
  try {
    const contact = getPlatformAdminContact();
    let userId = '';
    let email = String(request.nextUrl.searchParams.get('email') || '').trim().toLowerCase();
    const authHeader = request.headers.get('authorization') || '';
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      const tokenUser = verifyBuyerToken(authHeader.slice(7).trim());
      if (tokenUser) {
        userId = String(tokenUser.id || '');
        if (!email) email = String(tokenUser.email || '').trim().toLowerCase();
      }
    }
    if (!userId && !email) {
      return NextResponse.json(
        { success: true, blocked: false, authenticated: false, contactPhone: contact.phone, contactEmail: contact.email },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }
    const override = await getUserBlockOverride(userId, email);
    const blocked = Boolean(override?.blocked);
    return NextResponse.json(
      {
        success: true,
        blocked,
        userId,
        email,
        reason: override?.reason || '',
        updatedAt: override?.updatedAt || null,
        contactPhone: contact.phone,
        contactEmail: contact.email,
        message: blocked ? buildUserBlockedMessage(contact) : '',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, blocked: false, error: err?.message || 'Block status unavailable' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
