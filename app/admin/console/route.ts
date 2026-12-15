import { NextRequest, NextResponse } from 'next/server';
import { renderStitchHtml } from '@/lib/stitch-renderer';
import { isAdminRequestAuthenticated } from '@/lib/auth/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.redirect(new URL('/admin/login?next=/admin/console', request.url));
  }
  return renderStitchHtml('superadmin_console.html', false);
}
