import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import {
  BUCKET_ADMIN,
  BUCKET_ASSETS,
  BUCKET_DOCUMENTS,
  BUCKET_KYC,
  BUCKET_PRODUCTS,
  BUCKET_USER_AVATARS,
  isSupabaseConfigured,
  supabaseAdmin,
} from '@/lib/storage/supabase-storage';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { resolveAdminSession } from '@/lib/auth/admin-auth';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { isTenantMatch } from '@/lib/security/tenant';
import { validatePathSafety } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

const ALLOWED_BUCKETS = new Set([
  BUCKET_ASSETS,
  BUCKET_PRODUCTS,
  BUCKET_DOCUMENTS,
  BUCKET_USER_AVATARS,
  BUCKET_KYC,
  BUCKET_ADMIN,
]);

export async function GET(request: NextRequest) {
  // Ensure local data is hydrated from Supabase after Render sleep/restart
  try { await ensureHydratedFromSupabase(false); } catch {}

  const { searchParams } = new URL(request.url);
  const bucket = String(searchParams.get('bucket') || '').trim();
  const objectPath = String(searchParams.get('path') || '').replace(/^\/+/, '').trim();
  const download = searchParams.get('download') === '1';

  if (!bucket || !objectPath || objectPath.includes('..') || !ALLOWED_BUCKETS.has(bucket)) {
    return NextResponse.json({ success: false, error: 'Invalid bucket or object path' }, { status: 400 });
  }

  // Enforce strict tenant & role authorization on private buckets
  if (bucket === BUCKET_ADMIN || bucket === BUCKET_KYC || bucket === BUCKET_DOCUMENTS) {
    const isAdmin = Boolean(resolveAdminSession(request));
    if (!isAdmin) {
      if (bucket === BUCKET_ADMIN) {
        return NextResponse.json({ success: false, error: 'Forbidden: SuperAdmin access required.' }, { status: 403 });
      }
      const pathStoreSeg = objectPath.split('/')[0] || '';
      const sellerStoreId = resolveAuthenticatedSellerStoreId(request);
      const isMatchingSeller = Boolean(sellerStoreId && pathStoreSeg && isTenantMatch(pathStoreSeg, sellerStoreId));
      if (bucket === BUCKET_KYC && !isMatchingSeller) {
        return NextResponse.json({ success: false, error: 'Forbidden: KYC document belongs to another store.' }, { status: 403 });
      }
      if (bucket === BUCKET_DOCUMENTS && !isMatchingSeller) {
        const bearer = String(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
        const buyerCookie = request.cookies.get('sovereign_buyer_session')?.value || '';
        const buyer = verifyBuyerToken(bearer || buyerCookie);
        if (!buyer) {
          return NextResponse.json({ success: false, error: 'Unauthorized: sign in to access this document.' }, { status: 401 });
        }
      }
    }
  }

  if (supabaseAdmin && isSupabaseConfigured()) {
    try {
      const { data, error } = await supabaseAdmin.storage.from(bucket).download(objectPath);
      if (!error && data) {
        const buf = Buffer.from(await data.arrayBuffer());
        const fileName = path.basename(objectPath);
        const ext = path.extname(fileName).toLowerCase();
        const contentType =
          ext === '.pdf'
            ? 'application/pdf'
            : ext === '.png'
              ? 'image/png'
              : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : ext === '.webp'
                  ? 'image/webp'
                  : ext === '.csv'
                    ? 'text/csv; charset=utf-8'
                    : ext === '.json'
                      ? 'application/json'
                      : 'application/octet-stream';
        return new NextResponse(buf, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'private, max-age=300',
            ...(download ? { 'Content-Disposition': `attachment; filename="${fileName}"` } : {}),
          },
        });
      }
    } catch {}
  }

  // Local disk fallback if Supabase is unreachable (strictly path-jailed)
  const localRoots = [
    path.resolve(process.cwd(), 'public', 'uploads'),
    path.resolve(process.cwd(), 'uploads'),
  ];
  for (const root of localRoots) {
    try {
      const candidate = validatePathSafety(root, path.join(root, objectPath));
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const buf = fs.readFileSync(candidate);
        return new NextResponse(buf, {
          status: 200,
          headers: {
            'Content-Type': candidate.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream',
            'Cache-Control': 'private, max-age=300',
          },
        });
      }
    } catch {}
  }

  return NextResponse.json({ success: false, error: 'File not found' }, { status: 404 });
}
