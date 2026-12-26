import fs from 'fs';
import path from 'path';
import { ordersService } from './orders';
import { emitRealtimeEvent } from '../realtime/event-bus';
import { normalizeOrderTotalPaise } from './admin-overview-service';
import {
  isPlanSubscriptionWalletTxn,
  listMergedWalletAdjustmentsForAdmin,
  listSellerPayoutRequests,
  type PayoutRecord,
  type WalletTransaction,
} from './wallet-service';

// Platform finance ledger for the SuperAdmin escrow card. Read-only over the
// existing orders/payout pipelines; rates are platform GST/statutory config
// persisted like privacy-settings (data/*.json, validated patch).

export interface EscrowConfig {
  commissionPercent: number;
  gstOnCommissionPercent: number;
  tcsPercent: number;
  tdsPercent: number;
  updatedAt: string;
}

const CONFIG_FILE = path.resolve(process.cwd(), 'data', 'admin-escrow-config.json');
export const DEFAULT_ESCROW_CONFIG: EscrowConfig = {
  commissionPercent: 2.5,
  gstOnCommissionPercent: 18,
  tcsPercent: 1,
  tdsPercent: 1,
  updatedAt: new Date(0).toISOString(),
};

const clampRate = (v: any, fallback: number, max: number) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(0, n));
};

export function normalizeEscrowConfigPatch(patch: any): Partial<EscrowConfig> {
  if (!patch || typeof patch !== 'object') return {};
  const out: Partial<EscrowConfig> = {};
  if ('commissionPercent' in patch) out.commissionPercent = clampRate(patch.commissionPercent, DEFAULT_ESCROW_CONFIG.commissionPercent, 30);
  if ('gstOnCommissionPercent' in patch) out.gstOnCommissionPercent = clampRate(patch.gstOnCommissionPercent, DEFAULT_ESCROW_CONFIG.gstOnCommissionPercent, 28);
  if ('tcsPercent' in patch) out.tcsPercent = clampRate(patch.tcsPercent, DEFAULT_ESCROW_CONFIG.tcsPercent, 5);
  if ('tdsPercent' in patch) out.tdsPercent = clampRate(patch.tdsPercent, DEFAULT_ESCROW_CONFIG.tdsPercent, 10);
  return out;
}

export function getEscrowConfig(): EscrowConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        return {
          commissionPercent: clampRate(parsed.commissionPercent, DEFAULT_ESCROW_CONFIG.commissionPercent, 30),
          gstOnCommissionPercent: clampRate(parsed.gstOnCommissionPercent, DEFAULT_ESCROW_CONFIG.gstOnCommissionPercent, 28),
          tcsPercent: clampRate(parsed.tcsPercent, DEFAULT_ESCROW_CONFIG.tcsPercent, 5),
          tdsPercent: clampRate(parsed.tdsPercent, DEFAULT_ESCROW_CONFIG.tdsPercent, 10),
          updatedAt: String(parsed.updatedAt || DEFAULT_ESCROW_CONFIG.updatedAt),
        };
      }
    }
  } catch {}
  return { ...DEFAULT_ESCROW_CONFIG };
}

export function updateEscrowConfig(patch: any): EscrowConfig {
  const next: EscrowConfig = { ...getEscrowConfig(), ...normalizeEscrowConfigPatch(patch), updatedAt: new Date().toISOString() };
  try {
    const dir = path.dirname(CONFIG_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), 'utf-8');
  } catch {}
  cache = null;
  emitRealtimeEvent({ table: 'escrow_config', eventType: 'UPDATE', storeId: 'platform', recordId: 'admin-escrow-config' });
  return next;
}

const DAY = 86400000;

export function buildEscrowLedger(input: {
  orders: any[];
  payouts: Array<PayoutRecord & { storeId: string }>;
  subscriptions?: Array<WalletTransaction & { storeId: string }>;
  config: EscrowConfig;
  days?: number;
  now?: Date;
}) {
  const now = input.now || new Date();
  const nowMs = now.getTime();
  const days = Math.max(1, Math.min(365, Number(input.days || 30) || 30));
  const cfg = input.config;
  const fromMs = nowMs - days * DAY;
  const prevFromMs = fromMs - days * DAY;
  const ts = (o: { createdAt?: string }) => new Date(o.createdAt || '').getTime();
  const inWin = (o: { createdAt?: string }, a: number, b: number) => { const t = ts(o); return Number.isFinite(t) && t >= a && t <= b; };

  const win = input.orders.filter((o) => inWin(o, fromMs, nowMs));
  const prev = input.orders.filter((o) => inWin(o, prevFromMs, fromMs - 1));
  const grossPaise = win.reduce((s, o) => s + normalizeOrderTotalPaise(o), 0);
  const prevGrossPaise = prev.reduce((s, o) => s + normalizeOrderTotalPaise(o), 0);
  const refundPaise = win.filter((o) => String(o.paymentStatus || '').toLowerCase() === 'refunded').reduce((s, o) => s + normalizeOrderTotalPaise(o), 0);
  const cancelled = win.filter((o) => String(o.status || '').toLowerCase() === 'cancelled').length;

  const commissionPaise = Math.round((grossPaise * cfg.commissionPercent) / 100);
  const gstOnCommissionPaise = Math.round((commissionPaise * cfg.gstOnCommissionPercent) / 100);
  const tcsPaise = Math.round((grossPaise * cfg.tcsPercent) / 100);
  const tdsPaise = Math.round((grossPaise * cfg.tdsPercent) / 100);

  const winPayouts = input.payouts.filter((p) => { const t = new Date(p.requestedAt || '').getTime(); return Number.isFinite(t) && t >= fromMs && t <= nowMs; });
  const expensesPaise = Math.round(winPayouts.reduce((s, p) => s + Number(p.feeInr || 0), 0) * 100);
  const winSubs = (input.subscriptions || []).filter((s) => { const t = new Date(s.createdAt || '').getTime(); return Number.isFinite(t) && t >= fromMs && t <= nowMs; });
  const subscriptionRevenuePaise = Math.round(winSubs.reduce((s, x) => s + Math.max(0, Number(x.grossInr || 0)), 0) * 100);

  const netSalesPaise = Math.max(0, grossPaise - refundPaise);
  const grossProfitPaise = commissionPaise + subscriptionRevenuePaise - expensesPaise;
  const netPayoutPaise = Math.max(0, netSalesPaise - commissionPaise - tcsPaise - tdsPaise);

  const bucketCount = Math.min(31, days);
  const series = Array.from({ length: bucketCount }, (_, i) => ({
    label: new Date(nowMs - (bucketCount - 1 - i) * DAY).toISOString().slice(0, 10),
    grossPaise: 0, commissionPaise: 0, refundsPaise: 0, expensesPaise: 0, netPayoutPaise: 0, orders: 0,
  }));
  const bucketOf = (t: number) => Math.min(bucketCount - 1, Math.max(0, Math.floor((t - (nowMs - bucketCount * DAY)) / DAY)));
  for (const o of win) {
    const b = bucketOf(ts(o));
    const amt = normalizeOrderTotalPaise(o);
    const comm = Math.round((amt * cfg.commissionPercent) / 100);
    const tcs = Math.round((amt * cfg.tcsPercent) / 100);
    const tds = Math.round((amt * cfg.tdsPercent) / 100);
    const isRefund = String(o.paymentStatus || '').toLowerCase() === 'refunded';
    series[b].grossPaise += amt;
    series[b].commissionPaise += comm;
    series[b].orders += 1;
    if (isRefund) series[b].refundsPaise += amt;
    series[b].netPayoutPaise += Math.max(0, amt - (isRefund ? amt : 0) - comm - tcs - tds);
  }
  for (const p of winPayouts) {
    const t = new Date(p.requestedAt || '').getTime();
    if (Number.isFinite(t)) series[bucketOf(t)].expensesPaise += Math.round(Number(p.feeInr || 0) * 100);
  }

  const distribution = [
    { label: 'Seller payout', paise: netPayoutPaise, color: '#10b981' },
    { label: 'Commission', paise: commissionPaise, color: '#f59e0b' },
    { label: 'TCS (1%)', paise: tcsPaise, color: '#818cf8' },
    { label: 'TDS 194-O (1%)', paise: tdsPaise, color: '#38bdf8' },
    { label: 'Refunds', paise: refundPaise, color: '#e879f9' },
  ].map((d) => ({ ...d, sharePercent: grossPaise > 0 ? Math.round((d.paise / grossPaise) * 1000) / 10 : 0 }));

  return {
    generatedAt: now.toISOString(),
    rangeDays: days,
    config: cfg,
    totals: {
      grossPaise,
      grossGrowthPercent: prevGrossPaise > 0 ? Math.round(((grossPaise - prevGrossPaise) / prevGrossPaise) * 1000) / 10 : grossPaise > 0 ? 100 : 0,
      orders: win.length,
      refundsPaise: refundPaise,
      refundCount: win.filter((o) => String(o.paymentStatus || '').toLowerCase() === 'refunded').length,
      cancelled,
      netSalesPaise,
      commissionPaise,
      gstOnCommissionPaise,
      gstCgstPaise: Math.round(gstOnCommissionPaise / 2),
      gstSgstPaise: gstOnCommissionPaise - Math.round(gstOnCommissionPaise / 2),
      tcsPaise,
      tdsPaise,
      statutoryWithheldPaise: tcsPaise + tdsPaise,
      expensesPaise,
      subscriptionRevenuePaise,
      grossProfitPaise,
      netProfitPaise: grossProfitPaise,
      isLoss: grossProfitPaise < 0,
      netPayoutPaise,
    },
    series,
    distribution,
  };
}

let cache: { at: number; key: string; data: ReturnType<typeof buildEscrowLedger> } | null = null;

export function invalidateAdminEscrowCache(): void {
  cache = null;
}

export async function getEscrowLedger(days = 30) {
  const cfg = getEscrowConfig();
  const key = days + '|' + cfg.updatedAt + '|' + cfg.commissionPercent + '|' + cfg.gstOnCommissionPercent + '|' + cfg.tcsPercent + '|' + cfg.tdsPercent;
  if (cache && cache.key === key && Date.now() - cache.at < 35000) return cache.data;
  const safe = async <T,>(fn: () => Promise<T> | T, fallback: T): Promise<T> => {
    try { return await fn(); } catch { return fallback; }
  };
  const [rawOrders, payouts, adjustments] = await Promise.all([
    safe(() => ordersService.list(), [] as any[]),
    safe(() => listSellerPayoutRequests(), [] as Array<PayoutRecord & { storeId: string }>),
    safe(() => listMergedWalletAdjustmentsForAdmin(), [] as Array<WalletTransaction & { storeId: string }>),
  ]);
  const { isEphemeralAdminTestRecord } = await import('./admin-overview-service');
  const orders = rawOrders.filter(
    (o: any) =>
      !isEphemeralAdminTestRecord(o?.storeId) &&
      !isEphemeralAdminTestRecord(o?.id) &&
      !isEphemeralAdminTestRecord(o?.orderNumber) &&
      !isEphemeralAdminTestRecord(o?.email)
  );
  const subscriptions = adjustments.filter(isPlanSubscriptionWalletTxn);
  const data = buildEscrowLedger({ orders, payouts, subscriptions, config: cfg, days });
  cache = { at: Date.now(), key, data };
  return data;
}
