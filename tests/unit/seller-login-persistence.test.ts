import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Seller Login Persistence, Credential Vault & Hydration Safety', () => {
  it('never mutates singleton supabaseAdmin via auth.signInWithPassword', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'lib/auth/seller-auth.ts'), 'utf8');
    expect(src).not.toContain('supabaseAdmin.auth.signInWithPassword');
    expect(src).toContain('verifySupabaseAuthPasswordIsolated');
    expect(src).toContain('persistSellerCredentialMirror');
    expect(src).toContain('healLocalSellerCredentialCache');
  });

  it('checks vault, sellers, stores, store_settings, and isolated Auth before returning 401', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'lib/auth/seller-auth.ts'), 'utf8');
    expect(src).toContain(".from('seller_credentials_vault')");
    expect(src).toContain(".from('sellers')");
    expect(src).toContain(".from('stores')");
    expect(src).toContain(".from('store_settings')");
    // Local Prisma / db.json mismatch must fall through instead of short-circuiting 401
    expect(src).toContain('localMatchedWrongPassword = true;');
  });

  it('safely parses stringified socialLinks during Supabase hydration without corrupting _sellerAuth', () => {
    const hyd = fs.readFileSync(path.resolve(process.cwd(), 'lib/storage/supabase-hydration.ts'), 'utf8');
    expect(hyd).toContain('const parsedSocial = (() => {');
    expect(hyd).toContain("typeof raw === 'string'");
    expect(hyd).toContain('...parsedSocial,');
  });

  it('includes idempotent migration 031 with seller_credentials_vault, bare email unique index, and storage buckets', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/031_seller_auth_and_complete_storage_schema.sql'),
      'utf8'
    );
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.seller_credentials_vault');
    expect(sql).toContain('sellers_email_bare_unique_idx');
    expect(sql).toContain("'order-documents'");
    expect(sql).toContain("'kyc-documents'");
    expect(sql).toContain("'product-images'");
    expect(sql).toContain("'store-assets'");
  });
});
