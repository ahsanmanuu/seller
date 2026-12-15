-- 011_prisma_sync_schema.sql
-- Generated mirror of prisma/schema.prisma (SQLite) for Supabase Postgres sync.
-- Tables: sync_<model> per Prisma model + sync_app_state for JSON file state.
-- Idempotent (IF NOT EXISTS). Service-role only via RLS policies.
-- Apply with: DATABASE_URL=<supabase-pooler-url> npm run db:migrate   (scripts/apply-migrations.ts)
-- Or paste into Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.sync_store (
  "id" text PRIMARY KEY,
  "name" text NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "owner_id" text,
  "owner_email" text,
  "description" text,
  "category" text,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_store ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_store_service_role_all" ON public.sync_store;
CREATE POLICY "sync_store_service_role_all" ON public.sync_store FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_product (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL DEFAULT 'artisancrafts',
  "name" text NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "description" text NOT NULL,
  "price" integer NOT NULL,
  "compare_price" integer,
  "currency" text NOT NULL DEFAULT 'INR',
  "images" text NOT NULL DEFAULT '[]',
  "category" text NOT NULL,
  "tags" text NOT NULL DEFAULT '[]',
  "featured" boolean NOT NULL DEFAULT false,
  "active" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_product ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_product_service_role_all" ON public.sync_product;
CREATE POLICY "sync_product_service_role_all" ON public.sync_product FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_inventory_item (
  "id" text PRIMARY KEY,
  "product_id" text NOT NULL UNIQUE,
  "sku" text NOT NULL UNIQUE,
  "stock_quantity" integer NOT NULL DEFAULT 0,
  "stock_status" text NOT NULL DEFAULT 'in_stock',
  "low_stock_threshold" integer NOT NULL DEFAULT 5,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_inventory_item ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_inventory_item_service_role_all" ON public.sync_inventory_item;
CREATE POLICY "sync_inventory_item_service_role_all" ON public.sync_inventory_item FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_order (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL DEFAULT 'artisancrafts',
  "order_number" text,
  "awb" text,
  "customer_name" text NOT NULL,
  "email" text NOT NULL,
  "phone" text,
  "status" text NOT NULL DEFAULT 'pending',
  "payment_status" text NOT NULL DEFAULT 'pending',
  "fulfillment_status" text NOT NULL DEFAULT 'unfulfilled',
  "total" integer NOT NULL,
  "currency" text NOT NULL DEFAULT 'INR',
  "shipping_address" text,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_order ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_order_service_role_all" ON public.sync_order;
CREATE POLICY "sync_order_service_role_all" ON public.sync_order FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_buyer_address (
  "id" text PRIMARY KEY,
  "customer_email" text NOT NULL,
  "store_id" text NOT NULL DEFAULT 'artisancrafts',
  "label" text NOT NULL DEFAULT 'Home',
  "recipient_name" text NOT NULL,
  "phone" text NOT NULL,
  "address_line1" text NOT NULL,
  "address_line2" text NOT NULL DEFAULT '',
  "landmark" text NOT NULL DEFAULT '',
  "city" text NOT NULL,
  "state" text NOT NULL,
  "postal_code" text NOT NULL,
  "country" text NOT NULL DEFAULT 'India',
  "latitude" double precision,
  "longitude" double precision,
  "is_default" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_buyer_address ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_buyer_address_service_role_all" ON public.sync_buyer_address;
CREATE POLICY "sync_buyer_address_service_role_all" ON public.sync_buyer_address FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_order_item (
  "id" text PRIMARY KEY,
  "order_id" text NOT NULL,
  "product_id" text NOT NULL,
  "quantity" integer NOT NULL DEFAULT 1,
  "price" integer NOT NULL
);
ALTER TABLE public.sync_order_item ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_order_item_service_role_all" ON public.sync_order_item;
CREATE POLICY "sync_order_item_service_role_all" ON public.sync_order_item FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_logistics_method (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL DEFAULT 'artisancrafts',
  "name" text NOT NULL,
  "cost" integer NOT NULL,
  "estimated_days" text NOT NULL,
  "free_above" integer,
  "zones" text NOT NULL DEFAULT '[]',
  "cod_available" boolean NOT NULL DEFAULT true,
  "pickup_available" boolean NOT NULL DEFAULT false,
  "active" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_logistics_method ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_logistics_method_service_role_all" ON public.sync_logistics_method;
CREATE POLICY "sync_logistics_method_service_role_all" ON public.sync_logistics_method FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_store_settings (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL DEFAULT 'artisancrafts',
  "store_name" text NOT NULL,
  "logo_url" text,
  "favicon_url" text,
  "currency" text NOT NULL DEFAULT 'INR',
  "locale" text NOT NULL DEFAULT 'en-IN',
  "email" text NOT NULL,
  "phone" text NOT NULL,
  "address" text NOT NULL,
  "social_links" text NOT NULL DEFAULT '{}',
  "payment_methods" text NOT NULL DEFAULT '[]',
  "policies" text NOT NULL DEFAULT '{}',
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_store_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_store_settings_service_role_all" ON public.sync_store_settings;
CREATE POLICY "sync_store_settings_service_role_all" ON public.sync_store_settings FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_blueprint_record (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL,
  "blueprint_json" text NOT NULL,
  "version" integer NOT NULL DEFAULT 1,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_blueprint_record ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_blueprint_record_service_role_all" ON public.sync_blueprint_record;
CREATE POLICY "sync_blueprint_record_service_role_all" ON public.sync_blueprint_record FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_published_deployment (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL,
  "output_dir" text NOT NULL,
  "url" text NOT NULL,
  "port" integer NOT NULL DEFAULT 4100,
  "status" text NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL
);
ALTER TABLE public.sync_published_deployment ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_published_deployment_service_role_all" ON public.sync_published_deployment;
CREATE POLICY "sync_published_deployment_service_role_all" ON public.sync_published_deployment FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_buyer_account (
  "id" text PRIMARY KEY,
  "email" text NOT NULL UNIQUE,
  "name" text NOT NULL,
  "phone" text,
  "avatar" text,
  "store_id" text NOT NULL DEFAULT 'dtech-cart',
  "password_hash" text NOT NULL,
  "salt" text NOT NULL,
  "is_verified" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_buyer_account ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_buyer_account_service_role_all" ON public.sync_buyer_account;
CREATE POLICY "sync_buyer_account_service_role_all" ON public.sync_buyer_account FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_custom_html_component (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL DEFAULT 'default',
  "name" text NOT NULL,
  "category" text NOT NULL DEFAULT 'custom',
  "description" text,
  "icon" text DEFAULT 'code_blocks',
  "html_markup" text NOT NULL,
  "bootstrap_classes" text NOT NULL DEFAULT '',
  "custom_css" text NOT NULL DEFAULT '',
  "custom_js" text NOT NULL DEFAULT '',
  "custom_attributes" text NOT NULL DEFAULT '{}',
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_custom_html_component ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_custom_html_component_service_role_all" ON public.sync_custom_html_component;
CREATE POLICY "sync_custom_html_component_service_role_all" ON public.sync_custom_html_component FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_pincode_directory (
  "pincode" text PRIMARY KEY,
  "city" text NOT NULL,
  "district" text NOT NULL DEFAULT '',
  "state" text NOT NULL,
  "country" text NOT NULL DEFAULT 'India',
  "latitude" double precision,
  "longitude" double precision,
  "serviceable" boolean NOT NULL DEFAULT true,
  "cod_available" boolean NOT NULL DEFAULT true,
  "eta_days" text NOT NULL DEFAULT '2 - 4 Business Days',
  "post_offices" text NOT NULL DEFAULT '[]',
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_pincode_directory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_pincode_directory_service_role_all" ON public.sync_pincode_directory;
CREATE POLICY "sync_pincode_directory_service_role_all" ON public.sync_pincode_directory FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_store_media_asset (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL DEFAULT 'default',
  "file_name" text NOT NULL,
  "url" text NOT NULL,
  "relative_path" text NOT NULL DEFAULT '',
  "asset_type" text NOT NULL DEFAULT 'media',
  "mime_type" text NOT NULL DEFAULT 'image/png',
  "size" integer NOT NULL DEFAULT 0,
  "is_video" boolean NOT NULL DEFAULT false,
  "storage_type" text NOT NULL DEFAULT 'local_disk',
  "created_at" timestamptz NOT NULL
);
ALTER TABLE public.sync_store_media_asset ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_store_media_asset_service_role_all" ON public.sync_store_media_asset;
CREATE POLICY "sync_store_media_asset_service_role_all" ON public.sync_store_media_asset FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sync_wishlist_item (
  "id" text PRIMARY KEY,
  "store_id" text NOT NULL DEFAULT 'artisancrafts',
  "user_email" text NOT NULL,
  "product_id" text NOT NULL,
  "title" text NOT NULL,
  "price" integer NOT NULL DEFAULT 0,
  "base_price" integer NOT NULL DEFAULT 0,
  "image" text NOT NULL DEFAULT '',
  "category" text NOT NULL DEFAULT 'Masterpiece',
  "created_at" timestamptz NOT NULL
);
ALTER TABLE public.sync_wishlist_item ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_wishlist_item_service_role_all" ON public.sync_wishlist_item;
CREATE POLICY "sync_wishlist_item_service_role_all" ON public.sync_wishlist_item FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE TABLE IF NOT EXISTS public.sync_app_state (
  "key" text PRIMARY KEY,
  "content" jsonb NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sync_app_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_app_state_service_role_all" ON public.sync_app_state;
CREATE POLICY "sync_app_state_service_role_all" ON public.sync_app_state FOR ALL TO service_role USING (true) WITH CHECK (true);
