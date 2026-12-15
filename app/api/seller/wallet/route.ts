import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  deletePayoutAccount,
  getStoreWalletSummary,
  requestWalletPayout,
  savePayoutAccount,
  setDefaultPayoutAccount,
  updatePayoutSettings,
} from '@/lib/data/wallet-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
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
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'ALL';
    const status = searchParams.get('status') || 'ALL';
    const search = searchParams.get('search') || '';
    const from = searchParams.get('from') || '';
    const to = searchParams.get('to') || '';

    const data = await getStoreWalletSummary(storeId, { type, status, search, from, to });
    return NextResponse.json({
      success: true,
      ...data,
    });
  } catch (err: any) {
    console.error('[GET /api/seller/wallet] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load wallet ledger' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || '').trim();

    if (action === 'request_payout') {
      const result = await requestWalletPayout(storeId, {
        amountInr: Number(body.amountInr || 0),
        accountId: body.accountId,
        idempotencyKey: body.idempotencyKey,
        notes: body.notes,
      });
      const updated = await getStoreWalletSummary(storeId);
      return NextResponse.json({
        success: true,
        payout: result.payout,
        duplicate: result.duplicate,
        ...updated,
      });
    }

    if (action === 'add_account') {
      const account = savePayoutAccount(storeId, {
        type: body.type === 'BANK' ? 'BANK' : 'UPI',
        upiId: body.upiId,
        accountHolder: body.accountHolder,
        bankName: body.bankName,
        accountNumber: body.accountNumber,
        ifsc: body.ifsc,
        makeDefault: body.makeDefault === true,
      });
      const updated = await getStoreWalletSummary(storeId);
      return NextResponse.json({
        success: true,
        account,
        ...updated,
      });
    }

    if (action === 'set_default_account') {
      if (!body.accountId) {
        return NextResponse.json({ success: false, error: 'accountId is required' }, { status: 400 });
      }
      setDefaultPayoutAccount(storeId, String(body.accountId));
      const updated = await getStoreWalletSummary(storeId);
      return NextResponse.json({ success: true, ...updated });
    }

    if (action === 'delete_account') {
      if (!body.accountId) {
        return NextResponse.json({ success: false, error: 'accountId is required' }, { status: 400 });
      }
      deletePayoutAccount(storeId, String(body.accountId));
      const updated = await getStoreWalletSummary(storeId);
      return NextResponse.json({ success: true, ...updated });
    }

    if (action === 'update_settings') {
      updatePayoutSettings(storeId, {
        cadence: body.cadence,
        minPayoutInr: body.minPayoutInr !== undefined ? Number(body.minPayoutInr) : undefined,
        autoPayoutEnabled: body.autoPayoutEnabled,
        gstin: body.gstin,
      });
      const updated = await getStoreWalletSummary(storeId);
      return NextResponse.json({ success: true, ...updated });
    }

    return NextResponse.json({ success: false, error: 'Unsupported wallet action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/wallet] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Wallet operation failed' },
      { status: 400 }
    );
  }
}
