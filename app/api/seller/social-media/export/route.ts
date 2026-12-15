import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  buildSocialMediaCsv,
  buildSocialMediaPdfBuffer,
  buildSocialMediaXlsxBuffer,
  getSocialMediaHub,
} from '@/lib/data/social-media-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest): string {
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return normalizeTenantStoreId(cookieStore);
  }
  const explicit = extractStoreIdFromRequest(request);
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const sp = request.nextUrl.searchParams;
    const format = (sp.get('format') || 'csv').toLowerCase();
    const hub = await getSocialMediaHub(storeId, {
      platform: sp.get('platform') || 'all',
      status: sp.get('status') || 'all',
      search: sp.get('search') || '',
    });
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'json') {
      return new NextResponse(JSON.stringify(hub.state.posts, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="social-posts-${storeId}-${dateStamp}.json"`,
        },
      });
    }

    if (format === 'xlsx') {
      const buf = buildSocialMediaXlsxBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="social-report-${storeId}-${dateStamp}.xlsx"`,
        },
      });
    }

    if (format === 'pdf') {
      const buf = buildSocialMediaPdfBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="social-report-${storeId}-${dateStamp}.pdf"`,
        },
      });
    }

    const csv = buildSocialMediaCsv(hub);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="social-report-${storeId}-${dateStamp}.csv"`,
      },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/social-media/export] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Social media export failed' },
      { status: 500 }
    );
  }
}
