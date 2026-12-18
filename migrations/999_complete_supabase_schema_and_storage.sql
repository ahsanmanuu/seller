-- =========================================================================
-- MIGRATION 999: COMPLETE CONSOLIDATED SUPABASE DB & STORAGE SCHEMA
-- Creates all missing runtime tables, column hardenings, storage buckets,
-- RLS policies, indexes, and Supabase Realtime publications idempotently.
-- Safe to run repeatedly in Supabase Dashboard -> SQL Editor or via `npm run db:migrate`.
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -------------------------------------------------------------------------
-- 1. STORAGE BUCKETS & ACCESS POLICIES (User, Seller, SuperAdmin Isolation)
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

DROP POLICY IF EXISTS "service_role_all_storage_objects" ON storage.objects;
CREATE POLICY "service_role_all_storage_objects"
  ON storage.objects FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- -------------------------------------------------------------------------
-- 2. ALIGN EXISTING LIVE TABLES WITH ALL RUNTIME COLUMNS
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
  ADD COLUMN IF NOT EXISTS id text DEFAULT ('settings_' || gen_random_uuid()::text),
  ADD COLUMN IF NOT EXISTS store_name text NOT NULL DEFAULT 'Sovereign Store',
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS favicon_url text,
  ADD COLUMN IF NOT EXISTS currency text DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS locale text DEFAULT 'en-IN',
  ADD COLUMN IF NOT EXISTS email text DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone text DEFAULT '',
  ADD COLUMN IF NOT EXISTS address text DEFAULT '',
  ADD COLUMN IF NOT EXISTS social_links jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS payment_methods jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS policies jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS settings jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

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
-- 3. CREATE ALL 17 MISSING RUNTIME TABLES (+ SUPPORT TABLES)
-- -------------------------------------------------------------------------

-- 3.1 collections
CREATE TABLE IF NOT EXISTS public.collections (
  id text PRIMARY KEY,
  store_id text NOT NULL,
  title text NOT NULL,
  handle text NOT NULL,
  description_html text DEFAULT '',
  image_url text,
  image_alt text,
  sort_order text NOT NULL DEFAULT 'BEST_SELLING' CHECK (sort_order IN ('BEST_SELLING', 'TITLE_ASC', 'TITLE_DESC', 'PRICE_ASC', 'PRICE_DESC', 'CREATED_DESC', 'MANUAL')),
  template_suffix text DEFAULT '',
  seo_title text,
  seo_description text,
  collection_type text NOT NULL DEFAULT 'SMART' CHECK (collection_type IN ('SMART', 'MANUAL')),
  applied_disjunctively boolean NOT NULL DEFAULT false,
  rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  exclude_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  metafields jsonb NOT NULL DEFAULT '[]'::jsonb,
  manual_product_ids jsonb DEFAULT '[]'::jsonb,
  exclude_product_ids jsonb DEFAULT '[]'::jsonb,
  manual_positions jsonb DEFAULT '{}'::jsonb,
  exclude_applied_disjunctively boolean DEFAULT true,
  publications_count int NOT NULL DEFAULT 1,
  featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_collections_store ON public.collections(store_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_collections_handle ON public.collections(store_id, handle);
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "collections_public_read" ON public.collections;
CREATE POLICY "collections_public_read" ON public.collections FOR SELECT USING (is_published = true);
DROP POLICY IF EXISTS "collections_service_role_all" ON public.collections;
CREATE POLICY "collections_service_role_all" ON public.collections FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.2 collection_products
CREATE TABLE IF NOT EXISTS public.collection_products (
  id text PRIMARY KEY,
  collection_id text NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  product_id text NOT NULL,
  position int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(collection_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_collection_products_collection ON public.collection_products(collection_id, position ASC);
CREATE INDEX IF NOT EXISTS idx_collection_products_product ON public.collection_products(product_id);
ALTER TABLE public.collection_products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "collection_products_public_read" ON public.collection_products;
CREATE POLICY "collection_products_public_read" ON public.collection_products FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.collections c WHERE c.id = collection_products.collection_id AND c.is_published = true)
);
DROP POLICY IF EXISTS "collection_products_service_role_all" ON public.collection_products;
CREATE POLICY "collection_products_service_role_all" ON public.collection_products FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.3 custom_html_components
CREATE TABLE IF NOT EXISTS public.custom_html_components (
  id text PRIMARY KEY,
  store_id text NOT NULL,
  name text NOT NULL,
  category text DEFAULT 'custom',
  description text,
  icon text DEFAULT 'code_blocks',
  html_markup text NOT NULL,
  bootstrap_classes text DEFAULT '',
  custom_css text DEFAULT '',
  custom_js text DEFAULT '',
  custom_attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_custom_html_components_store_id ON public.custom_html_components(store_id);
ALTER TABLE public.custom_html_components ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "custom_html_components_service_role_all" ON public.custom_html_components;
CREATE POLICY "custom_html_components_service_role_all" ON public.custom_html_components FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.4 order_manifests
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
CREATE INDEX IF NOT EXISTS idx_order_manifests_store_id ON public.order_manifests(store_id);
CREATE INDEX IF NOT EXISTS idx_order_manifests_order_id ON public.order_manifests(order_id);
ALTER TABLE public.order_manifests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "order_manifests_service_role_all" ON public.order_manifests;
CREATE POLICY "order_manifests_service_role_all" ON public.order_manifests FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.5 platform_membership_plans
CREATE TABLE IF NOT EXISTS public.platform_membership_plans (
  id text PRIMARY KEY,
  plan_type text NOT NULL UNIQUE,
  name text NOT NULL,
  badge text NOT NULL DEFAULT 'Plan',
  description text NOT NULL DEFAULT '',
  price_inr integer NOT NULL DEFAULT 0,
  annual_discount_percent integer NOT NULL DEFAULT 20,
  duration_days integer NOT NULL DEFAULT 30,
  max_duration_months integer NOT NULL DEFAULT 24,
  allowed_cycles jsonb NOT NULL DEFAULT '["MONTHLY","ANNUAL"]'::jsonb,
  allowed_durations jsonb NOT NULL DEFAULT '[1,3,6,12,24]'::jsonb,
  platform_fee_percent numeric(5,2) NOT NULL DEFAULT 0,
  ai_agents_count integer NOT NULL DEFAULT 2,
  sku_limit text NOT NULL DEFAULT 'Unlimited SKUs',
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  active boolean NOT NULL DEFAULT true,
  highlighted boolean NOT NULL DEFAULT false,
  is_default_starter boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_platform_plans_active_order ON public.platform_membership_plans(active, sort_order);
ALTER TABLE public.platform_membership_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform_plans_service_all" ON public.platform_membership_plans;
CREATE POLICY "platform_plans_service_all" ON public.platform_membership_plans FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "platform_plans_public_read" ON public.platform_membership_plans;
CREATE POLICY "platform_plans_public_read" ON public.platform_membership_plans FOR SELECT USING (active = true);

-- 3.6 platform_promo_codes
CREATE TABLE IF NOT EXISTS public.platform_promo_codes (
  id text PRIMARY KEY,
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric(12,2) NOT NULL DEFAULT 0,
  min_order_inr integer NOT NULL DEFAULT 0,
  max_discount_inr integer NOT NULL DEFAULT 0,
  starts_at timestamptz,
  expires_at timestamptz NOT NULL,
  usage_limit integer NOT NULL DEFAULT 0,
  usage_count integer NOT NULL DEFAULT 0,
  total_discount_granted_inr numeric(12,2) NOT NULL DEFAULT 0,
  scope text NOT NULL DEFAULT 'ALL' CHECK (scope IN ('ALL', 'LANDING_SUBSCRIPTION', 'SELLER_STORES')),
  target_store_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  buyer_only boolean NOT NULL DEFAULT true,
  seller_can_apply boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_platform_promos_code_active ON public.platform_promo_codes(code, active, expires_at);
ALTER TABLE public.platform_promo_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform_promos_service_all" ON public.platform_promo_codes;
CREATE POLICY "platform_promos_service_all" ON public.platform_promo_codes FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "platform_promos_public_read" ON public.platform_promo_codes;
CREATE POLICY "platform_promos_public_read" ON public.platform_promo_codes FOR SELECT USING (active = true AND expires_at > now());

-- 3.7 premium_memberships
CREATE TABLE IF NOT EXISTS public.premium_memberships (
  store_id text PRIMARY KEY,
  slug text NOT NULL DEFAULT '',
  store_name text NOT NULL DEFAULT '',
  owner_name text NOT NULL DEFAULT '',
  owner_email text NOT NULL DEFAULT '',
  owner_phone text NOT NULL DEFAULT '',
  plan_type text NOT NULL DEFAULT 'SOVEREIGN_FREE_0_COMM',
  plan_label text NOT NULL DEFAULT 'Sovereign 0% Commission Plan',
  billing_cycle text NOT NULL DEFAULT 'ANNUAL',
  duration_months integer NOT NULL DEFAULT 12,
  started_at timestamptz,
  expires_at timestamptz,
  days_remaining integer,
  auto_renew boolean NOT NULL DEFAULT true,
  commission_rate numeric NOT NULL DEFAULT 0,
  payment_status text NOT NULL DEFAULT 'OK',
  payment_detail text NOT NULL DEFAULT 'Active · free plan',
  account_status text NOT NULL DEFAULT 'ACTIVE',
  kyc_status text NOT NULL DEFAULT 'ACTION_REQUIRED',
  is_premium boolean NOT NULL DEFAULT false,
  times_taken integer NOT NULL DEFAULT 1,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_premium_memberships_slug ON public.premium_memberships(slug);
CREATE INDEX IF NOT EXISTS idx_premium_memberships_payment_status ON public.premium_memberships(payment_status);
ALTER TABLE public.premium_memberships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "premium_memberships_service_role_all" ON public.premium_memberships;
CREATE POLICY "premium_memberships_service_role_all" ON public.premium_memberships FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.8 published_artifacts
CREATE TABLE IF NOT EXISTS public.published_artifacts (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  store_id text NOT NULL,
  relative_path text NOT NULL,
  content_type text NOT NULL DEFAULT 'text/html',
  storage_url text NOT NULL DEFAULT '',
  size_bytes integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, relative_path)
);
CREATE INDEX IF NOT EXISTS idx_published_artifacts_store_id ON public.published_artifacts(store_id);
ALTER TABLE public.published_artifacts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "published_artifacts_service_role_all" ON public.published_artifacts;
CREATE POLICY "published_artifacts_service_role_all" ON public.published_artifacts FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "published_artifacts_public_read" ON public.published_artifacts;
CREATE POLICY "published_artifacts_public_read" ON public.published_artifacts FOR SELECT TO anon, authenticated USING (true);

-- 3.9 published_deployments
CREATE TABLE IF NOT EXISTS public.published_deployments (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  store_id text NOT NULL,
  store_slug text NOT NULL DEFAULT '',
  output_dir text DEFAULT '',
  url text NOT NULL,
  port integer NOT NULL DEFAULT 4100,
  status text NOT NULL DEFAULT 'active',
  pages_generated jsonb DEFAULT '[]'::jsonb,
  published_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_published_deployments_store_id ON public.published_deployments(store_id);
ALTER TABLE public.published_deployments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "published_deployments_service_role_all" ON public.published_deployments;
CREATE POLICY "published_deployments_service_role_all" ON public.published_deployments FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.10 seller_kyc_profiles
CREATE TABLE IF NOT EXISTS public.seller_kyc_profiles (
  store_id text PRIMARY KEY,
  store_name text NOT NULL DEFAULT '',
  owner_name text NOT NULL DEFAULT '',
  pan text NOT NULL DEFAULT '',
  gstin text NOT NULL DEFAULT '',
  verification_status text NOT NULL DEFAULT 'ACTION_REQUIRED',
  readiness_score integer NOT NULL DEFAULT 0,
  owner_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  bank_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  documents_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  locations_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  membership_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  admin_review_json jsonb,
  submitted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.seller_kyc_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "seller_kyc_profiles_service_role_all" ON public.seller_kyc_profiles;
CREATE POLICY "seller_kyc_profiles_service_role_all" ON public.seller_kyc_profiles FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.11 store_blueprints (compatible with both blueprint_json and blueprint column callers)
CREATE TABLE IF NOT EXISTS public.store_blueprints (
  id uuid DEFAULT gen_random_uuid(),
  store_id text PRIMARY KEY,
  store_name text NOT NULL DEFAULT 'Sovereign Store',
  version integer NOT NULL DEFAULT 1,
  data_source_mode text NOT NULL DEFAULT 'live',
  selected_page_id text DEFAULT 'page_home',
  blueprint_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  blueprint jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_edited_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE IF EXISTS public.store_blueprints
  ADD COLUMN IF NOT EXISTS blueprint_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS blueprint jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS last_edited_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS idx_store_blueprints_store_version ON public.store_blueprints(store_id, version DESC);
ALTER TABLE public.store_blueprints ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read store blueprints" ON public.store_blueprints;
CREATE POLICY "Public read store blueprints" ON public.store_blueprints FOR SELECT USING (true);
DROP POLICY IF EXISTS "store_blueprints_service_role_all" ON public.store_blueprints;
CREATE POLICY "store_blueprints_service_role_all" ON public.store_blueprints FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.12 store_media_assets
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
CREATE INDEX IF NOT EXISTS idx_store_media_assets_store_id ON public.store_media_assets(store_id);
ALTER TABLE public.store_media_assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "store_media_assets_service_role_all" ON public.store_media_assets;
CREATE POLICY "store_media_assets_service_role_all" ON public.store_media_assets FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.13 store_policies
CREATE TABLE IF NOT EXISTS public.store_policies (
  id text PRIMARY KEY DEFAULT ('pol_' || gen_random_uuid()::text),
  store_id text NOT NULL,
  policy_key text NOT NULL,
  title text NOT NULL,
  subtitle text DEFAULT '',
  slug text NOT NULL,
  icon text DEFAULT '📜',
  status text NOT NULL DEFAULT 'live',
  content_html text DEFAULT '',
  structured_clauses jsonb NOT NULL DEFAULT '[]'::jsonb,
  faq_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  show_in_footer boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, policy_key)
);
CREATE INDEX IF NOT EXISTS idx_store_policies_store_id ON public.store_policies(store_id);
CREATE INDEX IF NOT EXISTS idx_store_policies_status ON public.store_policies(store_id, status);
ALTER TABLE public.store_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public view live store policies" ON public.store_policies;
CREATE POLICY "Public view live store policies" ON public.store_policies FOR SELECT USING (status = 'live');
DROP POLICY IF EXISTS "store_policies_service_role_all" ON public.store_policies;
CREATE POLICY "store_policies_service_role_all" ON public.store_policies FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.14 sync_app_state
CREATE TABLE IF NOT EXISTS public.sync_app_state (
  namespace text NOT NULL,
  scope_key text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (namespace, scope_key)
);
ALTER TABLE public.sync_app_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_app_state_service_role_all" ON public.sync_app_state;
CREATE POLICY "sync_app_state_service_role_all" ON public.sync_app_state FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.15 sync_buyer_address
CREATE TABLE IF NOT EXISTS public.sync_buyer_address (
  id text PRIMARY KEY,
  customer_email text NOT NULL,
  store_id text NOT NULL DEFAULT 'default',
  label text NOT NULL DEFAULT 'Home',
  recipient_name text NOT NULL,
  phone text NOT NULL,
  address_line1 text NOT NULL,
  address_line2 text NOT NULL DEFAULT '',
  landmark text NOT NULL DEFAULT '',
  city text NOT NULL,
  state text NOT NULL,
  postal_code text NOT NULL,
  country text NOT NULL DEFAULT 'India',
  latitude double precision,
  longitude double precision,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sync_buyer_address_email ON public.sync_buyer_address(customer_email);
ALTER TABLE public.sync_buyer_address ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_buyer_address_service_role_all" ON public.sync_buyer_address;
CREATE POLICY "sync_buyer_address_service_role_all" ON public.sync_buyer_address FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.16 wishlist_items
CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id text PRIMARY KEY,
  store_id text NOT NULL DEFAULT 'default',
  user_email text NOT NULL,
  product_id text NOT NULL,
  title text NOT NULL,
  price integer NOT NULL DEFAULT 0,
  base_price integer NOT NULL DEFAULT 0,
  image text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'General',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_email ON public.wishlist_items(user_email);
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "wishlist_items_service_role_all" ON public.wishlist_items;
CREATE POLICY "wishlist_items_service_role_all" ON public.wishlist_items FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.17 admin_audit_logs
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
CREATE POLICY "admin_audit_logs_service_role_all" ON public.admin_audit_logs FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3.18 Support storefront tables (ensure present cleanly)
CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id text PRIMARY KEY,
  store_id text NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  topic text DEFAULT 'general',
  inquiry text NOT NULL,
  status text DEFAULT 'unread' NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_contact_inquiries_store_id ON public.contact_inquiries(store_id);
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "contact_inquiries_service_role_all" ON public.contact_inquiries;
CREATE POLICY "contact_inquiries_service_role_all" ON public.contact_inquiries FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id text PRIMARY KEY,
  store_id text NOT NULL,
  email text NOT NULL,
  source text DEFAULT 'storefront_footer',
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, email)
);
CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_store_id ON public.newsletter_subscribers(store_id);
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "newsletter_subscribers_service_role_all" ON public.newsletter_subscribers;
CREATE POLICY "newsletter_subscribers_service_role_all" ON public.newsletter_subscribers FOR ALL TO service_role USING (true) WITH CHECK (true);

-- -------------------------------------------------------------------------
-- 4. ENABLE SUPABASE REALTIME PUBLICATION ON ALL CORE + NEW TABLES
-- -------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
  realtime_tables text[] := ARRAY[
    'stores', 'sellers', 'buyer_accounts', 'customers',
    'products', 'collections', 'collection_products',
    'orders', 'order_items', 'order_invoices', 'order_tracking_events', 'order_manifests',
    'store_settings', 'store_themes', 'store_assets', 'store_media_assets',
    'store_blueprints', 'store_policies', 'custom_html_components',
    'published_artifacts', 'published_deployments',
    'customer_addresses', 'sync_buyer_address',
    'customer_tickets', 'customer_warranties', 'customer_wallets',
    'wallet_transactions', 'customer_reviews', 'wishlist_items',
    'premium_memberships', 'seller_kyc_profiles',
    'platform_membership_plans', 'platform_promo_codes', 'sync_app_state', 'admin_audit_logs'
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

-- Reload PostgREST schema cache immediately so API sees all new tables
NOTIFY pgrst, 'reload schema';

