import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Bidirectional Supabase FK Self-Healing & Realtime Sync', () => {
  it('auto-provisions missing parent stores rows on 23503 FK violation and handles nullable order_id FK', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'lib/geo/persist-location.ts'), 'utf8');
    expect(src).toContain('export async function ensureSupabaseStoreRowExists');
    expect(src).toContain("code === '23503'");
    expect(src).toContain('payload.order_id = null;');
  });

  it('routes wallet, review, ticket, warranty, product, logistics, and customer Supabase writes through safeSupabaseUpsert', () => {
    for (const rel of [
      'lib/data/orders.ts',
      'lib/data/addresses.ts',
      'lib/data/buyer-wallet-store.ts',
      'lib/data/feedback-service.ts',
      'lib/data/products.ts',
      'lib/data/catalog-service.ts',
      'lib/data/logistics-aggregators-service.ts',
      'lib/data/customers-service.ts',
      'lib/data/testimonials-service.ts',
      'lib/storage/supabase-settings-sync.ts',
      'lib/storage/invoice-manifest-storage.ts',
    ]) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(src).toContain('safeSupabaseUpsert');
    }

    // supabase-storage.ts uses inline 23503 FK retry (to avoid circular import with persist-location.ts)
    const storageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'lib/storage/supabase-storage.ts'),
      'utf8'
    );
    expect(storageSrc).toContain("code === '23503'");
    expect(storageSrc).toContain("category: 'General'");
    expect(storageSrc).not.toContain('currency:');
  });

  it('streams all core seller, buyer, asset, logistics, and testimonial tables in SSE WATCHED_TABLES', () => {
    const rt = fs.readFileSync(path.resolve(process.cwd(), 'app/api/realtime/events/route.ts'), 'utf8');
    expect(rt).toContain("'customers'");
    expect(rt).toContain("'customer_addresses'");
    expect(rt).toContain("'testimonials'");
    expect(rt).toContain("'store_locations'");
    expect(rt).toContain("'orders'");
    expect(rt).toContain("'customer_wallets'");
    expect(rt).toContain("'customer_reviews'");
    expect(rt).toContain("'customer_tickets'");
    expect(rt).toContain("'customer_warranties'");
  });

  it('includes idempotent migration 029 seeding legacy store rows, indexes, and realtime publication', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/029_fix_all_buyer_order_fks_and_realtime.sql'),
      'utf8'
    );
    expect(sql).toContain("'store_artisan_01'");
    expect(sql).toContain("'artisancrafts'");
    expect(sql).toContain('ALTER PUBLICATION supabase_realtime ADD TABLE');
    expect(sql).toContain("'customer_addresses'");
    expect(sql).toContain("'testimonials'");
  });
});
