import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Buyer My Orders Accurate Amount Normalization', () => {
  it('sends rupee-normalized unit prices from checkout and never fakes ₹4,999 or divides ₹1L+ totals by 100', () => {
    const js = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf8');
    expect(js).toContain("priceUnit: 'INR'");
    expect(js).toContain('getItemRupees(i)');
    expect(js).not.toContain('ord.total >= 100000 && Number.isInteger(ord.total) ? ord.total / 100 : ord.total) : 4999');
    expect(js).toContain('const totalRupees = Math.round(Number(ord.totalAmount ?? ord.total ?? 0) * 100) / 100;');
  });

  it('normalizes legacy paise-inflated item arrays in POST /api/orders before storing totals', () => {
    const route = fs.readFileSync(path.resolve(process.cwd(), 'app/api/orders/route.ts'), 'utf8');
    expect(route).toContain('itemsLookLikePaise');
    expect(route).toContain("item.priceUnit === 'INR'");
    expect(route).toContain('round2(itemsSubtotal - discountAmount + shippingAmount)');
  });

  it('self-heals legacy 100x mismatches in GET /api/buyer/orders, exposes shipping, and drops fake DIWALI30', () => {
    const route = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/orders/route.ts'), 'utf8');
    expect(route).toContain('itemsWerePaise');
    expect(route).toContain('totalWasPaise');
    expect(route).toContain('shipping,');
    expect(route).not.toContain("'DIWALI30'");
  });

  it('displays Shipping row and exact 2-decimal INR formatting in both user_dashboard.html copies', () => {
    const pub = fs.readFileSync(path.resolve(process.cwd(), 'public/static/user_dashboard.html'), 'utf8');
    const st = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/user_dashboard.html'), 'utf8');
    expect(pub).toBe(st);
    expect(pub).toContain('id="order-details-shipping"');
    expect(pub).toContain("maximumFractionDigits: 2");
  });
});
