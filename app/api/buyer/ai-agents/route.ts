import { NextRequest, NextResponse } from 'next/server';
import { getBuyerStorefrontAiConfig } from '@/lib/data/ai-agents-service';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts');
    const config = getBuyerStorefrontAiConfig(storeId);
    return NextResponse.json({ success: true, ...config });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load buyer AI assistant config' },
      { status: 500 }
    );
  }
}
