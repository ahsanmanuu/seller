import { NextRequest, NextResponse } from 'next/server';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const storeId = extractStoreIdFromRequest(request) || resolveAuthenticatedSellerStoreId(request);
  const target = new URL('/builder', url.origin);
  if (storeId) {
    target.searchParams.set('store', storeId);
  }
  return NextResponse.redirect(target);
}

