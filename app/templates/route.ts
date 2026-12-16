import { renderStitchHtml } from '@/lib/stitch-renderer';

// Themes showcase - can be cached for 1 hour (ISR)
export const revalidate = 3600;

export async function GET() {
  return renderStitchHtml('themes_showcase.html', true);
}

