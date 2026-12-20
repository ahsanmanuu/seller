-- 015_fix_sync_app_state_schema.sql
-- Fix sync_app_state table schema to match code expectations.
-- Code expects columns: namespace, scope_key, payload, store_id, key
-- The table may have been created with different columns depending on which migration ran first.
-- Idempotent and defensive: checks information_schema before each operation.

-- =========================================================
-- Step 1: Add missing columns (idempotent)
-- =========================================================
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS key text;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS namespace text;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS scope_key text;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS payload jsonb;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS store_id text;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS content jsonb;
ALTER TABLE public.sync_app_state ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT timezone('utc'::text, now());

-- =========================================================
-- Step 2: Backfill namespace/scope_key from key column (if key exists)
-- Existing platform-plans-promos-service uses key='platform_config:promos_and_plans'
-- =========================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sync_app_state' AND column_name = 'key'
  ) THEN
    UPDATE public.sync_app_state
    SET namespace = split_part(key, ':', 1),
        scope_key = split_part(key, ':', 2)
    WHERE namespace IS NULL
      AND key LIKE '%:%';
  END IF;
END $$;

-- =========================================================
-- Step 3: Backfill payload from content if payload is null (if content exists)
-- =========================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sync_app_state' AND column_name = 'content'
  ) THEN
    UPDATE public.sync_app_state
    SET payload = content
    WHERE payload IS NULL AND content IS NOT NULL;
  END IF;
END $$;

-- =========================================================
-- Step 4: Add unique constraint on (namespace, scope_key) for upsert onConflict
-- =========================================================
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

-- =========================================================
-- Step 5: Create indexes for query performance
-- =========================================================
CREATE INDEX IF NOT EXISTS idx_sync_app_state_namespace ON public.sync_app_state(namespace);
CREATE INDEX IF NOT EXISTS idx_sync_app_state_namespace_scope_key ON public.sync_app_state(namespace, scope_key);
CREATE INDEX IF NOT EXISTS idx_sync_app_state_store_id ON public.sync_app_state(store_id);

-- =========================================================
-- Step 6: Enable RLS (idempotent)
-- =========================================================
ALTER TABLE public.sync_app_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync_app_state_service_role_all" ON public.sync_app_state;
CREATE POLICY "sync_app_state_service_role_all" ON public.sync_app_state
  FOR ALL TO service_role USING (true) WITH CHECK (true);
