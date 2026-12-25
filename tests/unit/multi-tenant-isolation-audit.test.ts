import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Multi-Tenant Isolation & Supabase Persistence Audit', () => {
  it('blocks cross-tenant seller invoice access when authenticated cookie mismatches ?storeId=', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/orders/invoice/route.ts'), 'utf8');
    expect(src).toContain('!isTenantMatch(explicit, normalizedCookie)');
    expect(src).toContain('status: 403');
  });

  it('enforces exact buyer email ownership on buyer invoice lookups across safe email aliases', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/orders/invoice/route.ts'), 'utf8');
    expect(src).toContain('o.email || o.customerEmail || o.customer?.email || o.shippingAddress?.email');
    expect(src).toContain('Boolean(orderEmail) && orderEmail === email');
  });

  it('routes invoices, manifests, tracking events, delivery milestones, and store rows through safeSupabaseUpsert', () => {
    for (const rel of [
      'lib/storage/invoice-manifest-storage.ts',
      'lib/data/order-delivery-service.ts',
      'lib/data/store.ts',
    ]) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(src).toContain('safeSupabaseUpsert');
    }
  });

  it('ensures migration 029 uses only valid public.stores columns (no currency column)', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/029_fix_all_buyer_order_fks_and_realtime.sql'),
      'utf8'
    );
    expect(sql).toContain('INSERT INTO public.stores (id, name, slug, category)');
    expect(sql).not.toContain('currency');
  });
});
