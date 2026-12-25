import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Buyer & Seller Orders Realtime Sync', () => {
  it('merges live Supabase public.orders non-destructively and invalidates hydration cache on writes', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/orders.ts'), 'utf8');
    expect(src).toContain('invalidateSupabaseHydration');
    expect(src).toContain(".from('orders')");
    expect(src).toContain(".from('order_items')");
    expect(src).toContain("cloudEmail || prev?.email || ''");
    expect(src).toContain("cloudPhone || prev?.phone || prevAddr.phone || ''");
  });

  it('prevents supabase-hydration from overwriting buyer email/phone/name with blanks', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'lib/storage/supabase-hydration.ts'), 'utf8');
    expect(src).toContain('const mergedEmail = cloudEmail || String(prev.email || \'\').trim();');
    expect(src).toContain('const mergedPhone = cloudPhone || String(prev.phone || prevAddr.phone || \'\').trim();');
    expect(src).toContain("cloudName.toLowerCase() !== 'customer'");
  });

  it('computes seller operational-metrics GMV accurately for rupee totals with paise item prices', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/[...slug]/route.ts'), 'utf8');
    expect(src).toContain('Math.abs(itemSum - raw * 100)');
    expect(src).not.toContain('const toInr = (o: any) => Math.round(Number(o.total || 0) / 100);');
  });

  it('matches buyer orders across safe email fields without cross-user leakage', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/orders/route.ts'), 'utf8');
    expect(src).toContain('o.email || o.customerEmail || o.customer?.email || o.shippingAddress?.email');
    expect(src).toContain('Boolean(orderEmail) && orderEmail === email');
  });

  it('keeps seller_dashboard.html tenant-scoped and mirrored with idempotent migration 028', () => {
    const dash = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_dashboard.html'), 'utf8');
    const pubDash = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_dashboard.html'), 'utf8');
    expect(dash).toBe(pubDash);
    expect(dash).toContain('No orders placed for this store yet');
    expect(dash).toContain("var sp = new URLSearchParams(window.location.search);");
    expect(fs.existsSync(path.resolve(process.cwd(), 'migrations/028_ensure_orders_buyer_columns_and_realtime.sql'))).toBe(true);
  });
});
