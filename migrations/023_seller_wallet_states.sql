-- 023_seller_wallet_states.sql
-- Durable mirror for seller wallet state (payout accounts, payouts, settings)
-- previously kept only in ephemeral data/seller-wallets.json. Idempotent.
CREATE TABLE IF NOT EXISTS public.seller_wallet_states (
  store_id TEXT PRIMARY KEY,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE IF EXISTS public.seller_wallet_states ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "seller_wallet_states_service_role_all" ON public.seller_wallet_states;
CREATE POLICY "seller_wallet_states_service_role_all"
  ON public.seller_wallet_states FOR ALL TO service_role USING (true) WITH CHECK (true);
