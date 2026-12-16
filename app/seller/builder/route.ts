import { NextRequest } from 'next/server';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const storeId = extractStoreIdFromRequest(request) || resolveAuthenticatedSellerStoreId(request);
  const target = storeId ? `/builder?store=${encodeURIComponent(storeId)}` : '/builder';
  return safeExternalRedirect(target, request, 307);
}

