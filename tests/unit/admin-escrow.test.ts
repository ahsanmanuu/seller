import { describe, it, expect } from 'vitest';
import { buildEscrowLedger, normalizeEscrowConfigPatch, DEFAULT_ESCROW_CONFIG, type EscrowConfig } from '../../lib/data/admin-escrow-service';

const now = new Date('2026-12-15T12:00:00.000Z');
const iso = (d: number) => new Date(now.getTime() + d * 86400000).toISOString();
const cfg: EscrowConfig = { ...DEFAULT_ESCROW_CONFIG };

const orders: any[] = [
  { id: 'o1', total: 100000, paymentStatus: 'paid', status: 'confirmed', createdAt: iso(-1) },
  { id: 'o2', total: 50000, paymentStatus: 'refunded', status: 'confirmed', createdAt: iso(-2) },
  { id: 'o3', total: 200000, paymentStatus: 'paid', status: 'cancelled', createdAt: iso(-40) }, // prev window only
];

const payouts: any[] = [
  { id: 'p1', storeId: 's1', status: 'COMPLETED', method: 'BANK', destinationLabel: 'HDFC', utr: 'U1', amountInr: 900, feeInr: 9, netAmountInr: 891, requestedAt: iso(-1), settledAt: iso(-1) },
];

describe('buildEscrowLedger', () => {
  const d = buildEscrowLedger({ orders, payouts, config: cfg, days: 30, now });

  it('computes gross, refunds, commission, GST, TCS/TDS and net payout', () => {
    expect(d.totals.grossPaise).toBe(150000);
    expect(d.totals.refundsPaise).toBe(50000);
    expect(d.totals.netSalesPaise).toBe(100000);
    expect(d.totals.commissionPaise).toBe(3750); // 2.5% of gross
    expect(d.totals.gstOnCommissionPaise).toBe(675); // 18% of commission
    expect(d.totals.gstCgstPaise + d.totals.gstSgstPaise).toBe(675);
    expect(d.totals.tcsPaise).toBe(1500); // 1%
    expect(d.totals.tdsPaise).toBe(1500); // 1%
    expect(d.totals.statutoryWithheldPaise).toBe(3000);
    expect(d.totals.netPayoutPaise).toBe(100000 - 3750 - 1500 - 1500);
    expect(d.totals.grossGrowthPercent).toBe(-25); // 150k vs prev 200k
  });

  it('profit = commission − expenses; loss when fees exceed commission', () => {
    expect(d.totals.expensesPaise).toBe(900);
    expect(d.totals.grossProfitPaise).toBe(3750 - 900);
    expect(d.totals.isLoss).toBe(false);

    const loss = buildEscrowLedger({
      orders: [{ id: 'x', total: 10000, paymentStatus: 'paid', status: 'confirmed', createdAt: iso(-1) }],
      payouts: [{ ...payouts[0], feeInr: 999 }],
      config: cfg, days: 30, now,
    });
    expect(loss.totals.grossProfitPaise).toBeLessThan(0);
    expect(loss.totals.isLoss).toBe(true);
  });

  it('distribution shares sum to ~100% of gross and series buckets cover the window', () => {
    const total = d.distribution.reduce((s, x) => s + x.sharePercent, 0);
    expect(total).toBeGreaterThan(99);
    expect(total).toBeLessThanOrEqual(100.1);
    expect(d.series).toHaveLength(30);
    expect(d.series.reduce((s, x) => s + x.grossPaise, 0)).toBe(150000);
    expect(d.series.reduce((s, x) => s + x.orders, 0)).toBe(2);
  });

  it('normalizes rate patches with validation clamps', () => {
    expect(normalizeEscrowConfigPatch({ commissionPercent: 3.5 })).toEqual({ commissionPercent: 3.5 });
    expect(normalizeEscrowConfigPatch({ commissionPercent: 99 })).toEqual({ commissionPercent: 30 });
    expect(normalizeEscrowConfigPatch({ gstOnCommissionPercent: -5 })).toEqual({ gstOnCommissionPercent: 0 });
    expect(normalizeEscrowConfigPatch({ bogus: 1 })).toEqual({});
    expect(normalizeEscrowConfigPatch(null)).toEqual({});
  });
});
