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
import { successCompat, error, withApiHandler } from '@/lib/api/response';
import { paymentRateLimit } from '@/lib/api/rate-limit-middleware';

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

async function handleGet(request: NextRequest, _requestId: string) {
  const storeId = resolveTargetStoreId(request);
  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') || 'ALL';
  const status = searchParams.get('status') || 'ALL';
  const search = searchParams.get('search') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';

  const data = await getStoreWalletSummary(storeId, { type, status, search, from, to });
  return successCompat(data, { requestId: _requestId });
}

async function handlePost(request: NextRequest, _requestId: string) {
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
    return successCompat({
      payout: result.payout,
      duplicate: result.duplicate,
      ...updated,
    }, { requestId: _requestId });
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
    return successCompat({
      account,
      ...updated,
    }, { requestId: _requestId });
  }

  if (action === 'set_default_account') {
    if (!body.accountId) {
      return error('VALIDATION_ERROR', 'accountId is required', 400);
    }
    setDefaultPayoutAccount(storeId, String(body.accountId));
    const updated = await getStoreWalletSummary(storeId);
    return successCompat(updated, { requestId: _requestId });
  }

  if (action === 'delete_account') {
    if (!body.accountId) {
      return error('VALIDATION_ERROR', 'accountId is required', 400);
    }
    deletePayoutAccount(storeId, String(body.accountId));
    const updated = await getStoreWalletSummary(storeId);
    return successCompat(updated, { requestId: _requestId });
  }

  if (action === 'update_settings') {
    updatePayoutSettings(storeId, {
      cadence: body.cadence,
      minPayoutInr: body.minPayoutInr !== undefined ? Number(body.minPayoutInr) : undefined,
      autoPayoutEnabled: body.autoPayoutEnabled,
      gstin: body.gstin,
    });
    const updated = await getStoreWalletSummary(storeId);
    return successCompat(updated, { requestId: _requestId });
  }

  return error('VALIDATION_ERROR', 'Unsupported wallet action', 400);
}

export const GET = withApiHandler(handleGet);
export const POST = paymentRateLimit(withApiHandler(handlePost));
