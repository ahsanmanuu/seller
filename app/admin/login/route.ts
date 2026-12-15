import { NextRequest, NextResponse } from 'next/server';
import { renderStitchHtml } from '@/lib/stitch-renderer';
import { isAdminRequestAuthenticated } from '@/lib/auth/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (isAdminRequestAuthenticated(request)) {
    const nextRaw = request.nextUrl.searchParams.get('next') || '/admin';
    let safeNext = nextRaw.startsWith('/admin') && !nextRaw.startsWith('//') ? nextRaw : '/admin';
    if (safeNext === '/admin/security') safeNext = '/admin?tab=security';
    else if (safeNext.startsWith('/admin/security/audit')) safeNext = '/admin?tab=security&section=audit';
    return NextResponse.redirect(new URL(safeNext, request.url));
  }
  return renderStitchHtml('admin_login.html', false);
}
