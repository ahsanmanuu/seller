import { describe, it, expect } from 'vitest';
import { buildAdminTransactions } from '../../lib/data/admin-transactions-service';

const now = new Date('2026-12-15T12:00:00.000Z');
const iso = (daysFromNow: number) => new Date(now.getTime() + daysFromNow * 86400000).toISOString();

const kycs: any[] = [
  {
    storeId: 'store_artisan_01',
    storeName: 'Artisan Crafts',
    owner: { fullName: 'Priya Sharma', phone: '9812345678', email: 'priya@example.in' },
    locations: [{ city: 'Jaipur', state: 'Rajasthan' }],
    membership: { planType: 'PREMIUM', planLabel: 'Premium Annual', startedAt: iso(-355), expiresAt: iso(10), status: 'ACTIVE', autoRenew: false },
  },
];

const orders: any[] = [
  { id: 'o1', orderNumber: 'ORD-1', storeId: 'store_artisan_01', customerName: 'Buyer One', email: 'b1@example.in', phone: '9000000001', status: 'confirmed', paymentStatus: 'paid', fulfillmentStatus: 'delivered', total: 100000, createdAt: iso(-1), updatedAt: iso(0) },
  { id: 'o2', orderNumber: 'ORD-2', storeId: 'store_artisan_01', customerName: 'Buyer Two', email: 'b2@example.in', status: 'confirmed', paymentStatus: 'refunded', fulfillmentStatus: 'delivered', total: 50000, createdAt: iso(-2), updatedAt: iso(-1) },
  { id: 'o3', orderNumber: 'ORD-3', storeId: 'otherstore', customerName: 'Buyer Three', email: 'b3@example.in', status: 'cancelled', paymentStatus: 'pending', fulfillmentStatus: 'unfulfilled', total: 25000, createdAt: iso(-3), updatedAt: iso(-3) },
  { id: 'o-old', orderNumber: 'ORD-OLD', storeId: 'store_artisan_01', customerName: 'Old', email: 'old@example.in', status: 'confirmed', paymentStatus: 'paid', fulfillmentStatus: 'delivered', total: 99900, createdAt: iso(-90), updatedAt: iso(-90) },
];

const payouts: any[] = [
  { id: 'p1', storeId: 'store_artisan_01', status: 'PROCESSING', method: 'BANK', destinationLabel: 'HDFC •••1234', utr: '', amountInr: 900, feeInr: 0, netAmountInr: 900, requestedAt: iso(-1), settledAt: '' },
];

const adjustments: any[] = [
  { id: 't1', referenceId: 'REF-1', storeId: 'store_artisan_01', orderId: 'o2', type: 'REFUND', direction: 'DEBIT', status: 'SETTLED', title: 'Refund', subtitle: '', customerOrBank: 'Bank', paymentMethod: 'UPI', grossInr: 500, feeInr: 0, taxInr: 0, netInr: 500, createdAt: iso(-1) },
];

const defaultAccounts: any = {
  store_artisan_01: { id: 'a1', type: 'UPI', label: 'store@okaxis', upiId: 'store@okaxis', isDefault: true, verified: true, createdAt: iso(-30) },
};

describe('buildAdminTransactions', () => {
  const data = buildAdminTransactions({ orders, kycs, payouts, adjustments, defaultAccounts, days: 30, now });

  it('joins orders with membership, payouts and refunds; excludes out-of-range orders', () => {
    expect(data.rows).toHaveLength(3);
    const r1 = data.rows.find((r) => r.orderNumber === 'ORD-1')!;
    expect(r1.storeName).toBe('Artisan Crafts');
    expect(r1.location).toBe('Jaipur, Rajasthan');
    expect(r1.owner.email).toBe('priya@example.in');
    expect(r1.membership.remainingDays).toBe(10);
    expect(r1.bankSettle.canSettle).toBe(true);
    expect(r1.bankSettle.payoutId).toBe('p1');
    expect(r1.refund).toBeNull();

    const r2 = data.rows.find((r) => r.orderNumber === 'ORD-2')!;
    expect(r2.refund).not.toBeNull();
    expect(r2.refund!.amountPaise).toBe(50000);
    expect(r2.refund!.txnId).toBe('REF-1');
    expect(r2.refund!.destination).toBe('store@okaxis');

    const r3 = data.rows.find((r) => r.orderNumber === 'ORD-3')!;
    expect(r3.cancelStatus).toBe('Cancelled');
    expect(r3.bankSettle.status).toBe('NO_PAYOUT');
    expect(r3.bankSettle.canSettle).toBe(false);
  });

  it('aggregates stats and chart series from real rows', () => {
    expect(data.stats.transactions).toBe(3);
    expect(data.stats.paidPaise).toBe(150000);
    expect(data.stats.pendingPayments).toBe(1);
    expect(data.stats.refunds).toBe(1);
    expect(data.stats.refundPaise).toBe(50000);
    expect(data.stats.cancelled).toBe(1);
    expect(data.stats.pendingSettle).toBe(1);
    expect(data.series).toHaveLength(30);
    expect(data.series.reduce((s, d) => s + d.orders, 0)).toBe(3);
    expect(data.series.reduce((s, d) => s + d.paidPaise, 0)).toBe(150000);
  });
});
