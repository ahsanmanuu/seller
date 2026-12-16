import { renderStitchHtml } from '@/lib/stitch-renderer';

// Registered stores directory - can be cached for 1 hour (ISR)
export const revalidate = 3600;

export async function GET() {
  return renderStitchHtml('registered_stores.html', true);
}

