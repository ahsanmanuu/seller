-- 022_auth_persistence_and_unique_keys.sql
-- Ensures the columns/constraints the auth + hydration code depends on exist
-- in the migration-runner Supabase schema. Without sellers.password_hash /
-- password_salt the seller Supabase fallback login can never verify a password
-- after a Render restart; without a unique store_settings.store_id the
-- onConflict upserts silently fail. Idempotent: safe to re-run.
-- Apply: npm run db:migrate  (or paste into Supabase SQL Editor)

-- Seller credentials for cold-start login fallback
ALTER TABLE IF EXISTS public.sellers
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS password_salt TEXT;

-- Buyer credential/profile fields used by buyer-auth sync
ALTER TABLE IF EXISTS public.buyer_accounts
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS default_address_id TEXT,
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT true;

-- Unique email on sellers (upsert onConflict 'email')
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'sellers' AND indexname = 'sellers_email_unique_idx'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public' AND t.relname = 'sellers' AND c.contype = 'u'
  ) THEN
    BEGIN
      CREATE UNIQUE INDEX sellers_email_unique_idx ON public.sellers (lower(email));
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'sellers unique email index skipped: %', SQLERRM;
    END;
  END IF;
END $$;

-- Unique store_id on store_settings (upsert onConflict 'store_id'), only when
-- no duplicate store_id rows exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'store_settings' AND indexname = 'store_settings_store_id_unique_idx'
  ) AND NOT EXISTS (
    SELECT 1 FROM public.store_settings GROUP BY store_id HAVING count(*) > 1 LIMIT 1
  ) THEN
    CREATE UNIQUE INDEX store_settings_store_id_unique_idx ON public.store_settings (store_id);
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'store_settings unique index skipped: %', SQLERRM;
END $$;

-- Tables the code writes to but no migration created (idempotent; text PKs
-- accept the JS-generated ids used by the services)
CREATE TABLE IF NOT EXISTS public.admin_accounts (
  id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, role TEXT DEFAULT 'ADMIN',
  password_hash TEXT, password_salt TEXT, is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.admin_auth_audit (
  id TEXT PRIMARY KEY, event TEXT, email TEXT, ip TEXT, details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.buyers (
  id TEXT PRIMARY KEY, email TEXT UNIQUE, phone TEXT, full_name TEXT,
  password_hash TEXT, salt TEXT, avatar_url TEXT, store_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.ai_logs (
  id TEXT PRIMARY KEY, store_id TEXT, action TEXT, prompt TEXT, context_summary TEXT,
  proposal JSONB, validated_output JSONB, raw_response TEXT, diff TEXT,
  requires_approval BOOLEAN DEFAULT false, status TEXT, success BOOLEAN, duration_ms INTEGER,
  error TEXT, created_at TIMESTAMPTZ DEFAULT now(), approved_by TEXT, reason TEXT, rejection_reason TEXT);
CREATE TABLE IF NOT EXISTS public.editor_offline_sync_queue (
  id TEXT PRIMARY KEY, store_id TEXT, client_id TEXT, entity_type TEXT, entity_id TEXT,
  action TEXT, payload JSONB, base_version INTEGER, server_version INTEGER, status TEXT,
  created_at TIMESTAMPTZ DEFAULT now(), applied_at TIMESTAMPTZ);
CREATE TABLE IF NOT EXISTS public.editor_sync_conflicts (
  id TEXT PRIMARY KEY, store_id TEXT, client_id TEXT, mutation_id TEXT, entity_type TEXT, entity_id TEXT,
  local_base_version INTEGER, server_version INTEGER, local_payload JSONB, server_payload JSONB,
  resolved_payload JSONB, diff JSONB, status TEXT, resolution TEXT, resolved_by TEXT,
  resolved_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.editor_pages (
  id TEXT PRIMARY KEY, store_id TEXT, slug TEXT, path TEXT, title TEXT, page_kind TEXT,
  blocks JSONB DEFAULT '[]'::jsonb, seo JSONB DEFAULT '{}'::jsonb, version INTEGER DEFAULT 1,
  is_published BOOLEAN DEFAULT false, published_at TIMESTAMPTZ, updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.flow_runs (
  id TEXT PRIMARY KEY, store_id TEXT, flow_id TEXT, flow_version INTEGER, trigger_type TEXT,
  trigger_payload JSONB, status TEXT, context JSONB, current_node_id TEXT, failed_step_id TEXT,
  error TEXT, started_at TIMESTAMPTZ, completed_at TIMESTAMPTZ, duration_ms INTEGER);
CREATE TABLE IF NOT EXISTS public.flow_run_steps (
  id TEXT PRIMARY KEY, run_id TEXT, store_id TEXT, flow_id TEXT, node_id TEXT, node_type TEXT,
  node_name TEXT, input JSONB, output JSONB, status TEXT, attempts INTEGER DEFAULT 0, error TEXT,
  started_at TIMESTAMPTZ, completed_at TIMESTAMPTZ, duration_ms INTEGER);
CREATE TABLE IF NOT EXISTS public.store_custom_routes (
  id TEXT PRIMARY KEY, store_id TEXT, pattern TEXT, from_path TEXT, target TEXT, to_target TEXT,
  target_type TEXT, type TEXT, status_code INTEGER, redirect_status INTEGER, auth_required BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true, priority INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now(), created_by TEXT);
CREATE TABLE IF NOT EXISTS public.store_deployment_snapshots (
  id TEXT PRIMARY KEY, store_id TEXT, version INTEGER, theme_version_id TEXT, theme_tokens JSONB,
  pages JSONB, routes JSONB, navigations JSONB, content_types JSONB, functions JSONB, flows JSONB,
  created_by TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS public.store_deployments (
  id TEXT PRIMARY KEY, store_id TEXT, version INTEGER, snapshot_id TEXT, status TEXT,
  published_at TIMESTAMPTZ, published_by TEXT, duration_ms INTEGER, pages_count INTEGER DEFAULT 0,
  routes_count INTEGER DEFAULT 0, flows_count INTEGER DEFAULT 0, functions_count INTEGER DEFAULT 0,
  validation_report JSONB, summary TEXT, revalidated_paths JSONB);
CREATE TABLE IF NOT EXISTS public.store_function_versions (
  id TEXT PRIMARY KEY, store_id TEXT, function_id TEXT, version INTEGER, code TEXT,
  input_schema JSONB, output_schema JSONB, permissions JSONB, approval_notes TEXT,
  approved_by TEXT, deployed_at TIMESTAMPTZ);
CREATE TABLE IF NOT EXISTS public.theme_versions (
  id TEXT PRIMARY KEY, store_id TEXT, theme_id TEXT, name TEXT, tokens JSONB, version INTEGER,
  is_published BOOLEAN DEFAULT false, published_at TIMESTAMPTZ, created_by TEXT, created_at TIMESTAMPTZ DEFAULT now());

-- Broken upsert keys: wishlist_items triple-unique, store_blueprints (store_id, version)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='wishlist_items' AND indexname='wishlist_items_store_user_product_uidx')
     AND NOT EXISTS (SELECT 1 FROM public.wishlist_items GROUP BY store_id, user_email, product_id HAVING count(*) > 1 LIMIT 1) THEN
    CREATE UNIQUE INDEX wishlist_items_store_user_product_uidx ON public.wishlist_items (store_id, user_email, product_id);
  END IF;
EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'wishlist unique index skipped: %', SQLERRM;
END $$;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname='store_blueprints')
     AND NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='store_blueprints' AND indexname='store_blueprints_store_version_uidx')
     AND NOT EXISTS (SELECT 1 FROM public.store_blueprints GROUP BY store_id, version HAVING count(*) > 1 LIMIT 1) THEN
    CREATE UNIQUE INDEX store_blueprints_store_version_uidx ON public.store_blueprints (store_id, version);
  END IF;
EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'store_blueprints unique index skipped: %', SQLERRM;
END $$;

-- Missing columns written by current services
ALTER TABLE IF EXISTS public.products
  ADD COLUMN IF NOT EXISTS support_phone TEXT,
  ADD COLUMN IF NOT EXISTS support_email TEXT,
  ADD COLUMN IF NOT EXISTS support_whatsapp TEXT,
  ADD COLUMN IF NOT EXISTS support_hours TEXT;
ALTER TABLE IF EXISTS public.store_functions
  ADD COLUMN IF NOT EXISTS slug TEXT, ADD COLUMN IF NOT EXISTS function_type TEXT,
  ADD COLUMN IF NOT EXISTS route_path TEXT, ADD COLUMN IF NOT EXISTS method TEXT,
  ADD COLUMN IF NOT EXISTS code_draft TEXT, ADD COLUMN IF NOT EXISTS secrets JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS deployed_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS deployed_by TEXT;
ALTER TABLE IF EXISTS public.store_hooks
  ADD COLUMN IF NOT EXISTS name TEXT, ADD COLUMN IF NOT EXISTS target_type TEXT,
  ADD COLUMN IF NOT EXISTS target TEXT, ADD COLUMN IF NOT EXISTS flow_id TEXT,
  ADD COLUMN IF NOT EXISTS filter_condition JSONB, ADD COLUMN IF NOT EXISTS retry_policy JSONB;
ALTER TABLE IF EXISTS public.store_flows
  ADD COLUMN IF NOT EXISTS nodes JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS edges JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS version INTEGER DEFAULT 1;
ALTER TABLE IF EXISTS public.customer_addresses
  ADD COLUMN IF NOT EXISTS customer_name TEXT, ADD COLUMN IF NOT EXISTS customer_phone TEXT;

-- Storage buckets used by the upload pipeline (idempotent)
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('store-assets', 'store-assets', true),
  ('product-images', 'product-images', true),
  ('order-documents', 'order-documents', false),
  ('user-avatars', 'user-avatars', true),
  ('kyc-documents', 'kyc-documents', false),
  ('admin-assets', 'admin-assets', true)
ON CONFLICT (id) DO NOTHING;
