import { NextResponse } from 'next/server';
import { renderStitchHtml } from '@/lib/stitch-renderer';

// User address book - must be dynamic (user-specific), but add caching headers
export const dynamic = 'force-dynamic';

export async function GET() {
  const response = renderStitchHtml('user_dashboard.html', true);
  response.headers.set('Cache-Control', 'private, max-age=60, stale-while-revalidate=300');
  return response;
}
