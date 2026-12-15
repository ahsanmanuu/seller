import { renderStitchHtml } from '@/lib/stitch-renderer';

export const dynamic = 'force-dynamic';

export async function GET() {
  return renderStitchHtml('product_detail_page.html', true);
}

