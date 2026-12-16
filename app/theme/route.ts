import { NextRequest } from 'next/server';
import { renderStitchHtml } from '@/lib/stitch-renderer';
import { isAdminRequestAuthenticated } from '@/lib/auth/admin-auth';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';

// Theme showcase - can be cached for 1 hour (ISR), except admin embed which needs auth
export const revalidate = 3600;

export async function GET(request: NextRequest) {
  const embedAdmin = request.nextUrl.searchParams.get('embed') === 'admin';
  if (embedAdmin && !isAdminRequestAuthenticated(request)) {
    return safeExternalRedirect('/admin/login?next=/admin?tab=themes', request, 307);
  }
  return renderStitchHtml('themes_showcase.html', !embedAdmin, { embedAdmin });
}
