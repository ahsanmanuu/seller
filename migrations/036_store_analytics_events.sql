-- =============================================================================
-- Migration 036: Multi-Tenant Store Analytics Events (Traffic & Visitors)
-- Captures privacy-safe storefront page views, product views, add-to-cart,
-- checkout starts, and conversions strictly scoped by store_id.
-- Idempotent & additive: safe to re-run without altering existing tables.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.store_analytics_events (
  id BIGSERIAL PRIMARY KEY,
  store_id TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'page_view',
  path TEXT NOT NULL DEFAULT '/',
  referrer TEXT,
  visitor_hash TEXT,
  device_type TEXT DEFAULT 'desktop',
  city TEXT,
  state TEXT,
  product_id TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_analytics_events_store_time
  ON public.store_analytics_events (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_store_analytics_events_store_type_time
  ON public.store_analytics_events (store_id, event_type, created_at DESC);

ALTER TABLE public.store_analytics_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'store_analytics_events'
      AND policyname = 'service_role_full_access_store_analytics_events'
  ) THEN
    CREATE POLICY service_role_full_access_store_analytics_events
      ON public.store_analytics_events
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'store_analytics_events'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.store_analytics_events;
  END IF;
END $$;
