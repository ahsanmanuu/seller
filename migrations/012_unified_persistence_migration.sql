-- Unified Persistence & RLS Hardening Migration (Stores, Sellers, Buyers, SuperAdmin)
CREATE TABLE IF NOT EXISTS public.published_artifacts (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "store_id" text NOT NULL,
  "relative_path" text NOT NULL,
  "content_type" text NOT NULL DEFAULT 'text/html',
  "storage_url" text NOT NULL DEFAULT '',
  "size_bytes" integer NOT NULL DEFAULT 0,
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("store_id", "relative_path")
);

CREATE INDEX IF NOT EXISTS idx_published_artifacts_store_id ON public.published_artifacts ("store_id");

ALTER TABLE public.published_artifacts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "published_artifacts_service_role_all" ON public.published_artifacts;
CREATE POLICY "published_artifacts_service_role_all"
  ON public.published_artifacts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "published_artifacts_public_read" ON public.published_artifacts;
CREATE POLICY "published_artifacts_public_read"
  ON public.published_artifacts
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Ensure sync_app_state & sync_buyer_address exist cleanly for cross-runtime mirroring
CREATE TABLE IF NOT EXISTS public.sync_app_state (
  "namespace" text NOT NULL,
  "scope_key" text NOT NULL,
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("namespace", "scope_key")
);
ALTER TABLE public.sync_app_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_app_state_service_role_all" ON public.sync_app_state;
CREATE POLICY "sync_app_state_service_role_all"
  ON public.sync_app_state
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
