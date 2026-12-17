-- =========================================================================
-- MIGRATION 014: UNIFIED STORAGE BUCKETS, SCHEMA HARDENING & REALTIME SYNC
-- Idempotent migration for SellerHub (User, Seller, SuperAdmin, Storage).
-- Safe to run via `npm run db:migrate` or Supabase SQL Editor.
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -------------------------------------------------------------------------
-- 1. STORAGE BUCKETS (User, Seller, SuperAdmin Isolation)
-- -------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES
  ('product-images', 'product-images', true, 52428800),
  ('store-assets', 'store-assets', true, 52428800),
  ('order-documents', 'order-documents', false, 52428800),
  ('user-avatars', 'user-avatars', true, 10485760),
  ('kyc-documents', 'kyc-documents', false, 20971520),
  ('admin-assets', 'admin-assets', false, 52428800)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit;

-- Public read policies for public CDN buckets
DROP POLICY IF EXISTS "public_read_product_images" ON storage.objects;
CREATE POLICY "public_read_product_images"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "public_read_store_assets" ON storage.objects;
CREATE POLICY "public_read_store_assets"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'store-assets');

DROP POLICY IF EXISTS "public_read_user_avatars" ON storage.objects;
CREATE POLICY "public_read_user_avatars"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'user-avatars');

-- Service role full access for all buckets
DROP POLICY IF EXISTS "service_role_all_storage_objects" ON storage.objects;
CREATE POLICY "service_role_all_storage_objects"
  ON storage.objects FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- -------------------------------------------------------------------------
-- 2. ALIGN LIVE TABLES WITH ALL RUNTIME COLUMNS
-- -------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.stores
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS favicon_url text,
  ADD COLUMN IF NOT EXISTS gstin text,
  ADD COLUMN IF NOT EXISTS custom_domain text,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS theme_id text,
  ADD COLUMN IF NOT EXISTS metrics jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS is_published boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_url text,
  ADD COLUMN IF NOT EXISTS last_published_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

ALTER TABLE IF EXISTS public.sellers
  ADD COLUMN IF NOT EXISTS password_hash text,
  ADD COLUMN IF NOT EXISTS password_salt text,
  ADD COLUMN IF NOT EXISTS payment_verified boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS utr_number text;

ALTER TABLE IF EXISTS public.store_settings
  ADD COLUMN IF NOT EXISTS id text,
  ADD COLUMN IF NOT EXISTS store_name text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS favicon_url text,
  ADD COLUMN IF NOT EXISTS currency text DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS locale text DEFAULT 'en-IN',
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS social_links jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS payment_methods jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS policies jsonb DEFAULT '{}'::jsonb;

ALTER TABLE IF EXISTS public.products
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS brand text,
  ADD COLUMN IF NOT EXISTS manufacturer text,
  ADD COLUMN IF NOT EXISTS packer text,
  ADD COLUMN IF NOT EXISTS importer text,
  ADD COLUMN IF NOT EXISTS dimensions text,
  ADD COLUMN IF NOT EXISTS weight text,
  ADD COLUMN IF NOT EXISTS specifications jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS cover_image_url text,
  ADD COLUMN IF NOT EXISTS image_details jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS variants jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS video_aspect_ratio text DEFAULT '16:9',
  ADD COLUMN IF NOT EXISTS cost_price numeric(12, 2),
  ADD COLUMN IF NOT EXISTS margin_percent numeric(6, 2),
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS gst_rate numeric(5, 2),
  ADD COLUMN IF NOT EXISTS weight_grams numeric,
  ADD COLUMN IF NOT EXISTS dimensions_cm jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS source_domain text,
  ADD COLUMN IF NOT EXISTS imported_from text,
  ADD COLUMN IF NOT EXISTS is_cod_available boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS warranty text,
  ADD COLUMN IF NOT EXISTS warranty_details text,
  ADD COLUMN IF NOT EXISTS return_policy text,
  ADD COLUMN IF NOT EXISTS dispatch_time text,
  ADD COLUMN IF NOT EXISTS delivery_time text,
  ADD COLUMN IF NOT EXISTS store_assured_tag text,
  ADD COLUMN IF NOT EXISTS material text,
  ADD COLUMN IF NOT EXISTS craft_technique text,
  ADD COLUMN IF NOT EXISTS origin text,
  ADD COLUMN IF NOT EXISTS gi_tag_status text,
  ADD COLUMN IF NOT EXISTS artisan_guild text,
  ADD COLUMN IF NOT EXISTS care_instructions text,
  ADD COLUMN IF NOT EXISTS material_icon text,
  ADD COLUMN IF NOT EXISTS certified_purity text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS total numeric(12, 2),
  ADD COLUMN IF NOT EXISTS awb text,
  ADD COLUMN IF NOT EXISTS fulfillment_status text DEFAULT 'unfulfilled',
  ADD COLUMN IF NOT EXISTS shipping_address jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS billing_address jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS source text DEFAULT 'storefront',
  ADD COLUMN IF NOT EXISTS invoice_number text,
  ADD COLUMN IF NOT EXISTS promo_code text,
  ADD COLUMN IF NOT EXISTS discount numeric(12, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_meta jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

ALTER TABLE IF EXISTS public.store_assets
  ADD COLUMN IF NOT EXISTS storage_bucket text DEFAULT 'store-assets',
  ADD COLUMN IF NOT EXISTS storage_type text DEFAULT 'supabase_storage';

ALTER TABLE IF EXISTS public.order_invoices
  ADD COLUMN IF NOT EXISTS storage_bucket text DEFAULT 'order-documents',
  ADD COLUMN IF NOT EXISTS storage_path text,
  ADD COLUMN IF NOT EXISTS invoice_data jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- -------------------------------------------------------------------------
-- 3. MISSING OPERATIONAL TABLES (Media Index, Manifest Slips, Blueprints, Admin State)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_media_assets (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  store_id text NOT NULL,
  file_name text NOT NULL,
  url text NOT NULL,
  relative_path text NOT NULL DEFAULT '',
  asset_type text NOT NULL DEFAULT 'media',
  mime_type text NOT NULL DEFAULT 'image/png',
  size integer NOT NULL DEFAULT 0,
  is_video boolean NOT NULL DEFAULT false,
  storage_type text NOT NULL DEFAULT 'supabase_storage',
  storage_bucket text DEFAULT 'store-assets',
  owner_role text DEFAULT 'SELLER',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_store_media_assets_store_id ON public.store_media_assets (store_id);
ALTER TABLE public.store_media_assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "store_media_assets_service_role_all" ON public.store_media_assets;
CREATE POLICY "store_media_assets_service_role_all"
  ON public.store_media_assets FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.order_manifests (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_id text NOT NULL,
  order_number text NOT NULL,
  store_id text NOT NULL,
  carrier text,
  awb_number text,
  slip_type text NOT NULL DEFAULT 'DISPATCH_MANIFEST',
  storage_bucket text NOT NULL DEFAULT 'order-documents',
  storage_path text NOT NULL,
  storage_url text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, slip_type)
);
CREATE INDEX IF NOT EXISTS idx_order_manifests_store_id ON public.order_manifests (store_id);
CREATE INDEX IF NOT EXISTS idx_order_manifests_order_id ON public.order_manifests (order_id);
ALTER TABLE public.order_manifests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "order_manifests_service_role_all" ON public.order_manifests;
CREATE POLICY "order_manifests_service_role_all"
  ON public.order_manifests FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.store_blueprints (
  store_id text PRIMARY KEY,
  store_name text NOT NULL DEFAULT '',
  blueprint jsonb NOT NULL DEFAULT '{}'::jsonb,
  data_source_mode text NOT NULL DEFAULT 'sample',
  selected_page_id text DEFAULT 'page_home',
  version integer NOT NULL DEFAULT 1,
  last_edited_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.store_blueprints ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "store_blueprints_service_role_all" ON public.store_blueprints;
CREATE POLICY "store_blueprints_service_role_all"
  ON public.store_blueprints FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.published_deployments (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  store_id text NOT NULL,
  store_slug text NOT NULL,
  url text NOT NULL,
  port integer NOT NULL DEFAULT 4100,
  pages_generated jsonb DEFAULT '[]'::jsonb,
  published_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_published_deployments_store_id ON public.published_deployments (store_id);
ALTER TABLE public.published_deployments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "published_deployments_service_role_all" ON public.published_deployments;
CREATE POLICY "published_deployments_service_role_all"
  ON public.published_deployments FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id text PRIMARY KEY,
  store_id text NOT NULL DEFAULT 'artisancrafts',
  user_email text NOT NULL,
  product_id text NOT NULL,
  title text NOT NULL,
  price integer NOT NULL DEFAULT 0,
  base_price integer NOT NULL DEFAULT 0,
  image text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Masterpiece',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_email ON public.wishlist_items (user_email);
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "wishlist_items_service_role_all" ON public.wishlist_items;
CREATE POLICY "wishlist_items_service_role_all"
  ON public.wishlist_items FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  actor_email text NOT NULL DEFAULT 'superadmin@sellerhub.in',
  action text NOT NULL,
  target_type text NOT NULL DEFAULT 'system',
  target_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_audit_logs_service_role_all" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_service_role_all"
  ON public.admin_audit_logs FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Ensure sync_app_state supports (namespace, scope_key, payload) even if 011 created (key, content)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'sync_app_state'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'sync_app_state' AND column_name = 'namespace'
    ) THEN
      ALTER TABLE public.sync_app_state
        ADD COLUMN IF NOT EXISTS namespace text,
        ADD COLUMN IF NOT EXISTS scope_key text,
        ADD COLUMN IF NOT EXISTS payload jsonb DEFAULT '{}'::jsonb;
      ALTER TABLE public.sync_app_state ALTER COLUMN key DROP NOT NULL;
      ALTER TABLE public.sync_app_state ALTER COLUMN content DROP NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_sync_app_state_ns_scope
        ON public.sync_app_state (namespace, scope_key);
    END IF;
  END IF;
END $$;

-- -------------------------------------------------------------------------
-- 4. ENABLE SUPABASE REALTIME PUBLICATION ON CORE TABLES
-- -------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
  realtime_tables text[] := ARRAY[
    'stores', 'sellers', 'buyer_accounts', 'customers',
    'products', 'orders', 'order_items', 'order_invoices',
    'order_tracking_events', 'order_manifests', 'store_settings',
    'store_themes', 'store_assets', 'customer_addresses',
    'customer_tickets', 'customer_warranties', 'customer_wallets',
    'wallet_transactions', 'customer_reviews'
  ];
BEGIN
  FOREACH tbl IN ARRAY realtime_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      EXCEPTION WHEN duplicate_object THEN
        NULL;
      WHEN OTHERS THEN
        NULL;
      END;
    END IF;
  END LOOP;
END $$;
