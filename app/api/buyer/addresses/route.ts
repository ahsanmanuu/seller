import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import {
  deleteBuyerAddress,
  listBuyerAddresses,
  upsertBuyerAddress,
} from '@/lib/data/addresses';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const emailParam = searchParams.get('email');
    const storeId = searchParams.get('storeId') || undefined;
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    let userEmail = emailParam ? emailParam.trim().toLowerCase() : '';
    if (token) {
      const user = verifyBuyerToken(token);
      if (user && user.email) userEmail = user.email.toLowerCase();
    }

    // Guest users have no saved addresses - strictly return empty list
    if (!userEmail) {
      return NextResponse.json({
        success: true,
        addresses: [],
      });
    }

    const addresses = await listBuyerAddresses(userEmail, storeId);
    return NextResponse.json({
      success: true,
      addresses,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    let effectiveEmail = String(body?.customerEmail || body?.email || '').trim().toLowerCase();
    if (token) {
      const user = verifyBuyerToken(token);
      if (user && user.email) effectiveEmail = user.email.toLowerCase();
    }

    // Guard: guest users cannot pollute the persistent address registry
    if (!effectiveEmail) {
      return NextResponse.json(
        { success: false, error: 'Authentication required to save addresses to address book.' },
        { status: 401 }
      );
    }

    const result = await upsertBuyerAddress({
      ...body,
      customerEmail: effectiveEmail,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Invalid delivery address.',
          missingFields: result.missingFields,
        },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      address: result.address,
      addresses: result.addresses || [],
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const emailParam = searchParams.get('email') || undefined;
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    let requesterEmail = emailParam;
    if (token) {
      const user = verifyBuyerToken(token);
      if (user && user.email) requesterEmail = user.email;
    }

    const res = await deleteBuyerAddress(id || '', requesterEmail);
    if (!res.success) {
      return NextResponse.json(
        { success: false, error: res.error || 'Unable to delete address' },
        { status: res.status || 400 }
      );
    }

    return NextResponse.json({ success: true, message: 'Address removed successfully' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
