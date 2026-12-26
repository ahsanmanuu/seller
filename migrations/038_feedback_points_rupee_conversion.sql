-- =============================================================================
-- Migration 038: Feedback Bonus Points to Rupees (INR) Conversion Settings
-- Enables per-tenant Points -> INR conversion rules reflected on Seller Rules
-- and credited accurately as Rupees into the Buyer wallet on verified reviews.
-- Idempotent & additive: preserves all existing rows & workflows.
-- =============================================================================

ALTER TABLE IF EXISTS public.store_settings
  ADD COLUMN IF NOT EXISTS points_per_rupee NUMERIC(10, 4) DEFAULT 10,
  ADD COLUMN IF NOT EXISTS min_redeem_points INTEGER DEFAULT 50,
  ADD COLUMN IF NOT EXISTS max_redeem_rupees_per_order NUMERIC(10, 2) DEFAULT 500;

ALTER TABLE IF EXISTS public.customer_reviews
  ADD COLUMN IF NOT EXISTS bonus_rupees_credited NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS points_per_rupee_used NUMERIC(10, 4) DEFAULT 10;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF to_regclass('public.customer_wallets') IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'customer_wallets'
       ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_wallets;
    END IF;
    IF to_regclass('public.wallet_transactions') IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'wallet_transactions'
       ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.wallet_transactions;
    END IF;
  END IF;
END $$;
