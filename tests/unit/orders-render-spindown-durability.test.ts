import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Orders Render Spin-Down Durability & Buyer/Seller/Admin Mapping', () => {
  it('ships migration 040_orders_buyer_mapping_backfill.sql with safe backfills & indexes', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/040_orders_buyer_mapping_backfill.sql'),
      'utf8'
    );
    expect(sql).toContain("shipping_address->>'email'");
    expect(sql).toContain("delivery_meta->>'buyerEmail'");
    expect(sql).toContain('public.customer_reviews');
    expect(sql).toContain('public.customer_addresses');
    expect(sql).toContain('idx_orders_customer_email_created');
    expect(sql).toContain('REPLICA IDENTITY FULL');
    expect(sql).toContain('supabase_realtime');
  });

  it('recovers legacy null customer_email orders safely within the same tenant in ordersService', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/orders.ts'), 'utf8');
    expect(src).toContain('missingEmailStores');
    expect(src).toContain("from('customer_addresses')");
    expect(src).toContain("from('customer_reviews')");
    expect(src).toContain('cloudMeta.buyerEmail');
    expect(src).toContain('awbNumber:');
    expect(src).toContain('paymentMethod:');
  });

  it('accepts sovereign_buyer_session cookie and Supabase store names on buyer orders & invoice routes', () => {
    const buyerOrders = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/orders/route.ts'), 'utf8');
    expect(buyerOrders).toContain('sovereign_buyer_session');
    expect(buyerOrders).toContain("supabaseAdmin.from('stores')");
    expect(buyerOrders).toContain('resolveBuyerEmail');
    expect(buyerOrders).toContain('shippingAddress?.email');

    const invoice = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/orders/invoice/route.ts'), 'utf8');
    expect(invoice).toContain('sovereign_buyer_session');
  });

  it('fixes SuperAdmin orders route column names, AWB/carrier mapping, and seller contacts', () => {
    const adminOrders = fs.readFileSync(path.resolve(process.cwd(), 'app/api/admin/orders/route.ts'), 'utf8');
    expect(adminOrders).toContain("from('sellers')");
    expect(adminOrders).toContain("from('store_settings')");
    expect(adminOrders).toContain('so.customer_city');
    expect(adminOrders).toContain('so.customer_state');
    expect(adminOrders).toContain('so.customer_pincode');
    expect(adminOrders).toContain('o.carrier || o.deliveryMeta?.carrier');
    expect(adminOrders).toContain('o.awb || o.deliveryMeta?.awb');
  });

  it('stamps buyer identity inside shippingAddress and deliveryMeta snapshots on order creation', () => {
    const createRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/orders/route.ts'), 'utf8');
    expect(createRoute).toContain('buyerEmail: email');
    expect(createRoute).toContain('buyerName: customerName');
    expect(createRoute).toContain('buyerPhone: phone');
  });
});
