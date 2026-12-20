-- 015_fix_sync_app_state_schema.sql
-- Fix sync_app_state table schema to match code expectations.
-- The table was created with: key (PK), content (jsonb), updated_at
-- But code expects: namespace, scope_key, payload, updated_at
-- with unique constraint on (namespace, scope_key)
-- Idempotent: uses ADD COLUMN IF NOT EXISTS.

-- Add missing columns expected by payment-gateways-service, subscription-payment-service,
-- supabase-settings-sync, and platform-plans-promos-service
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS namespace text;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS scope_key text;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS payload jsonb;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS store_id text;

-- Backfill: map existing key -> namespace:scope_key for rows that have key but no namespace/scope_key
-- Existing platform-plans-promos-service uses key='platform_config:promos_and_plans'
UPDATE public.sync_app_state
SET namespace = split_part(key, ':', 1),
    scope_key = split_part(key, ':', 2)
WHERE namespace IS NULL
  AND key LIKE '%:%';

-- Backfill payload from content if payload is null
UPDATE public.sync_app_state
SET payload = content
WHERE payload IS NULL AND content IS NOT NULL;

-- Add unique constraint on (namespace, scope_key) for upsert onConflict
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sync_app_state_namespace_scope_key_key'
      AND conrelid = 'public.sync_app_state'::regclass
  ) THEN
    ALTER TABLE public.sync_app_state
      ADD CONSTRAINT sync_app_state_namespace_scope_key_key UNIQUE (namespace, scope_key);
  END IF;
END $$;

-- Create indexes for query performance
CREATE INDEX IF NOT EXISTS idx_sync_app_state_namespace ON public.sync_app_state(namespace);
CREATE INDEX IF NOT EXISTS idx_sync_app_state_namespace_scope_key ON public.sync_app_state(namespace, scope_key);
CREATE INDEX IF NOT EXISTS idx_sync_app_state_store_id ON public.sync_app_state(store_id);

-- Enable RLS (idempotent)
ALTER TABLE public.sync_app_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_app_state_service_role_all" ON public.sync_app_state;
CREATE POLICY "sync_app_state_service_role_all" ON public.sync_app_state
  FOR ALL TO service_role USING (true) WITH CHECK (true);
