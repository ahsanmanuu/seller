import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const DESIGNS_DIR = path.join(process.cwd(), 'stitch-designs');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
};

export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  const segments = params.path || [];
  const safePath = path.normalize(segments.join('/')).replace(/^(\.\.[\/\\])+/, '');
  const filePath = path.join(DESIGNS_DIR, safePath);

  // Prevent path traversal
  if (!filePath.startsWith(DESIGNS_DIR)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    return new NextResponse('Asset Not Found', { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const fileBuffer = fs.readFileSync(filePath);
  const isMutableTextAsset = ['.html', '.js', '.mjs', '.css', '.json'].includes(ext);

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': isMutableTextAsset
        ? 'public, max-age=0, must-revalidate'
        : 'public, max-age=31536000, immutable',
    },
  });
}

