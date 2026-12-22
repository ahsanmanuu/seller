import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { ordersService, OrderData } from './orders';
import { settingsService } from './settings';
import { normalizeTenantStoreId } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { emitRealtimeEvent } from '../realtime/event-bus';

export type WalletTransactionType = 'ORDER_CREDIT' | 'PAYOUT' | 'REFUND' | 'FEE' | 'ADJUSTMENT' | 'PLAN_SUBSCRIPTION';
export type WalletTransactionStatus = 'SETTLED' | 'PENDING' | 'PROCESSING' | 'FAILED';

export interface WalletTransaction {
  id: string;
  referenceId: string;
  storeId: string;
  type: WalletTransactionType;
  direction: 'CREDIT' | 'DEBIT';
  status: WalletTransactionStatus;
  title: string;
  subtitle: string;
  customerOrBank: string;
  paymentMethod: string;
  grossInr: number;
  feeInr: number;
  taxInr: number;
  netInr: number;
  utr?: string;
  orderId?: string;
  createdAt: string;
}

export interface PayoutAccount {
  id: string;
  type: 'UPI' | 'BANK';
  label: string;
  upiId?: string;
  accountHolder?: string;
  bankName?: string;
  accountNumberMasked?: string;
  ifsc?: string;
  isDefault: boolean;
  verified: boolean;
  createdAt: string;
}

export interface PayoutRecord {
  id: string;
  referenceId: string;
  utr: string;
  amountInr: number;
  feeInr: number;
  netAmountInr: number;
  method: 'UPI' | 'BANK';
  destinationLabel: string;
  accountId: string;
  status: 'COMPLETED' | 'PROCESSING' | 'FAILED';
  idempotencyKey: string;
  requestedAt: string;
  settledAt?: string;
  notes?: string;
}

export interface PayoutSettings {
  cadence: 'INSTANT_UPI' | 'DAILY_T1' | 'WEEKLY';
  minPayoutInr: number;
  autoPayoutEnabled: boolean;
  gstin?: string;
}

export interface StoreWalletPersistedState {
  storeId: string;
  payoutAccounts: PayoutAccount[];
  payouts: PayoutRecord[];
  manualAdjustments: WalletTransaction[];
  payoutSettings: PayoutSettings;
  updatedAt: string;
}

export interface WalletBalanceSummary {
  availableBalanceInr: number;
  pendingClearanceInr: number;
  totalGrossSalesInr: number;
  totalSettledCreditsInr: number;
  totalWithdrawnInr: number;
  totalRefundsInr: number;
  totalFeesInr: number;
  platformCommissionRate: number;
  settledOrdersCount: number;
  pendingOrdersCount: number;
}

export interface MonthlyCashflowPoint {
  key: string;
  label: string;
  creditsInr: number;
  payoutsInr: number;
}

export interface StoreWalletResponse {
  storeId: string;
  storeName: string;
  balances: WalletBalanceSummary;
  transactions: WalletTransaction[];
  payoutAccounts: PayoutAccount[];
  payouts: PayoutRecord[];
  payoutSettings: PayoutSettings;
  monthlyCashflow: MonthlyCashflowPoint[];
  lastSyncedAt: string;
}

const WALLETS_FILE = path.resolve(process.cwd(), 'data', 'seller-wallets.json');

function readAllWallets(): Record<string, StoreWalletPersistedState> {
  try {
    if (!fs.existsSync(WALLETS_FILE)) return {};
    const raw = fs.readFileSync(WALLETS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllWallets(map: Record<string, StoreWalletPersistedState>): void {
  const dir = path.dirname(WALLETS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(WALLETS_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

function getOrCreateStoreWalletState(rawStoreId: string): StoreWalletPersistedState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllWallets();
  if (all[storeId]) {
    return all[storeId];
  }
  const initial: StoreWalletPersistedState = {
    storeId,
    payoutAccounts: [
      {
        id: `acc_upi_${storeId}`,
        type: 'UPI',
        label: `${storeId}@okaxis (Instant UPI)`,
        upiId: `${storeId}@okaxis`,
        accountHolder: storeId.replace(/[-_]+/g, ' ').toUpperCase(),
        isDefault: true,
        verified: true,
        createdAt: new Date().toISOString(),
      },
    ],
    payouts: [],
    manualAdjustments: [],
    payoutSettings: {
      cadence: 'DAILY_T1',
      minPayoutInr: 500,
      autoPayoutEnabled: true,
    },
    updatedAt: new Date().toISOString(),
  };
  all[storeId] = initial;
  writeAllWallets(all);
  void syncWalletStateToSupabase(initial);
  return initial;
}

// Durable mirror so payout accounts/payouts/settings survive Render restarts
// (local seller-wallets.json is ephemeral). Fire-and-forget; warn-only on failure.
async function syncWalletStateToSupabase(state: StoreWalletPersistedState): Promise<void> {
  try {
    if (!state?.storeId || process.env.VITEST) return;
    const { supabaseAdmin, isSupabaseConfigured } = await import('../storage/supabase-storage');
    if (!supabaseAdmin || !isSupabaseConfigured()) return;
    const { error } = await supabaseAdmin
      .from('seller_wallet_states')
      .upsert({ store_id: state.storeId, state, updated_at: new Date().toISOString() }, { onConflict: 'store_id' });
    if (error) console.warn('[WalletService] Supabase sync warning:', error.message);
  } catch (e: any) {
    console.warn('[WalletService] Supabase sync warning:', e?.message || e);
  }
}

function saveStoreWalletState(state: StoreWalletPersistedState): void {
  const all = readAllWallets();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllWallets(all);
  void syncWalletStateToSupabase(state);
  emitRealtimeEvent({ table: 'customer_wallets', eventType: 'UPDATE', storeId: state.storeId, recordId: state.storeId });
}

function buildLast6Months(now = new Date()): MonthlyCashflowPoint[] {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const points: MonthlyCashflowPoint[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    points.push({
      key: `${yyyy}-${mm}`,
      label: `${names[d.getMonth()]} ${String(yyyy).slice(-2)}`,
      creditsInr: 0,
      payoutsInr: 0,
    });
  }
  return points;
}

function toIsoString(val?: string | Date | null): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

function deriveOrderTransactions(storeId: string, orders: OrderData[]): WalletTransaction[] {
  const txns: WalletTransaction[] = [];

  for (const order of orders) {
    const gross = Math.max(0, Math.round(Number(order.total || 0)));
    const orderNum = order.orderNumber || order.id;
    const statusLower = String(order.status || '').toLowerCase();
    const payLower = String(order.paymentStatus || '').toLowerCase();
    const fulfillLower = String(order.fulfillmentStatus || '').toLowerCase();

    if (statusLower === 'cancelled' || payLower === 'refunded') {
      txns.push({
        id: `txn_ref_${order.id}`,
        referenceId: `REF-${orderNum}`,
        storeId,
        type: 'REFUND',
        direction: 'DEBIT',
        status: 'SETTLED',
        title: `Order Refund / Reversal (#${orderNum})`,
        subtitle: payLower === 'refunded' ? 'Customer refund processed' : 'Cancelled order reversal',
        customerOrBank: order.customerName || order.email || 'Customer',
        paymentMethod: payLower === 'refunded' ? 'UPI / Card Refund' : 'Cancelled',
        grossInr: gross,
        feeInr: 0,
        taxInr: 0,
        netInr: gross,
        orderId: order.id,
        createdAt: toIsoString(order.updatedAt || order.createdAt),
      });
      continue;
    }

    // 0% SellerHub Platform Commission
    const feeInr = 0;
    const netInr = Math.max(0, gross - feeInr);
    const isSettled =
      payLower === 'paid' ||
      fulfillLower === 'delivered' ||
      fulfillLower === 'shipped';

    txns.push({
      id: `txn_ord_${order.id}`,
      referenceId: `ORD-${orderNum}`,
      storeId,
      type: 'ORDER_CREDIT',
      direction: 'CREDIT',
      status: isSettled ? 'SETTLED' : 'PENDING',
      title: `Order Payment (#${orderNum})`,
      subtitle: isSettled ? 'Settled to Merchant Wallet (0% Commission)' : 'In-Transit / Awaiting Delivery Clearance',
      customerOrBank: order.customerName || order.email || 'Verified Buyer',
      paymentMethod: payLower === 'paid' ? 'Bharat UPI / Online' : 'COD / Pending',
      grossInr: gross,
      feeInr,
      taxInr: 0,
      netInr,
      orderId: order.id,
      createdAt: toIsoString(order.createdAt),
    });
  }

  return txns;
}

export async function getStoreWalletSummary(
  rawStoreId: string,
  filters?: {
    type?: string;
    status?: string;
    search?: string;
    from?: string;
    to?: string;
  }
): Promise<StoreWalletResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateStoreWalletState(storeId);

  const [orders, settings] = await Promise.all([
    ordersService.list({ storeId }).catch(() => [] as OrderData[]),
    settingsService.get(undefined, storeId).catch(() => null),
  ]);

  const storeName =
    settings?.storeName ||
    storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const orderTxns = deriveOrderTransactions(storeId, orders);

  const payoutTxns: WalletTransaction[] = state.payouts.map((p) => ({
    id: `txn_pay_${p.id}`,
    referenceId: p.referenceId,
    storeId,
    type: 'PAYOUT',
    direction: 'DEBIT',
    status: p.status === 'COMPLETED' ? 'SETTLED' : p.status === 'FAILED' ? 'FAILED' : 'PROCESSING',
    title: `Wallet Withdrawal (${p.method})`,
    subtitle: p.notes || `Settled to ${p.destinationLabel}`,
    customerOrBank: p.destinationLabel,
    paymentMethod: p.method === 'UPI' ? 'Instant IMPS/UPI' : 'NEFT / Bank Transfer',
    grossInr: p.amountInr,
    feeInr: p.feeInr,
    taxInr: 0,
    netInr: p.netAmountInr,
    utr: p.utr,
    createdAt: p.requestedAt,
  }));

  const allTxns = [...orderTxns, ...payoutTxns, ...state.manualAdjustments].sort(
    (a, b) =>
      (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0)
  );

  // Compute Balances
  let totalGrossSalesInr = 0;
  let totalSettledCreditsInr = 0;
  let pendingClearanceInr = 0;
  let totalWithdrawnInr = 0;
  let totalRefundsInr = 0;
  let totalFeesInr = 0;
  let manualNetDelta = 0;
  let settledOrdersCount = 0;
  let pendingOrdersCount = 0;

  for (const txn of allTxns) {
    if (txn.type === 'ORDER_CREDIT') {
      totalGrossSalesInr += txn.grossInr;
      totalFeesInr += txn.feeInr;
      if (txn.status === 'SETTLED') {
        totalSettledCreditsInr += txn.netInr;
        settledOrdersCount += 1;
      } else if (txn.status === 'PENDING') {
        pendingClearanceInr += txn.netInr;
        pendingOrdersCount += 1;
      }
    } else if (txn.type === 'PAYOUT' && txn.status !== 'FAILED') {
      totalWithdrawnInr += txn.grossInr;
    } else if (txn.type === 'REFUND') {
      totalRefundsInr += txn.netInr;
    } else if (txn.type === 'ADJUSTMENT' && txn.status === 'SETTLED') {
      manualNetDelta += txn.direction === 'CREDIT' ? txn.netInr : -txn.netInr;
    }
  }

  const availableBalanceInr = Math.max(
    0,
    totalSettledCreditsInr - totalWithdrawnInr + manualNetDelta
  );

  // Build 6-month cashflow series
  const monthlyCashflow = buildLast6Months();
  const monthMap = new Map(monthlyCashflow.map((m) => [m.key, m]));
  for (const txn of allTxns) {
    const d = new Date(txn.createdAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = monthMap.get(key);
    if (!bucket) continue;
    if (txn.type === 'ORDER_CREDIT') {
      bucket.creditsInr += txn.netInr;
    } else if (txn.type === 'PAYOUT' && txn.status !== 'FAILED') {
      bucket.payoutsInr += txn.grossInr;
    }
  }

  // Apply filters
  let filtered = allTxns;
  if (filters?.type && filters.type !== 'ALL') {
    const t = filters.type.toUpperCase();
    filtered = filtered.filter((x) => x.type === t);
  }
  if (filters?.status && filters.status !== 'ALL') {
    const s = filters.status.toUpperCase();
    filtered = filtered.filter((x) => x.status === s);
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase().trim();
    filtered = filtered.filter(
      (x) =>
        x.referenceId.toLowerCase().includes(q) ||
        x.title.toLowerCase().includes(q) ||
        x.customerOrBank.toLowerCase().includes(q) ||
        (x.utr || '').toLowerCase().includes(q)
    );
  }
  if (filters?.from) {
    const fromMs = new Date(filters.from).getTime();
    if (!Number.isNaN(fromMs)) {
      filtered = filtered.filter((x) => new Date(x.createdAt).getTime() >= fromMs);
    }
  }
  if (filters?.to) {
    const toDate = new Date(filters.to);
    toDate.setHours(23, 59, 59, 999);
    const toMs = toDate.getTime();
    if (!Number.isNaN(toMs)) {
      filtered = filtered.filter((x) => new Date(x.createdAt).getTime() <= toMs);
    }
  }

  return {
    storeId,
    storeName,
    balances: {
      availableBalanceInr,
      pendingClearanceInr,
      totalGrossSalesInr,
      totalSettledCreditsInr,
      totalWithdrawnInr,
      totalRefundsInr,
      totalFeesInr,
      platformCommissionRate: 0,
      settledOrdersCount,
      pendingOrdersCount,
    },
    transactions: filtered,
    payoutAccounts: state.payoutAccounts,
    payouts: state.payouts,
    payoutSettings: state.payoutSettings,
    monthlyCashflow,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function requestWalletPayout(
  rawStoreId: string,
  input: {
    amountInr: number;
    accountId?: string;
    idempotencyKey?: string;
    notes?: string;
  }
): Promise<{ payout: PayoutRecord; duplicate: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateStoreWalletState(storeId);
  const amount = Math.round(Number(input.amountInr || 0));

  if (!Number.isFinite(amount) || amount < 100) {
    throw new Error('Minimum withdrawal amount is ₹100.');
  }

  const idemKey = String(
    input.idempotencyKey || `payout_${storeId}_${amount}_${Date.now()}`
  ).trim();
  const existing = state.payouts.find((p) => p.idempotencyKey === idemKey);
  if (existing) {
    return { payout: existing, duplicate: true };
  }

  const summary = await getStoreWalletSummary(storeId);
  if (amount > summary.balances.availableBalanceInr) {
    throw new Error(
      `Insufficient available balance (₹${summary.balances.availableBalanceInr.toLocaleString('en-IN')}).`
    );
  }

  const account =
    state.payoutAccounts.find((a) => a.id === input.accountId) ||
    state.payoutAccounts.find((a) => a.isDefault) ||
    state.payoutAccounts[0];

  if (!account) {
    throw new Error('Please add a UPI ID or Bank Account before requesting a payout.');
  }

  const nowIso = new Date().toISOString();
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  const payout: PayoutRecord = {
    id: `pay_${Date.now()}_${randomDigits}`,
    referenceId: `PAY-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomDigits}`,
    utr: `SHUB${Date.now().toString().slice(-6)}${randomDigits}`,
    amountInr: amount,
    feeInr: 0,
    netAmountInr: amount,
    method: account.type,
    destinationLabel: account.label,
    accountId: account.id,
    status: account.type === 'UPI' && amount <= 100000 ? 'COMPLETED' : 'PROCESSING',
    idempotencyKey: idemKey,
    requestedAt: nowIso,
    settledAt: account.type === 'UPI' && amount <= 100000 ? nowIso : undefined,
    notes: input.notes?.trim() || undefined,
  };

  state.payouts.unshift(payout);
  saveStoreWalletState(state);
  return { payout, duplicate: false };
}

export function listSellerPayoutRequests(rawStoreId?: string): Array<PayoutRecord & { storeId: string }> {
  if (rawStoreId) {
    const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
    return getOrCreateStoreWalletState(storeId).payouts.map((p) => ({ ...p, storeId }));
  }
  const all = readAllWallets();
  const out: Array<PayoutRecord & { storeId: string }> = [];
  for (const [storeId, state] of Object.entries(all)) {
    for (const p of state.payouts || []) out.push({ ...p, storeId });
  }
  return out.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
}

// Additive read-only aggregation helper for the SuperAdmin transactions desk:
// every store's manual wallet adjustments (incl. REFUND & PLAN_SUBSCRIPTION entries) plus its
// default payout account destination. Existing flows unchanged.
export function isPlanSubscriptionWalletTxn(t?: Partial<WalletTransaction> | null): boolean {
  if (!t) return false;
  return (
    t.type === 'PLAN_SUBSCRIPTION' ||
    String(t.referenceId || '').toUpperCase().startsWith('PLAN-') ||
    String(t.id || '').startsWith('txn_plan_')
  );
}

export function recordPlanSubscriptionTransaction(
  rawStoreId: string,
  input: {
    planType: string;
    planLabel: string;
    billingCycle?: string;
    durationMonths?: number;
    amountInr: number;
    actionLabel?: string;
    ownerEmail?: string;
    storeName?: string;
    referenceId?: string;
    paymentMethod?: string;
    createdAt?: string;
  }
): WalletTransaction {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateStoreWalletState(storeId);
  const nowIso = input.createdAt || new Date().toISOString();
  const amount = Math.max(0, Math.round(Number(input.amountInr || 0)));
  const cleanRef =
    input.referenceId ||
    `PLAN-${storeId.toUpperCase().slice(0, 12)}-${Date.now().toString().slice(-6)}`;
  const txnId = `txn_plan_${storeId}_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;

  const subtitleParts = [
    `${input.planLabel} (${input.billingCycle || 'MONTHLY'}${input.durationMonths ? `, ${input.durationMonths} mo` : ''})`,
  ];
  if (input.actionLabel) subtitleParts.push(input.actionLabel);

  const entry: WalletTransaction = {
    id: txnId,
    referenceId: cleanRef,
    storeId,
    type: 'PLAN_SUBSCRIPTION',
    direction: amount > 0 ? 'DEBIT' : 'CREDIT',
    status: 'SETTLED',
    title: amount > 0 ? `Plan Subscription: ${input.planLabel}` : 'Plan Subscription Activated',
    subtitle: subtitleParts.join(' · '),
    customerOrBank: input.storeName || input.ownerEmail || 'SellerHub Platform',
    paymentMethod:
      input.paymentMethod || (amount > 0 ? 'Plan Subscription (INR)' : 'Platform Trial Credit'),
    grossInr: amount,
    feeInr: 0,
    taxInr: 0,
    netInr: amount,
    utr: cleanRef,
    createdAt: nowIso,
  };

  state.manualAdjustments = state.manualAdjustments || [];
  // Avoid exact same-second duplicate if activation runs twice in one registration flow
  const recentDup = state.manualAdjustments.find(
    (t) =>
      isPlanSubscriptionWalletTxn(t) &&
      t.referenceId === cleanRef &&
      Math.abs(new Date(t.createdAt).getTime() - new Date(nowIso).getTime()) < 5000
  );
  if (recentDup) {
    return recentDup;
  }

  state.manualAdjustments.unshift(entry);
  saveStoreWalletState(state);

  if (isSupabaseConfigured() && supabaseAdmin && (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1')) {
    try {
      void supabaseAdmin
        .from('wallet_transactions')
        .upsert(
          {
            id: entry.id,
            wallet_id: `wal_${storeId}`,
            customer_email: input.ownerEmail || `${storeId}@sellerhub.in`,
            store_id: storeId,
            type: 'PLAN_SUBSCRIPTION',
            amount,
            description: `${entry.title} — ${entry.subtitle}`,
            order_id: null,
            utr_ref: cleanRef,
            created_at: entry.createdAt,
          },
          { onConflict: 'id' }
        )
        .then((r: any) => {
          if (r?.error) console.warn('[WalletService] Supabase plan txn notice:', r.error.message);
        });
    } catch {
      // non-fatal sync
    }
  }

  return entry;
}

export async function listMergedWalletAdjustmentsForAdmin(): Promise<Array<WalletTransaction & { storeId: string }>> {
  const local = listAllWalletAdjustments();
  if (!isSupabaseConfigured() || !supabaseAdmin || (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1')) {
    return local;
  }
  try {
    const { data, error } = await supabaseAdmin
      .from('wallet_transactions')
      .select('id,store_id,customer_email,type,amount,description,utr_ref,order_id,created_at')
      .eq('type', 'PLAN_SUBSCRIPTION')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error || !Array.isArray(data)) return local;

    const byId = new Map<string, WalletTransaction & { storeId: string }>();
    for (const item of local) {
      byId.set(item.id, item);
    }
    for (const row of data) {
      const id = String(row.id || '');
      if (!id || byId.has(id)) continue;
      const storeId = normalizeTenantStoreId(String(row.store_id || ''), 'artisancrafts');
      const amt = Math.max(0, Math.round(Number(row.amount || 0)));
      const desc = String(row.description || 'Plan Subscription');
      const [titlePart, ...subParts] = desc.split(' — ');
      byId.set(id, {
        id,
        referenceId: String(row.utr_ref || `PLAN-${storeId.toUpperCase().slice(0, 12)}`),
        storeId,
        type: 'PLAN_SUBSCRIPTION',
        direction: amt > 0 ? 'DEBIT' : 'CREDIT',
        status: 'SETTLED',
        title: titlePart || 'Plan Subscription',
        subtitle: subParts.join(' — ') || desc,
        customerOrBank: String(row.customer_email || 'SellerHub Platform'),
        paymentMethod: amt > 0 ? 'Plan Subscription (INR)' : 'Platform Trial Credit',
        grossInr: amt,
        feeInr: 0,
        taxInr: 0,
        netInr: amt,
        utr: String(row.utr_ref || ''),
        createdAt: String(row.created_at || new Date().toISOString()),
      });
    }
    return Array.from(byId.values()).sort(
      (a, b) => (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0)
    );
  } catch {
    return local;
  }
}

export function listAllWalletAdjustments(): Array<WalletTransaction & { storeId: string }> {
  const all = readAllWallets();
  const out: Array<WalletTransaction & { storeId: string }> = [];
  for (const [storeId, state] of Object.entries(all)) {
    for (const t of state.manualAdjustments || []) out.push({ ...t, storeId });
  }
  return out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function listDefaultPayoutAccounts(): Record<string, PayoutAccount> {
  const all = readAllWallets();
  const out: Record<string, PayoutAccount> = {};
  for (const [storeId, state] of Object.entries(all)) {
    const def = (state.payoutAccounts || []).find((a) => a.isDefault) || (state.payoutAccounts || [])[0];
    if (def) out[storeId] = def;
  }
  return out;
}

export function resolveSellerPayout(
  rawStoreId: string,
  payoutId: string,
  decision: 'complete' | 'fail'
): PayoutRecord | null {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateStoreWalletState(storeId);
  const payout = state.payouts.find((p) => p.id === payoutId || p.referenceId === payoutId);
  if (!payout) return null;
  if (payout.status === 'PROCESSING') {
    if (decision === 'complete') {
      payout.status = 'COMPLETED';
      payout.settledAt = new Date().toISOString();
    } else {
      payout.status = 'FAILED';
    }
    saveStoreWalletState(state);
  }
  return payout;
}

export function savePayoutAccount(
  rawStoreId: string,
  input: {
    type: 'UPI' | 'BANK';
    upiId?: string;
    accountHolder?: string;
    bankName?: string;
    accountNumber?: string;
    ifsc?: string;
    makeDefault?: boolean;
  }
): PayoutAccount {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateStoreWalletState(storeId);

  let label = '';
  let masked = '';
  if (input.type === 'UPI') {
    const upi = String(input.upiId || '').trim();
    if (!upi || !upi.includes('@')) {
      throw new Error('Enter a valid UPI ID (e.g. store@okaxis).');
    }
    label = `${upi} (UPI)`;
  } else {
    const acc = String(input.accountNumber || '').replace(/\s+/g, '');
    const ifsc = String(input.ifsc || '').trim().toUpperCase();
    const bank = String(input.bankName || 'Bank Account').trim();
    if (acc.length < 6 || ifsc.length < 6) {
      throw new Error('Valid bank account number and IFSC code are required.');
    }
    masked = `••••${acc.slice(-4)}`;
    label = `${bank} ${masked} (${ifsc})`;
  }

  // Dedup: re-saving the same destination (e.g. KYC bank sync on every
  // bank edit) updates the existing account instead of piling up copies.
  const dedupIfsc = input.type === 'BANK' ? String(input.ifsc || '').trim().toUpperCase() : '';
  const existingIdx = state.payoutAccounts.findIndex((a) =>
    input.type === 'UPI'
      ? a.type === 'UPI' && a.upiId === String(input.upiId || '').trim()
      : a.type === 'BANK' && a.accountNumberMasked === masked && a.ifsc === dedupIfsc
  );
  if (existingIdx >= 0) {
    const existing = state.payoutAccounts[existingIdx];
    existing.label = label;
    if (input.accountHolder) existing.accountHolder = String(input.accountHolder).trim();
    if (input.type === 'BANK' && input.bankName) existing.bankName = String(input.bankName).trim();
    existing.verified = true;
    if (input.makeDefault === true) {
      state.payoutAccounts.forEach((a) => {
        a.isDefault = false;
      });
      existing.isDefault = true;
    }
    saveStoreWalletState(state);
    return existing;
  }

  const makeDefault = input.makeDefault === true || state.payoutAccounts.length === 0;
  if (makeDefault) {
    state.payoutAccounts.forEach((a) => {
      a.isDefault = false;
    });
  }

  const created: PayoutAccount = {
    id: `acc_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    type: input.type,
    label,
    upiId: input.type === 'UPI' ? String(input.upiId || '').trim() : undefined,
    accountHolder: input.accountHolder?.trim() || storeId.toUpperCase(),
    bankName: input.type === 'BANK' ? String(input.bankName || '').trim() : undefined,
    accountNumberMasked: masked || undefined,
    ifsc: input.type === 'BANK' ? String(input.ifsc || '').trim().toUpperCase() : undefined,
    isDefault: makeDefault,
    verified: true,
    createdAt: new Date().toISOString(),
  };

  state.payoutAccounts.unshift(created);
  saveStoreWalletState(state);
  return created;
}

export function setDefaultPayoutAccount(rawStoreId: string, accountId: string): PayoutAccount[] {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateStoreWalletState(storeId);
  const found = state.payoutAccounts.find((a) => a.id === accountId);
  if (!found) throw new Error('Payout account not found.');
  state.payoutAccounts.forEach((a) => {
    a.isDefault = a.id === accountId;
  });
  saveStoreWalletState(state);
  return state.payoutAccounts;
}

export function deletePayoutAccount(rawStoreId: string, accountId: string): PayoutAccount[] {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateStoreWalletState(storeId);
  state.payoutAccounts = state.payoutAccounts.filter((a) => a.id !== accountId);
  if (state.payoutAccounts.length > 0 && !state.payoutAccounts.some((a) => a.isDefault)) {
    state.payoutAccounts[0].isDefault = true;
  }
  saveStoreWalletState(state);
  return state.payoutAccounts;
}

export function updatePayoutSettings(
  rawStoreId: string,
  patch: Partial<PayoutSettings>
): PayoutSettings {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateStoreWalletState(storeId);
  state.payoutSettings = {
    ...state.payoutSettings,
    ...(patch.cadence ? { cadence: patch.cadence } : {}),
    ...(typeof patch.minPayoutInr === 'number' && patch.minPayoutInr >= 100
      ? { minPayoutInr: Math.round(patch.minPayoutInr) }
      : {}),
    ...(typeof patch.autoPayoutEnabled === 'boolean'
      ? { autoPayoutEnabled: patch.autoPayoutEnabled }
      : {}),
    ...(patch.gstin !== undefined ? { gstin: String(patch.gstin).trim().toUpperCase() } : {}),
  };
  saveStoreWalletState(state);
  return state.payoutSettings;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildWalletCsv(transactions: WalletTransaction[]): string {
  const headers = [
    'Reference ID',
    'Date',
    'Type',
    'Direction',
    'Status',
    'Description',
    'Party / Destination',
    'Method',
    'Gross (INR)',
    'Fee (INR)',
    'Net (INR)',
    'UTR',
  ];

  const rows = transactions.map((t) => [
    t.referenceId,
    t.createdAt ? t.createdAt.slice(0, 19).replace('T', ' ') : '',
    t.type,
    t.direction,
    t.status,
    t.title,
    t.customerOrBank,
    t.paymentMethod,
    t.grossInr,
    t.feeInr,
    t.netInr,
    t.utr || '',
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
}

function xmlEscape(val: unknown): string {
  const str = String(val ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildSheetXml(rows: Array<Array<string | number>>, headerRows = 1): string {
  const sheetRows = rows
    .map((row, rIdx) => {
      const styleId = rIdx < headerRows ? ' s="1"' : '';
      const cells = row
        .map((cell, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<c r="${ref}"${styleId}><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"${styleId}><is><t>${xmlEscape(cell)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRows}</sheetData>
</worksheet>`;
}

/**
 * Generates a standards-compliant multi-sheet OpenXML (.xlsx) workbook using AdmZip.
 */
export function buildWalletExcelBuffer(summary: StoreWalletResponse): Buffer {
  const zip = new AdmZip();

  const txRows: Array<Array<string | number>> = [
    [
      'Reference ID',
      'Date (UTC)',
      'Type',
      'Direction',
      'Status',
      'Description',
      'Customer / Bank',
      'Method',
      'Gross (INR)',
      'Fee (INR)',
      'Net (INR)',
      'UTR / Reference',
    ],
    ...summary.transactions.map((t) => [
      t.referenceId,
      t.createdAt ? t.createdAt.slice(0, 19).replace('T', ' ') : '',
      t.type,
      t.direction,
      t.status,
      t.title,
      t.customerOrBank,
      t.paymentMethod,
      t.grossInr,
      t.feeInr,
      t.netInr,
      t.utr || '',
    ]),
  ];

  const summaryRows: Array<Array<string | number>> = [
    ['Metric', 'Value'],
    ['Store Name', summary.storeName],
    ['Store ID', summary.storeId],
    ['Generated At', summary.lastSyncedAt],
    ['Available Balance (INR)', summary.balances.availableBalanceInr],
    ['Pending Clearance (INR)', summary.balances.pendingClearanceInr],
    ['Total Gross Sales (INR)', summary.balances.totalGrossSalesInr],
    ['Total Settled Credits (INR)', summary.balances.totalSettledCreditsInr],
    ['Total Withdrawn (INR)', summary.balances.totalWithdrawnInr],
    ['Total Refunds (INR)', summary.balances.totalRefundsInr],
    ['Platform Commission Rate (%)', summary.balances.platformCommissionRate],
    ['Settled Orders Count', summary.balances.settledOrdersCount],
    ['Pending Orders Count', summary.balances.pendingOrdersCount],
  ];

  zip.addFile(
    '[Content_Types].xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
      'utf-8'
    )
  );

  zip.addFile(
    '_rels/.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      'utf-8'
    )
  );

  zip.addFile(
    'xl/workbook.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Transactions Ledger" sheetId="1" r:id="rId1"/>
    <sheet name="Wallet Summary" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`,
      'utf-8'
    )
  );

  zip.addFile(
    'xl/_rels/workbook.xml.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
      'utf-8'
    )
  );

  zip.addFile(
    'xl/styles.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`,
      'utf-8'
    )
  );

  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(buildSheetXml(txRows), 'utf-8'));
  zip.addFile('xl/worksheets/sheet2.xml', Buffer.from(buildSheetXml(summaryRows), 'utf-8'));

  return zip.toBuffer();
}

function pdfEscape(str: string): string {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a valid PDF 1.4 financial statement binary without external dependencies.
 */
export function buildWalletPdfBuffer(summary: StoreWalletResponse): Buffer {
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: `SELLERHUB MERCHANT WALLET & TRANSACTION STATEMENT`, bold: true, size: 14 },
    {
      text: `Store: ${summary.storeName} (${summary.storeId})   |   Generated: ${summary.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    {
      text: `Available Balance: INR ${summary.balances.availableBalanceInr.toLocaleString('en-IN')}   |   Pending Clearance: INR ${summary.balances.pendingClearanceInr.toLocaleString('en-IN')}`,
      bold: true,
      size: 10,
    },
    {
      text: `Gross Sales: INR ${summary.balances.totalGrossSalesInr.toLocaleString('en-IN')}   |   Withdrawn: INR ${summary.balances.totalWithdrawnInr.toLocaleString('en-IN')}   |   Commission: 0%`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'DATE         REF ID            TYPE          STATUS      AMOUNT (INR)   PARTY / DESTINATION', bold: true, size: 8 },
  ];

  const maxRows = 38;
  for (const txn of summary.transactions.slice(0, maxRows)) {
    const date = (txn.createdAt || '').slice(0, 10).padEnd(12, ' ');
    const ref = txn.referenceId.slice(0, 16).padEnd(17, ' ');
    const type = txn.type.slice(0, 12).padEnd(13, ' ');
    const st = txn.status.slice(0, 10).padEnd(11, ' ');
    const sign = txn.direction === 'CREDIT' ? '+' : '-';
    const amt = `${sign}${txn.netInr.toLocaleString('en-IN')}`.padEnd(14, ' ');
    const party = txn.customerOrBank.slice(0, 28);
    lines.push({ text: `${date} ${ref} ${type} ${st} ${amt} ${party}`, size: 8 });
  }

  if (summary.transactions.length > maxRows) {
    lines.push({
      text: `... and ${summary.transactions.length - maxRows} additional transactions (see Excel/CSV export for full ledger).`,
      size: 8,
    });
  }

  const streamOps: string[] = ['BT'];
  let y = 760;
  for (const line of lines) {
    const font = line.bold ? '/F2' : '/F1';
    const size = line.size || 9;
    streamOps.push(`${font} ${size} Tf`);
    streamOps.push(`1 0 0 1 40 ${y} Tm`);
    streamOps.push(`(${pdfEscape(line.text)}) Tj`);
    y -= size + 5;
    if (y < 40) break;
  }
  streamOps.push('ET');
  const contentStream = streamOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf-8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf-8');
}
