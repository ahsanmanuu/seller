import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  buildDomainCsv,
  buildDomainPdfBuffer,
  buildDomainXlsxBuffer,
  getDomainHub,
} from '@/lib/data/domain-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest): string {
  const explicit = extractStoreIdFromRequest(request);
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return normalizeTenantStoreId(cookieStore);
  }
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const format = (request.nextUrl.searchParams.get('format') || 'csv').toLowerCase();
    const hub = await getDomainHub(storeId);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'xlsx') {
      const buf = buildDomainXlsxBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="domain-config-${storeId}-${dateStamp}.xlsx"`,
        },
      });
    }

    if (format === 'pdf') {
      const buf = buildDomainPdfBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="domain-config-${storeId}-${dateStamp}.pdf"`,
        },
      });
    }

    const csv = buildDomainCsv(hub);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="domain-config-${storeId}-${dateStamp}.csv"`,
      },
    });
  } catch (err: any) {
    console.error('[GET /api/seller/domain/export] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Domain export failed' },
      { status: 500 }
    );
  }
}
