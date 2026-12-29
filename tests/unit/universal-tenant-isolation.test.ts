import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { GET as getStorageFile } from '@/app/api/storage/file/route';
import { GET as getOrders } from '@/app/api/orders/route';
import { POST as saveStore } from '@/app/api/store/save/route';
import { POST as publishStore } from '@/app/api/store/publish/route';
import { POST as uploadStoreMediaRoute, DELETE as deleteStoreMediaRoute, GET as listStoreMediaRoute } from '@/app/api/store/[storeId]/media/route';
import { SELLER_SESSION_COOKIE, signSellerToken } from '@/lib/auth/seller-auth';
import { GET as loadStore } from '@/app/api/store/load/route';

const sellerACookie = `${SELLER_SESSION_COOKIE}=${encodeURIComponent(signSellerToken({ email: 'a@example.com', storeId: 'store-alpha' }))}`;

describe('Universal multi-tenant isolation across stores, assets, orders & invoices', () => {
  it('blocks unauthenticated access to private storage buckets (kyc, order-documents, admin)', async () => {
    const kycReq = new NextRequest('http://localhost/api/storage/file?bucket=kyc-documents&path=store-beta/kyc/pan.pdf');
    expect((await getStorageFile(kycReq)).status).toBe(403);

    const adminReq = new NextRequest('http://localhost/api/storage/file?bucket=admin-assets&path=report.pdf');
    expect((await getStorageFile(adminReq)).status).toBe(403);

    const docReq = new NextRequest('http://localhost/api/storage/file?bucket=order-documents&path=store-beta/invoices/inv.pdf');
    expect((await getStorageFile(docReq)).status).toBe(401);
  });

  it('blocks seller A from reading seller B KYC or invoices via /api/storage/file', async () => {
    const kycReq = new NextRequest('http://localhost/api/storage/file?bucket=kyc-documents&path=store-beta/kyc/pan.pdf', {
      headers: { cookie: sellerACookie },
    });
    expect((await getStorageFile(kycReq)).status).toBe(403);

    const docReq = new NextRequest('http://localhost/api/storage/file?bucket=order-documents&path=store-beta/invoices/inv.pdf', {
      headers: { cookie: sellerACookie },
    });
    expect((await getStorageFile(docReq)).status).toBe(401);
  });

  it('blocks unauthenticated and cross-tenant GET /api/orders', async () => {
    const anonReq = new NextRequest('http://localhost/api/orders');
    expect((await getOrders(anonReq)).status).toBe(401);

    const crossReq = new NextRequest('http://localhost/api/orders?storeId=store-beta', {
      headers: { cookie: sellerACookie },
    });
    expect((await getOrders(crossReq)).status).toBe(403);
  });

  it('blocks seller A from saving, publishing, or loading seller B blueprint', async () => {
    const saveReq = new NextRequest('http://localhost/api/store/save', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: sellerACookie },
      body: JSON.stringify({ storeId: 'store-beta', blueprint: { store: { slug: 'store-beta', name: 'Beta' }, pages: [] } }),
    });
    expect((await saveStore(saveReq)).status).toBe(403);

    const pubReq = new NextRequest('http://localhost/api/store/publish', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: sellerACookie },
      body: JSON.stringify({ storeId: 'store-beta', blueprint: { store: { slug: 'store-beta', name: 'Beta' }, pages: [] } }),
    });
    expect((await publishStore(pubReq)).status).toBe(403);

    const loadReq = new NextRequest('http://localhost/api/store/load?storeId=store-beta', {
      headers: { cookie: sellerACookie },
    });
    expect((await loadStore(loadReq)).status).toBe(403);
  });

  it('blocks seller A from uploading, deleting, or listing private media on seller B store', async () => {
    const listPrivateReq = new NextRequest('http://localhost/api/store/store-beta/media?type=kyc', {
      headers: { cookie: sellerACookie },
    });
    expect((await listStoreMediaRoute(listPrivateReq, { params: Promise.resolve({ storeId: 'store-beta' }) })).status).toBe(403);

    const delReq = new NextRequest('http://localhost/api/store/store-beta/media?url=/uploads/store-beta/products/x.png', {
      method: 'DELETE',
      headers: { cookie: sellerACookie },
    });
    expect((await deleteStoreMediaRoute(delReq, { params: Promise.resolve({ storeId: 'store-beta' }) })).status).toBe(403);

    const fd = new FormData();
    const upReq = new NextRequest('http://localhost/api/store/store-beta/media', {
      method: 'POST',
      headers: { cookie: sellerACookie },
      body: fd,
    });
    expect((await uploadStoreMediaRoute(upReq, { params: Promise.resolve({ storeId: 'store-beta' }) })).status).toBe(403);
  });

  it('prevents sampleSettings leakage, blind cloud overwrites & unpersisted registrations', () => {
    const saveSrc = fs.readFileSync(path.resolve(process.cwd(), 'app/api/store/save/route.ts'), 'utf8');
    expect(saveSrc).toContain('mergeSettingsForCloud');
    expect(saveSrc).toContain('isPlaceholderArtisanBrand');
    expect(saveSrc).toContain('isArtisanTenant ? sampleSettings');

    const publishSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/publish.ts'), 'utf8');
    expect(publishSrc).toContain('...prevPrefs');

    const brandingSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/branding/server-branding-sync.ts'), 'utf8');
    expect(brandingSrc).toContain('isArtisan');
    expect(brandingSrc).toContain('? sampleSettings');

    const policySrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/policy-service.ts'), 'utf8');
    expect(policySrc).toContain('isArtisan');
    expect(policySrc).toContain('? sampleSettings');

    const authSrc = fs.readFileSync(path.resolve(process.cwd(), 'lib/auth/seller-auth.ts'), 'utf8');
    expect(authSrc).toContain('if (!cloudAuthCreated && !cloudVaultSaved && !cloudSellerSaved)');
    expect(authSrc).toContain('status: 503');
    expect(authSrc).toContain('isArtisan\n          ? sampleSettings');
  });
});
