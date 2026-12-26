-- =============================================================================
-- Migration 037: Separate Product & Store Ratings + Location & Reply Metadata
-- Upgrades public.customer_reviews to track buyer Product Rating and Store Rating
-- independently across Buyer -> Seller -> SuperAdmin pipelines.
-- Idempotent & additive: preserves all existing rows & workflows.
-- =============================================================================

ALTER TABLE IF EXISTS public.customer_reviews
  ADD COLUMN IF NOT EXISTS product_rating INTEGER,
  ADD COLUMN IF NOT EXISTS store_rating INTEGER,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT,
  ADD COLUMN IF NOT EXISTS customer_location TEXT,
  ADD COLUMN IF NOT EXISTS order_number TEXT,
  ADD COLUMN IF NOT EXISTS seller_reply TEXT,
  ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS bonus_points_awarded INTEGER DEFAULT 0;

UPDATE public.customer_reviews
SET product_rating = COALESCE(product_rating, product_quality, overall_rating),
    store_rating = COALESCE(store_rating, overall_rating, delivery_time)
WHERE product_rating IS NULL OR store_rating IS NULL;

CREATE INDEX IF NOT EXISTS idx_customer_reviews_store_created
  ON public.customer_reviews (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_order_number
  ON public.customer_reviews (order_number);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND to_regclass('public.customer_reviews') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'customer_reviews'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_reviews;
  END IF;
END $$;
