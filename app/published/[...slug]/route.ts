import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { validatePathSafety } from '@/lib/security/sanitize';
import { fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';
import { safeExternalRedirect } from '@/lib/branding/safe-redirect';

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> | { slug: string[] } }
) {
  try {
    const resolved = await Promise.resolve(params);
    const slugParts = resolved.slug || [];
    if (slugParts.length === 0) {
      return new NextResponse('Store Not Found', { status: 404 });
    }

    const baseDir = path.resolve(process.cwd(), 'published');
    let targetRelative = path.join(...slugParts);

    // Redirect bare `/published/<slug>` (no trailing file) to `/published/<slug>/index.html`
    // so relative CSS/JS/asset URLs and HTML MIME types resolve identically on local disk and Render cloud storage.
    if (slugParts.length === 1 && !path.extname(slugParts[0])) {
      const targetUrl = new URL(`/published/${slugParts[0]}/index.html`, 'http://localhost');
      request.nextUrl.searchParams.forEach((val, key) => {
        targetUrl.searchParams.set(key, val);
      });
      return safeExternalRedirect(`${targetUrl.pathname}${targetUrl.search}`, request, 307);
    }

    // If the path points to a directory (e.g. /published/artisancrafts), append index.html
    const candidatePath = path.join(baseDir, targetRelative);
    let resolvedFilePath = candidatePath;

    if (fs.existsSync(candidatePath) && fs.statSync(candidatePath).isDirectory()) {
      resolvedFilePath = path.join(candidatePath, 'index.html');
      targetRelative = path.join(targetRelative, 'index.html');
    }

    // Path Traversal Security Protection
    validatePathSafety(baseDir, resolvedFilePath);

    const relInsideStore = slugParts.slice(1).join('/') || 'index.html';
    const ext = (path.extname(resolvedFilePath) || path.extname(relInsideStore) || '.html').toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    let fileBuffer: Buffer | null = null;

    if (fs.existsSync(resolvedFilePath) && !fs.statSync(resolvedFilePath).isDirectory()) {
      fileBuffer = fs.readFileSync(resolvedFilePath);
    } else if (slugParts.length >= 1) {
      const storeSlug = slugParts[0];
      fileBuffer = await fetchPublishedArtifactFromCloud(storeSlug, relInsideStore);
    }

    if (!fileBuffer) {
      return new NextResponse(`File not found: ${targetRelative}`, { status: 404 });
    }

    // Universally apply the admin-controlled privacy/consent runtime to
    // already-published stores without republishing their files. The
    // script reads /api/compliance/consent at runtime, so SuperAdmin
    // changes take effect store-wide immediately.
    if (ext === '.html') {
      const html = fileBuffer.toString('utf-8');
      if (!html.includes('cookie-consent.js')) {
        const snippet = '<script src="/static/cookie-consent.js" defer></script>\n</body>';
        const injected = html.includes('</body>') ? html.replace(/<\/body>/i, snippet) : html + snippet;
        fileBuffer = Buffer.from(injected, 'utf-8');
      }
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
      },
    });
  } catch (err: any) {
    return new NextResponse(`Access Denied: ${err.message}`, { status: 403 });
  }
}
