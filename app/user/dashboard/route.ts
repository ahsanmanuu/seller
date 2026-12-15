import { renderStitchHtml } from '@/lib/stitch-renderer';

export const dynamic = 'force-dynamic';

export async function GET() {
  return renderStitchHtml('user_dashboard.html', true);
}

