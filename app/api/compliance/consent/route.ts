import { NextRequest, NextResponse } from 'next/server';
import {
  getPrivacySettings,
  getConsentRecord,
  recordConsent,
} from '@/lib/data/privacy-settings-service';

export const dynamic = 'force-dynamic';

// GET /api/compliance/consent?storeId=..&email=..
// Public: returns the admin-controlled universal privacy config (applied
// silently by cookie-consent.js on landing/dashboard/published stores)
// plus the stored consent record for the email when provided.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const storeId = String(searchParams.get('storeId') || '');
  const email = String(searchParams.get('email') || '');
  const config = getPrivacySettings();
  const record = email ? getConsentRecord(storeId, email) : null;
  return NextResponse.json(
    {
      success: true,
      config,
      consent: record
        ? {
            marketingConsent: record.marketingConsent,
            analyticsConsent: record.analyticsConsent,
            necessaryConsent: record.necessaryConsent,
            policyVersion: record.policyVersion,
            updatedAt: record.updatedAt,
          }
        : null,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

// POST /api/compliance/consent — record a consent choice (same payload the
// shared cookie-consent script has always sent).
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const record = recordConsent({
      storeId: body?.storeId,
      email: body?.email,
      marketingConsent: body?.marketingConsent,
      analyticsConsent: body?.analyticsConsent,
      necessaryConsent: true,
      source: body?.source,
      policyVersion: body?.policyVersion,
    });
    return NextResponse.json(
      {
        success: true,
        consent: {
          id: record.id,
          storeId: record.storeId,
          marketingConsent: record.marketingConsent,
          analyticsConsent: record.analyticsConsent,
          necessaryConsent: record.necessaryConsent,
          policyVersion: record.policyVersion,
          createdAt: record.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to record consent' },
      { status: 500 }
    );
  }
}
