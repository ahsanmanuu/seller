-- =============================================================================
-- Migration 033: Multi-Tenant Logistics Aggregator Sandbox/Production Envs &
--               AES-256-GCM Encrypted Per-Aggregator Credentials
-- Idempotent & additive: preserves all existing rows & workflows.
-- =============================================================================

ALTER TABLE IF EXISTS public.logistics_aggregators
  ADD COLUMN IF NOT EXISTS environment TEXT DEFAULT 'SANDBOX',
  ADD COLUMN IF NOT EXISTS sandbox_base_url TEXT,
  ADD COLUMN IF NOT EXISTS production_base_url TEXT,
  ADD COLUMN IF NOT EXISTS docs_url TEXT,
  ADD COLUMN IF NOT EXISTS auth_type TEXT DEFAULT 'API_KEY',
  ADD COLUMN IF NOT EXISTS required_fields_json JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS encrypted_credentials JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS credentials_masked_json JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS last_test_result JSONB,
  ADD COLUMN IF NOT EXISTS is_custom BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false;

DO $$
BEGIN
  IF to_regclass('public.logistics_aggregators') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_indexes
       WHERE schemaname = 'public'
         AND tablename = 'logistics_aggregators'
         AND indexdef ~* 'UNIQUE.*\(store_id,\s*aggregator_id\)'
     ) THEN
    BEGIN
      CREATE UNIQUE INDEX logistics_aggregators_store_agg_uidx
        ON public.logistics_aggregators (store_id, aggregator_id);
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'logistics_aggregators unique index skipped: %', SQLERRM;
    END;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF to_regclass('public.logistics_aggregators') IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'logistics_aggregators'
       ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.logistics_aggregators;
    END IF;
    IF to_regclass('public.logistics_routing') IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'logistics_routing'
       ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.logistics_routing;
    END IF;
  END IF;
END $$;
