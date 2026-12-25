-- =============================================================================
-- Migration 031: Tamper-Proof Seller Credentials Vault, Complete Store Asset
--               Schemas, Bare Unique Keys for PostgREST Upserts & Storage Buckets
-- Idempotent & additive: safe to run multiple times; preserves all existing data.
-- =============================================================================

-- 1. Dedicated seller_credentials_vault (never overwritten by branding/location/settings edits)
CREATE TABLE IF NOT EXISTS public.seller_credentials_vault (
  email TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  store_slug TEXT NOT NULL,
  store_name TEXT,
  phone TEXT,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  auth_user_id UUID,
  onboarding_status TEXT DEFAULT 'IN_PROGRESS',
  onboarding_step INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_seller_cred_vault_store_id ON public.seller_credentials_vault (store_id);
CREATE INDEX IF NOT EXISTS idx_seller_cred_vault_store_slug ON public.seller_credentials_vault (store_slug);

ALTER TABLE public.seller_credentials_vault ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'seller_credentials_vault'
      AND policyname = 'seller_credentials_vault_service_role_all'
  ) THEN
    CREATE POLICY seller_credentials_vault_service_role_all
      ON public.seller_credentials_vault
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END $$;

-- 2. Ensure public.sellers has credential + location columns AND bare UNIQUE index on email
--    (PostgREST upsert `onConflict: 'email'` REQUIRES a bare column constraint/index, not lower(email)!)
ALTER TABLE IF EXISTS public.sellers
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS password_salt TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

DO $$
BEGIN
  IF to_regclass('public.sellers') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_indexes
       WHERE schemaname = 'public'
         AND tablename = 'sellers'
         AND indexdef ~* 'UNIQUE.*\(email\)'
     )
     AND NOT EXISTS (
       SELECT 1 FROM public.sellers GROUP BY email HAVING COUNT(*) > 1 LIMIT 1
     ) THEN
    BEGIN
      CREATE UNIQUE INDEX sellers_email_bare_unique_idx ON public.sellers (email);
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'sellers bare unique email index skipped: %', SQLERRM;
    END;
  END IF;
END $$;

-- 3. Backfill seller_credentials_vault from existing public.sellers & public.stores rows
DO $$
BEGIN
  IF to_regclass('public.sellers') IS NOT NULL THEN
    INSERT INTO public.seller_credentials_vault (
      email, store_id, store_slug, store_name, phone, password_hash, password_salt, onboarding_status, onboarding_step
    )
    SELECT
      LOWER(BTRIM(s.email)),
      COALESCE(NULLIF(s.store_id, ''), 'artisancrafts'),
      COALESCE(NULLIF(s.store_id, ''), 'artisancrafts'),
      COALESCE(s.store_name, s.full_name, s.store_id),
      s.phone,
      s.password_hash,
      s.password_salt,
      COALESCE(s.onboarding_status, 'IN_PROGRESS'),
      COALESCE(s.onboarding_step, 1)
    FROM public.sellers s
    WHERE s.email IS NOT NULL
      AND s.password_hash IS NOT NULL
      AND s.password_salt IS NOT NULL
    ON CONFLICT (email) DO NOTHING;
  END IF;

  IF to_regclass('public.stores') IS NOT NULL THEN
    INSERT INTO public.seller_credentials_vault (
      email, store_id, store_slug, store_name, phone, password_hash, password_salt
    )
    SELECT
      LOWER(BTRIM(st.owner_email)),
      st.id,
      COALESCE(NULLIF(st.slug, ''), st.id),
      st.name,
      st.phone,
      COALESCE(st.preferences->'_sellerAuth'->>'passwordHash', st.settings->'_sellerAuth'->>'passwordHash'),
      COALESCE(st.preferences->'_sellerAuth'->>'salt', st.settings->'_sellerAuth'->>'salt')
    FROM public.stores st
    WHERE st.owner_email IS NOT NULL
      AND COALESCE(st.preferences->'_sellerAuth'->>'passwordHash', st.settings->'_sellerAuth'->>'passwordHash') IS NOT NULL
      AND COALESCE(st.preferences->'_sellerAuth'->>'salt', st.settings->'_sellerAuth'->>'salt') IS NOT NULL
    ON CONFLICT (email) DO NOTHING;
  END IF;
END $$;

-- 4. Ensure public.stores & public.store_settings columns exist (NO currency on public.stores!)
ALTER TABLE IF EXISTS public.stores
  ADD COLUMN IF NOT EXISTS owner_email TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

ALTER TABLE IF EXISTS public.store_settings
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- 5. Ensure all 6 multi-tenant Supabase Storage buckets exist
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('store-assets', 'store-assets', true),
  ('product-images', 'product-images', true),
  ('user-avatars', 'user-avatars', true),
  ('order-documents', 'order-documents', false),
  ('kyc-documents', 'kyc-documents', false),
  ('admin-assets', 'admin-assets', false)
ON CONFLICT (id) DO NOTHING;

-- 6. Ensure seller_credentials_vault joins realtime publication safely
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'seller_credentials_vault'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.seller_credentials_vault;
  END IF;
END $$;
