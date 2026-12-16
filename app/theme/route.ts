import { NextRequest, NextResponse } from 'next/server';
import { renderStitchHtml } from '@/lib/stitch-renderer';
import { isAdminRequestAuthenticated } from '@/lib/auth/admin-auth';

// Theme showcase - can be cached for 1 hour (ISR), except admin embed which needs auth
export const revalidate = 3600;

export async function GET(request: NextRequest) {
  const embedAdmin = request.nextUrl.searchParams.get('embed') === 'admin';
  if (embedAdmin && !isAdminRequestAuthenticated(request)) {
    return NextResponse.redirect(new URL('/admin/login?next=/admin?tab=themes', request.url));
  }
  return renderStitchHtml('themes_showcase.html', !embedAdmin, { embedAdmin });
}
