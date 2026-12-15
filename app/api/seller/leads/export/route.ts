import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { getLeadGenerationHub, buildLeadsCsv, buildLeadsXlsxBuffer, buildLeadsPdfBuffer } from '@/lib/data/lead-generation-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = resolveAuthenticatedSellerStoreId(request);
    const rawStore = cookieStore || extractStoreIdFromRequest(request) || 'artisancrafts';
    const storeId = normalizeTenantStoreId(rawStore, 'artisancrafts');
    const sp = request.nextUrl.searchParams;
    const format = (sp.get('format') || 'csv').toLowerCase();
    const hub = await getLeadGenerationHub(storeId, {
      status: sp.get('status') || 'all',
      source: sp.get('source') || 'all',
      search: sp.get('search') || '',
      date: sp.get('date') || '',
    });

    if (format === 'xlsx') {
      return new NextResponse(new Uint8Array(buildLeadsXlsxBuffer(hub)), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="leads-${storeId}.xlsx"`,
        },
      });
    }
    if (format === 'pdf') {
      return new NextResponse(new Uint8Array(buildLeadsPdfBuffer(hub)), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="leads-${storeId}.pdf"`,
        },
      });
    }
    return new NextResponse(buildLeadsCsv(hub), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="leads-${storeId}.csv"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Export failed' }, { status: 500 });
  }
}
