-- =============================================================================
-- Migration 032: Multi-Tenant Buyer Payment Transactions (SELLER_TO_BUYER)
-- Stores every real-time buyer payment initiation, Cashfree/Razorpay session,
-- UPI UTR reference, verification status & receipt metadata per seller store.
-- Idempotent & additive.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.buyer_payment_transactions (
  id TEXT PRIMARY KEY,
  order_ref TEXT NOT NULL,
  store_id TEXT NOT NULL,
  buyer_email TEXT NOT NULL,
  buyer_name TEXT,
  buyer_phone TEXT,
  gateway_id TEXT NOT NULL,
  gateway_name TEXT NOT NULL,
  provider_mode TEXT NOT NULL DEFAULT 'SANDBOX',
  protocol TEXT NOT NULL DEFAULT 'REST_API',
  amount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  amount_paise BIGINT NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
  psp_order_id TEXT,
  psp_payment_id TEXT,
  payment_session_id TEXT,
  checkout_url TEXT,
  upi_vpa TEXT,
  utr_reference TEXT,
  signature_verified BOOLEAN NOT NULL DEFAULT false,
  failure_reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_buyer_pay_tx_store_created
  ON public.buyer_payment_transactions (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_buyer_pay_tx_order_ref
  ON public.buyer_payment_transactions (order_ref);

CREATE INDEX IF NOT EXISTS idx_buyer_pay_tx_buyer_email
  ON public.buyer_payment_transactions (LOWER(buyer_email));

CREATE UNIQUE INDEX IF NOT EXISTS idx_buyer_pay_tx_utr_unique
  ON public.buyer_payment_transactions (UPPER(utr_reference))
  WHERE utr_reference IS NOT NULL AND BTRIM(utr_reference) <> '';

ALTER TABLE public.buyer_payment_transactions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'buyer_payment_transactions'
      AND policyname = 'buyer_payment_transactions_service_role_all'
  ) THEN
    CREATE POLICY buyer_payment_transactions_service_role_all
      ON public.buyer_payment_transactions
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'buyer_payment_transactions'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.buyer_payment_transactions;
  END IF;
END $$;
