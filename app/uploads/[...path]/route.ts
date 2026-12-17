import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { fetchUploadAssetFromCloud } from '@/lib/storage/supabase-storage';

export const dynamic = 'force-dynamic';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
const LEGACY_UPLOADS_DIR = path.join(process.cwd(), 'uploads');

const MIME_TYPES: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.pdf': 'application/pdf',
  '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};

// Serves runtime-uploaded media from public/uploads, with automatic Supabase Storage
// rehydration if local ephemeral disk was cleared (e.g. after Render sleep/restart).
export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  const segments = params.path || [];
  const safePath = path.normalize(segments.join('/')).replace(/^(\.\.[\/\\])+/, '');
  const primaryPath = path.join(UPLOADS_DIR, safePath);
  const legacyPath = path.join(LEGACY_UPLOADS_DIR, safePath);

  if (!primaryPath.startsWith(UPLOADS_DIR) || !legacyPath.startsWith(LEGACY_UPLOADS_DIR)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const filePath =
    fs.existsSync(primaryPath) && !fs.statSync(primaryPath).isDirectory()
      ? primaryPath
      : fs.existsSync(legacyPath) && !fs.statSync(legacyPath).isDirectory()
        ? legacyPath
        : '';

  const ext = path.extname(safePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  if (filePath) {
    const fileBuffer = fs.readFileSync(filePath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  // Rehydrate from Supabase Storage on ephemeral disk miss
  const cloudBuffer = await fetchUploadAssetFromCloud(safePath.replace(/\\/g, '/'));
  if (cloudBuffer) {
    return new NextResponse(new Uint8Array(cloudBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  return new NextResponse('Asset Not Found', { status: 404 });
}
