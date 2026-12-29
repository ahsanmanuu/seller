import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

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

const COMPRESSIBLE_EXTS = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg']);
const MUTABLE_TEXT_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json']);
const MAX_CACHE_FILE_BYTES = 4 * 1024 * 1024;
const MAX_STATIC_CACHE_ENTRIES = 120;

interface StaticCacheEntry {
  etag: string;
  sig: string;
  raw: Buffer;
  gzip: Buffer | null;
  br: Buffer | null;
}

const STATIC_CACHE = new Map<string, StaticCacheEntry>();

function getCompressed(entry: StaticCacheEntry, encoding: 'br' | 'gzip'): Buffer {
  if (encoding === 'br') {
    if (!entry.br) {
      entry.br = zlib.brotliCompressSync(entry.raw, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
          [zlib.constants.BROTLI_PARAM_SIZE_HINT]: entry.raw.length,
        },
      });
    }
    return entry.br;
  }
  if (!entry.gzip) {
    entry.gzip = zlib.gzipSync(entry.raw, { level: 6 });
  }
  return entry.gzip;
}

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

  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
    if (stat.isDirectory()) return new NextResponse('Asset Not Found', { status: 404 });
  } catch {
    return new NextResponse('Asset Not Found', { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isMutableTextAsset = MUTABLE_TEXT_EXTS.has(ext);
  const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const cacheControl = isMutableTextAsset
    ? 'public, max-age=300, stale-while-revalidate=86400'
    : 'public, max-age=31536000, immutable';

  const inm = request.headers.get('if-none-match');
  if (inm && (inm === etag || inm === '*')) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        'ETag': etag,
        'Cache-Control': cacheControl,
        'Vary': 'Accept-Encoding',
      },
    });
  }

  const ae = (request.headers.get('accept-encoding') || '').toLowerCase();
  const wantedEnc: 'br' | 'gzip' | '' =
    COMPRESSIBLE_EXTS.has(ext) && stat.size > 1024
      ? ae.includes('br')
        ? 'br'
        : ae.includes('gzip')
          ? 'gzip'
          : ''
      : '';

  const resHeaders: Record<string, string> = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    'ETag': etag,
    'Vary': 'Accept-Encoding',
  };

  if (stat.size <= MAX_CACHE_FILE_BYTES) {
    const sig = `${stat.size}-${stat.mtimeMs}`;
    let entry = STATIC_CACHE.get(filePath);
    if (!entry || entry.sig !== sig) {
      entry = { etag, sig, raw: fs.readFileSync(filePath), gzip: null, br: null };
      if (STATIC_CACHE.size >= MAX_STATIC_CACHE_ENTRIES) {
        const firstKey = STATIC_CACHE.keys().next().value;
        if (firstKey) STATIC_CACHE.delete(firstKey);
      }
      STATIC_CACHE.set(filePath, entry);
    }
    const body = wantedEnc ? getCompressed(entry, wantedEnc) : entry.raw;
    if (wantedEnc) resHeaders['Content-Encoding'] = wantedEnc;
    return new NextResponse(new Uint8Array(body), { status: 200, headers: resHeaders });
  }

  const rawBuffer = fs.readFileSync(filePath);
  return new NextResponse(new Uint8Array(rawBuffer), { status: 200, headers: resHeaders });
}

