import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  getAiAgentsHub,
  buildAiAgentsCsv,
  buildAiAgentsXlsxBuffer,
  buildAiAgentsPdfBuffer,
} from '@/lib/data/ai-agents-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const rawStore = extractStoreIdFromRequest(request) || resolveAuthenticatedSellerStoreId(request) || 'artisancrafts';
    const storeId = normalizeTenantStoreId(rawStore, 'artisancrafts');
    const format = (request.nextUrl.searchParams.get('format') || 'csv').toLowerCase();
    const hub = await getAiAgentsHub(storeId);

    if (format === 'xlsx') {
      const buf = buildAiAgentsXlsxBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="ai-agents-${storeId}.xlsx"`,
        },
      });
    }

    if (format === 'pdf') {
      const buf = buildAiAgentsPdfBuffer(hub);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="ai-agents-${storeId}.pdf"`,
        },
      });
    }

    const csv = buildAiAgentsCsv(hub);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="ai-agents-${storeId}.csv"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Export failed' }, { status: 500 });
  }
}
