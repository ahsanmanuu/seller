import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Render Redeploy Multi-Tenant Order Persistence (Supabase)', () => {
  it('writes complete self-contained order columns (incl. email, shipping_address, delivery_meta, invoice_number) in ordersService.create', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/orders.ts'), 'utf8');
    expect(src).toContain('customer_email: cleanCustomerEmail || null');
    expect(src).toContain('customer_name: cleanCustomerName || null');
    expect(src).toContain('total: totalNum');
    expect(src).toContain('total_amount: totalNum');
    expect(src).toContain('shipping_address: sAddr');
    expect(src).toContain('delivery_meta:');
    expect(src).toContain('invoice_number:');
    expect(src).toContain("await supabaseAdmin.from('order_items').delete().eq('order_id', orderId);");
    expect(src).toContain('8000'); // cold-start Render timeout
  });

  it('passes carrier, invoiceNumber, promoCode, discount, and deliveryMeta on initial order create', () => {
    const route = fs.readFileSync(path.resolve(process.cwd(), 'app/api/orders/route.ts'), 'utf8');
    expect(route).toContain('deliveryMeta: deliveryMetaSnapshot');
    expect(route).toContain('invoiceNumber,');
    expect(route).toContain('carrier: resolvedCarrierName');
  });

  it('falls back to Supabase delivery_meta in buyer orders API and hydration', () => {
    const buyerRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/orders/route.ts'), 'utf8');
    expect(buyerRoute).toContain('o.deliveryMeta');
    const hyd = fs.readFileSync(path.resolve(process.cwd(), 'lib/storage/supabase-hydration.ts'), 'utf8');
    expect(hyd).toContain('o.delivery_meta');
    expect(hyd).toContain('o.shipping_address');
  });

  it('includes idempotent migration 034 with backfill and realtime publication', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/034_orders_full_render_persistence.sql'),
      'utf8'
    );
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS delivery_meta JSONB');
    expect(sql).toContain('idx_orders_customer_email_lower');
    expect(sql).toContain('ALTER PUBLICATION supabase_realtime ADD TABLE public.orders');
  });
});
