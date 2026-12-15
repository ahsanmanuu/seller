import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  getPrivacySettings,
  updatePrivacySettings,
  countConsentRecords,
} from '@/lib/data/privacy-settings-service';

export const dynamic = 'force-dynamic';

const adminGate = requireAdminApiGate;

// GET /api/admin/privacy-settings — SuperAdmin console reads/writes the
// universal privacy & consent config applied on every storefront.
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  return NextResponse.json({
    success: true,
    settings: getPrivacySettings(),
    consentRecordsCount: countConsentRecords(),
  });
}

export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const settings = updatePrivacySettings(body?.settings || body || {});
    return NextResponse.json({ success: true, settings });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update privacy settings' },
      { status: 500 }
    );
  }
}
