import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  adminVerifyBankSettings,
  getStoreKyc,
  listAllKycRecords,
  reviewKyc,
  updateStoreLocation,
  updateStoreMembership,
} from '@/lib/data/kyc-service';

export const dynamic = 'force-dynamic';

const adminGate = requireAdminApiGate;

// GET /api/admin/kyc — all stores' KYC summaries (SuperAdmin review desk).
// GET /api/admin/kyc?storeId= — full KYC record for one store.
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  const storeId = String(request.nextUrl.searchParams.get('storeId') || '').trim();
  if (storeId) {
    const kyc = await getStoreKyc(storeId);
    return NextResponse.json({ success: true, kyc }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const all = await listAllKycRecords();
  const kycs = all.map((k) => ({
    storeId: k.storeId,
    storeName: k.storeName,
    verificationStatus: k.verificationStatus,
    readinessScore: k.readinessScore,
    submittedAt: k.submittedAt || null,
    updatedAt: k.updatedAt,
    reviewStatus: k.adminReview?.status || null,
    reviewNote: k.adminReview?.note || null,
    documentsCount: (k.documents || []).length,
    documents: (k.documents || []).map((d) => ({
      docType: d.docType,
      label: d.label,
      url: d.url,
      fileName: d.fileName,
      mimeType: d.mimeType,
      uploadedAt: d.uploadedAt,
    })),
    ownerName: k.owner?.fullName || '',
    ownerPhotoUrl: k.owner?.profilePhotoUrl || '',
    membershipTier: k.membership?.planType || 'PRO',
    membership: k.membership,
    locations: k.locations || [],
    bankMasked: k.bank?.accountNumberMasked || null,
    bankName: k.bank?.bankName || '',
    ifscCode: k.bank?.ifscCode || '',
    bankVerified: Boolean(k.bank?.verified),
    bankDetails: {
      accountHolderName: k.bank?.accountHolderName || '',
      bankName: k.bank?.bankName || '',
      branchName: k.bank?.branchName || '',
      accountNumberMasked: k.bank?.accountNumberMasked || '',
      ifscCode: k.bank?.ifscCode || '',
      accountType: k.bank?.accountType || 'CURRENT',
      upiId: k.bank?.upiId || '',
      settlementCycle: k.bank?.settlementCycle || 'DAILY_T1',
      autoSettlementEnabled: Boolean(k.bank?.autoSettlementEnabled),
      verified: Boolean(k.bank?.verified),
      verifiedAt: k.bank?.verifiedAt || null,
    },
  }));
  return NextResponse.json(
    { success: true, count: kycs.length, kycs },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

// POST /api/admin/kyc { storeId, decision: 'approve'|'reject', note? }
export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = String(body.storeId || '').trim();
    if (!storeId) {
      return NextResponse.json({ success: false, error: 'storeId is required' }, { status: 400 });
    }
    if (String(body.action || '') === 'verify_bank') {
      const kyc = await adminVerifyBankSettings(
        storeId,
        body.verified !== false,
        body.note ? String(body.note) : undefined
      );
      return NextResponse.json({ success: true, kyc });
    }
    if (String(body.action || '') === 'update_location') {
      const kyc = await updateStoreLocation(storeId, String(body.locationId || ''), body.location || body);
      return NextResponse.json({ success: true, kyc });
    }
    if (String(body.action || '') === 'update_membership') {
      const kyc = await updateStoreMembership(storeId, body.membership || body);
      return NextResponse.json({ success: true, kyc });
    }
    const decision = String(body.decision || '') === 'reject' ? 'reject' : 'approve';
    const kyc = await reviewKyc(storeId, decision as any, body.note ? String(body.note) : undefined, 'SellerHub Admin');
    return NextResponse.json({ success: true, kyc });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'KYC review failed' },
      { status: 400 }
    );
  }
}
