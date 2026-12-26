-- =============================================================================
-- Migration 039: Customer Reviews & Sync App State Realtime Hardening
-- Ensures public.customer_reviews and public.sync_app_state reliably emit full
-- realtime change payloads to SuperAdmin, Seller & Buyer hubs across tenants.
-- Idempotent & additive: preserves all existing rows, policies, and workflows.
-- =============================================================================

ALTER TABLE IF EXISTS public.customer_reviews
  ADD COLUMN IF NOT EXISTS product_rating INTEGER,
  ADD COLUMN IF NOT EXISTS store_rating INTEGER,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT,
  ADD COLUMN IF NOT EXISTS customer_location TEXT,
  ADD COLUMN IF NOT EXISTS order_number TEXT,
  ADD COLUMN IF NOT EXISTS seller_reply TEXT,
  ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS bonus_points_awarded INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bonus_rupees_credited NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS points_per_rupee_used NUMERIC(10, 4) DEFAULT 10,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now());

UPDATE public.customer_reviews
SET product_rating = COALESCE(product_rating, product_quality, overall_rating),
    store_rating = COALESCE(store_rating, overall_rating, delivery_time),
    updated_at = COALESCE(updated_at, created_at, timezone('utc'::text, now()))
WHERE product_rating IS NULL OR store_rating IS NULL OR updated_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_customer_reviews_updated_at
  ON public.customer_reviews (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_sync_app_state_ns_updated
  ON public.sync_app_state (namespace, updated_at DESC);

-- Ensure full row data is sent for UPDATE/DELETE events on Supabase Realtime
DO $$
BEGIN
  IF to_regclass('public.customer_reviews') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.customer_reviews REPLICA IDENTITY FULL';
  END IF;
  IF to_regclass('public.sync_app_state') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.sync_app_state REPLICA IDENTITY FULL';
  END IF;
END $$;

-- Guarantee tables are registered in supabase_realtime publication
DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY['customer_reviews', 'sync_app_state', 'orders', 'order_tracking_events', 'stores', 'sellers']
    LOOP
      IF to_regclass('public.' || tbl) IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM pg_publication_tables
           WHERE pubname = 'supabase_realtime'
             AND schemaname = 'public'
             AND tablename = tbl
         ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;
