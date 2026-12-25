-- =============================================================================
-- Migration 035: Multi-Tenant Logistics COD (Cash on Delivery) Options
-- Adds seller-configurable COD controls to public.logistics_routing:
--   master enable, handling fee, fee waive threshold, min/max order value,
--   partial prepaid advance %, and custom blocked/allowed PIN code lists.
-- Idempotent & additive: preserves all existing rows & workflows.
-- =============================================================================

ALTER TABLE IF EXISTS public.logistics_routing
  ADD COLUMN IF NOT EXISTS cod_enabled BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS cod_fee_inr NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cod_fee_waive_threshold NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cod_min_order_inr NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cod_max_order_inr NUMERIC(10, 2) DEFAULT 50000,
  ADD COLUMN IF NOT EXISTS cod_partial_advance_percent NUMERIC(5, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cod_blocked_pincodes TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS cod_allowed_pincodes TEXT DEFAULT '';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND to_regclass('public.logistics_routing') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'logistics_routing'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.logistics_routing;
  END IF;
END $$;
