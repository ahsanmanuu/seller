import { NextRequest, NextResponse } from 'next/server';
import { renderStitchHtml } from '@/lib/stitch-renderer';
import { isAdminRequestAuthenticated } from '@/lib/auth/admin-auth';

// Dynamic because ?embed=admin gates against live SuperAdmin cookie state
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const embedAdmin = request.nextUrl.searchParams.get('embed') === 'admin';
  if (embedAdmin && !isAdminRequestAuthenticated(request)) {
    return NextResponse.redirect(new URL('/admin/login?next=/admin?tab=themes', request.url));
  }
  return renderStitchHtml('themes_showcase.html', !embedAdmin, { embedAdmin });
}
