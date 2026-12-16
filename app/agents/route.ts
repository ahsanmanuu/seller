import { NextRequest } from 'next/server';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return safeExternalRedirect('/admin', request, 307);
}

