import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  SELLER_SESSION_COOKIE,
  signSellerToken,
  resolveSellerTargetStoreId,
  resolveSellerTargetStoreIdFromForm,
} from '@/lib/auth/seller-auth';

function makeReq(url: string, cookieStoreId?: string, headers?: Record<string, string>) {
  const token = cookieStoreId
    ? signSellerToken({ email: `${cookieStoreId}@test.in`, storeId: cookieStoreId })
    : undefined;
  const h = new Map<string, string>();
  if (headers) {
    for (const [k, v] of Object.entries(headers)) h.set(k.toLowerCase(), v);
  }
  if (token) h.set('cookie', `${SELLER_SESSION_COOKIE}=${encodeURIComponent(token)}`);
  return {
    url,
    cookies: {
      get: (name: string) => (name === SELLER_SESSION_COOKIE && token ? { value: token } : undefined),
    },
    headers: {
      get: (name: string) => h.get(name.toLowerCase()) || null,
    },
  };
}

describe('Strict Multi-Tenant Cookie-Wins Isolation', () => {
  it('forces signed seller session cookie over conflicting ?storeId=, x-store-id, and body.storeId', () => {
    const req = makeReq(
      'https://seller.test/api/seller/customers?storeId=victim-store',
      'store-alpha',
      { 'x-store-id': 'victim-store' }
    );
    expect(resolveSellerTargetStoreId(req, { storeId: 'victim-store' })).toBe('store-alpha');
  });

  it('forces signed seller session cookie over multipart FormData storeId on uploads', () => {
    const req = makeReq('https://seller.test/api/upload?storeId=victim-store', 'store-beta');
    const fd = new FormData();
    fd.set('storeId', 'victim-store');
    expect(resolveSellerTargetStoreIdFromForm(req, fd)).toBe('store-beta');
  });

  it('falls back to explicit storeId only when no seller cookie is present', () => {
    const req = makeReq('https://seller.test/api/seller/context?storeId=demo-store');
    expect(resolveSellerTargetStoreId(req)).toBe('demo-store');
  });

  it('verifies core seller, upload, catalog, logistics, customer, and order routes use cookie-wins isolation', () => {
    const routes = [
      'app/api/upload/route.ts',
      'app/api/seller/context/route.ts',
      'app/api/seller/[...slug]/route.ts',
      'app/api/seller/customers/route.ts',
      'app/api/seller/customers/action/route.ts',
      'app/api/seller/customers/export/route.ts',
      'app/api/seller/logistics/aggregators/route.ts',
      'app/api/seller/logistics/export/route.ts',
      'app/api/seller/kyc/route.ts',
      'app/api/seller/kyc/upload/route.ts',
      'app/api/seller/invoice-settings/route.ts',
      'app/api/seller/invoice-settings/upload/route.ts',
      'app/api/seller/orders/delivery/route.ts',
      'app/api/seller/orders/invoice/route.ts',
      'app/api/seller/catalog/upload-media/route.ts',
      'app/api/seller/catalog/bulk-upload/route.ts',
      'app/api/seller/catalog/compress-image/route.ts',
      'app/api/seller/catalog/import-url/route.ts',
      'app/api/seller/catalog/mirror-images/route.ts',
      'app/api/seller/catalog/[id]/block/route.ts',
      'app/api/seller/catalog/[id]/cover-photo/route.ts',
      'app/api/seller/catalog/[id]/images/route.ts',
      'app/api/seller/ai-agents/route.ts',
      'app/api/seller/ai-agents/export/route.ts',
      'app/api/seller/testimonials/route.ts',
    ];
    for (const rel of routes) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(
        /resolveSellerTargetStoreId|resolveAuthenticatedSellerStoreId/.test(src),
        `${rel} must enforce seller session isolation`
      ).toBe(true);
    }

    const ordersRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/data/orders/route.ts'), 'utf8');
    expect(ordersRoute).toContain('resolveAuthenticatedSellerStoreId');
    expect(ordersRoute).toContain('resolveAdminSession');
  });

  it('includes idempotent migration 030 with tenant composite indexes, RLS, and orphan audit view', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/030_strict_multitenant_isolation_and_rls.sql'),
      'utf8'
    );
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('v_multitenant_orphan_audit');
    expect(sql).toContain('idx_orders_store_id_created');
    expect(sql).toContain('idx_store_assets_store_type');
    expect(sql).toContain('idx_logistics_agg_store_id');
  });
});
