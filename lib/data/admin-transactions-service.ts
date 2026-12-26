import { listAllKycRecords, computeDaysRemaining, type StoreKycRecord } from './kyc-service';
import { ordersService } from './orders';
import { normalizeOrderTotalPaise } from './admin-overview-service';
import {
  isPlanSubscriptionWalletTxn,
  listMergedWalletAdjustmentsForAdmin,
  listSellerPayoutRequests,
  listDefaultPayoutAccounts,
  type PayoutRecord,
  type WalletTransaction,
  type PayoutAccount,
} from './wallet-service';
import { getTenantStoreAliases } from '../security/tenant';

// Additive read-only SuperAdmin transactions aggregation. Reuses the existing
// orders / KYC-membership / seller-payout / wallet-adjustment pipelines;
// settlement actions keep flowing through POST /api/admin/wallet-payouts.

export interface AdminTransactionRow {
  txnId: string;
  entryType?: 'ORDER' | 'PLAN_SUBSCRIPTION';
  orderNumber: string;
  orderId: string;
  storeId: string;
  slug: string;
  storeName: string;
  location: string;
  owner: { name: string; phone: string; email: string };
  membership: { type: string; label: string; start: string | null; expiry: string | null; remainingDays: number | null; status: string };
  payment: { amountPaise: number; status: string; method: string; date: string; buyerName: string; buyerEmail: string; buyerPhone: string };
  refund: { amountPaise: number; status: string; txnId: string; date: string; destination: string } | null;
  cancelStatus: string;
  bankSettle: { status: string; amountInr: number; method: string; destination: string; utr: string; settledAt: string; payoutId: string; canSettle: boolean };
  createdAt: string;
}

const DAY = 86400000;

export function buildAdminTransactions(input: {
  orders: any[];
  kycs: StoreKycRecord[];
  payouts: Array<PayoutRecord & { storeId: string }>;
  adjustments: Array<WalletTransaction & { storeId: string }>;
  defaultAccounts: Record<string, PayoutAccount>;
  days?: number;
  now?: Date;
}) {
  const now = input.now || new Date();
  const nowMs = now.getTime();
  const days = Math.max(1, Math.min(365, Number(input.days || 30) || 30));
  const fromMs = days >= 365 ? 0 : nowMs - days * DAY;

  const kycByAlias = new Map<string, StoreKycRecord>();
  for (const k of input.kycs) for (const a of getTenantStoreAliases(k.storeId)) kycByAlias.set(a.toLowerCase(), k);

  const latestPayoutByStore = new Map<string, PayoutRecord & { storeId: string }>();
  for (const p of input.payouts) {
    const key = String(p.storeId || '').toLowerCase();
    const cur = latestPayoutByStore.get(key);
    if (!cur || new Date(p.requestedAt).getTime() > new Date(cur.requestedAt).getTime()) latestPayoutByStore.set(key, p);
  }
  const refundByOrder = new Map<string, WalletTransaction & { storeId: string }>();
  for (const t of input.adjustments) {
    if (t.type !== 'REFUND') continue;
    const key = String(t.orderId || t.referenceId || '').toLowerCase();
    if (key && !refundByOrder.has(key)) refundByOrder.set(key, t);
  }
  const accountFor = (storeId: string) => {
    for (const a of getTenantStoreAliases(storeId)) {
      const hit = input.defaultAccounts[a] || input.defaultAccounts[a.toLowerCase()];
      if (hit) return hit;
    }
    return undefined;
  };
  const destOf = (acc?: PayoutAccount) =>
    acc ? (acc.type === 'UPI' ? acc.upiId || acc.label : [acc.bankName, acc.accountNumberMasked, acc.ifsc].filter(Boolean).join(' • ') || acc.label) : '';

  const rows: AdminTransactionRow[] = [];
  for (const o of input.orders) {
    const t = new Date(o.createdAt || '').getTime();
    if (Number.isFinite(t) && t < fromMs) continue;
    const storeId = String(o.storeId || '');
    const kyc = getTenantStoreAliases(storeId).map((a) => kycByAlias.get(a.toLowerCase())).find(Boolean) as StoreKycRecord | undefined;
    const loc = (kyc?.locations || []).find((l) => l.city || l.state);
    const payout = getTenantStoreAliases(storeId).map((a) => latestPayoutByStore.get(a.toLowerCase())).find(Boolean);
    const refundTxn = refundByOrder.get(String(o.id || '').toLowerCase()) || refundByOrder.get(String(o.orderNumber || '').toLowerCase());
    const payStatus = String(o.paymentStatus || 'pending').toLowerCase();
    const acc = accountFor(storeId);
    rows.push({
      txnId: String(o.id || o.orderNumber || ''),
      orderNumber: String(o.orderNumber || o.id || ''),
      orderId: String(o.id || ''),
      storeId,
      slug: kyc?.storeId || storeId,
      storeName: kyc?.storeName || storeId || 'Unknown store',
      location: loc ? [loc.city, loc.state].filter(Boolean).join(', ') : '',
      owner: { name: kyc?.owner?.fullName || '', phone: kyc?.owner?.phone || '', email: kyc?.owner?.email || '' },
      membership: {
        type: String(kyc?.membership?.planType || ''),
        label: String(kyc?.membership?.planLabel || ''),
        start: kyc?.membership?.startedAt || null,
        expiry: kyc?.membership?.expiresAt || null,
        remainingDays: kyc?.membership ? computeDaysRemaining(kyc.membership.expiresAt, now) : null,
        status: String(kyc?.membership?.status || ''),
      },
      payment: {
        amountPaise: normalizeOrderTotalPaise(o),
        status: payStatus,
        method: String(refundTxn?.paymentMethod || ''),
        date: String(o.createdAt || ''),
        buyerName: String(o.customerName || ''),
        buyerEmail: String(o.email || ''),
        buyerPhone: String(o.phone || (o.shippingAddress && typeof o.shippingAddress === 'object' ? o.shippingAddress.phone : '') || ''),
      },
      refund: payStatus === 'refunded' || refundTxn
        ? {
            amountPaise: refundTxn ? Math.round(Number(refundTxn.grossInr || 0) * 100) : normalizeOrderTotalPaise(o),
            status: refundTxn ? refundTxn.status : 'REFUNDED',
            txnId: refundTxn?.referenceId || refundTxn?.id || '',
            date: refundTxn?.createdAt || String(o.updatedAt || o.createdAt || ''),
            destination: destOf(acc),
          }
        : null,
      cancelStatus: String(o.status || '').toLowerCase() === 'cancelled' ? 'Cancelled' : String(o.fulfillmentStatus || o.status || ''),
      bankSettle: payout
        ? {
            status: payout.status,
            amountInr: payout.netAmountInr,
            method: payout.method,
            destination: payout.destinationLabel || destOf(acc),
            utr: payout.utr || '',
            settledAt: payout.settledAt || '',
            payoutId: payout.id,
            canSettle: payout.status === 'PROCESSING',
          }
        : { status: 'NO_PAYOUT', amountInr: 0, method: '', destination: destOf(acc), utr: '', settledAt: '', payoutId: '', canSettle: false },
      createdAt: String(o.createdAt || ''),
    });
  }

  for (const t of input.adjustments) {
    if (!isPlanSubscriptionWalletTxn(t)) continue;
    const ts = new Date(t.createdAt || '').getTime();
    if (Number.isFinite(ts) && ts < fromMs) continue;
    const storeId = String(t.storeId || '');
    const kyc = getTenantStoreAliases(storeId).map((a) => kycByAlias.get(a.toLowerCase())).find(Boolean) as StoreKycRecord | undefined;
    const loc = (kyc?.locations || []).find((l) => l.city || l.state);
    const acc = accountFor(storeId);
    const amountPaise = Math.round(Number(t.grossInr || 0) * 100);
    rows.push({
      txnId: String(t.id || t.referenceId || ''),
      entryType: 'PLAN_SUBSCRIPTION',
      orderNumber: String(t.referenceId || t.id || ''),
      orderId: String(t.id || ''),
      storeId,
      slug: kyc?.storeId || storeId,
      storeName: kyc?.storeName || storeId || 'Unknown store',
      location: loc ? [loc.city, loc.state].filter(Boolean).join(', ') : '',
      owner: { name: kyc?.owner?.fullName || '', phone: kyc?.owner?.phone || '', email: kyc?.owner?.email || '' },
      membership: {
        type: String(kyc?.membership?.planType || ''),
        label: String(kyc?.membership?.planLabel || t.title || ''),
        start: kyc?.membership?.startedAt || t.createdAt || null,
        expiry: kyc?.membership?.expiresAt || null,
        remainingDays: kyc?.membership ? computeDaysRemaining(kyc.membership.expiresAt, now) : null,
        status: String(kyc?.membership?.status || 'ACTIVE'),
      },
      payment: {
        amountPaise,
        status: 'paid',
        method: String(t.paymentMethod || 'Plan Subscription'),
        date: String(t.createdAt || ''),
        buyerName: kyc?.owner?.fullName || kyc?.storeName || storeId,
        buyerEmail: kyc?.owner?.email || '',
        buyerPhone: kyc?.owner?.phone || '',
      },
      refund: null,
      cancelStatus: 'Plan Active',
      bankSettle: {
        status: 'COMPLETED',
        amountInr: Number(t.netInr || t.grossInr || 0),
        method: String(t.paymentMethod || 'Plan Subscription'),
        destination: 'SellerHub Platform Wallet',
        utr: String(t.utr || t.referenceId || ''),
        settledAt: String(t.createdAt || ''),
        payoutId: '',
        canSettle: false,
      },
      createdAt: String(t.createdAt || ''),
    });
  }
  rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const bucketCount = Math.min(31, days);
  const series = Array.from({ length: bucketCount }, (_, i) => ({
    label: new Date(nowMs - (bucketCount - 1 - i) * DAY).toISOString().slice(0, 10),
    paidPaise: 0,
    refundPaise: 0,
    settledPaise: 0,
    orders: 0,
  }));
  const bucketOf = (iso: string) => {
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return -1;
    return Math.min(bucketCount - 1, Math.max(0, Math.floor((t - (nowMs - bucketCount * DAY)) / DAY)));
  };
  for (const r of rows) {
    const b = bucketOf(r.createdAt);
    if (b < 0) continue;
    series[b].orders += 1;
    if (r.payment.status === 'paid' || r.payment.status === 'refunded') series[b].paidPaise += r.payment.amountPaise;
    if (r.refund) series[b].refundPaise += r.refund.amountPaise;
    if (r.bankSettle.status === 'COMPLETED' && r.bankSettle.settledAt) {
      const sb = bucketOf(r.bankSettle.settledAt);
      if (sb >= 0) series[sb].settledPaise += Math.round(r.bankSettle.amountInr * 100);
    }
  }

  const count = (f: (r: AdminTransactionRow) => boolean) => rows.filter(f).length;
  return {
    generatedAt: now.toISOString(),
    rangeDays: days,
    stats: {
      transactions: rows.length,
      paidPaise: rows.filter((r) => r.payment.status === 'paid' || r.payment.status === 'refunded').reduce((s, r) => s + r.payment.amountPaise, 0),
      pendingPayments: count((r) => r.payment.status === 'pending'),
      failedPayments: count((r) => r.payment.status === 'failed'),
      refunds: count((r) => Boolean(r.refund)),
      refundPaise: rows.reduce((s, r) => s + (r.refund ? r.refund.amountPaise : 0), 0),
      cancelled: count((r) => r.cancelStatus === 'Cancelled'),
      settledPaise: Math.round(input.payouts.filter((p) => p.status === 'COMPLETED').reduce((s, p) => s + Number(p.netAmountInr || 0), 0) * 100),
      pendingSettle: input.payouts.filter((p) => p.status === 'PROCESSING').length,
      stores: new Set(rows.map((r) => r.storeId.toLowerCase())).size,
    },
    series,
    rows,
  };
}

let cache: { at: number; key: string; data: ReturnType<typeof buildAdminTransactions> } | null = null;

export function invalidateAdminTransactionsCache(): void {
  cache = null;
}

export async function getAdminTransactions(days = 30) {
  const key = String(days);
  if (cache && cache.key === key && Date.now() - cache.at < 35000) return cache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [rawOrders, rawKycs, payouts, adjustments, defaultAccounts] = await Promise.all([
    safe(() => ordersService.list(), [] as any[]),
    safe(() => listAllKycRecords(), [] as StoreKycRecord[]),
    safe(() => listSellerPayoutRequests(), [] as Array<PayoutRecord & { storeId: string }>),
    safe(() => listMergedWalletAdjustmentsForAdmin(), [] as Array<WalletTransaction & { storeId: string }>),
    safe(() => listDefaultPayoutAccounts(), {} as Record<string, PayoutAccount>),
  ]);
  const { isEphemeralAdminTestRecord } = await import('./admin-overview-service');
  const orders = rawOrders.filter(
    (o: any) =>
      !isEphemeralAdminTestRecord(o?.storeId) &&
      !isEphemeralAdminTestRecord(o?.id) &&
      !isEphemeralAdminTestRecord(o?.orderNumber) &&
      !isEphemeralAdminTestRecord(o?.email)
  );
  const kycs = rawKycs.filter(
    (k) => !isEphemeralAdminTestRecord(k?.storeId) && !isEphemeralAdminTestRecord(k?.owner?.email)
  );
  const data = buildAdminTransactions({ orders, kycs, payouts, adjustments, defaultAccounts, days });
  cache = { at: Date.now(), key, data };
  return data;
}
