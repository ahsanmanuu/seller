import { NextRequest } from 'next/server';
import { renderStitchHtml } from '@/lib/stitch-renderer';
import { isAdminRequestAuthenticated } from '@/lib/auth/admin-auth';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return safeExternalRedirect('/admin/login?next=/admin/console', request, 307);
  }
  return renderStitchHtml('superadmin_console.html', false);
}
