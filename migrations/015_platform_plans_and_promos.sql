-- 015_platform_plans_and_promos.sql
-- SuperAdmin Membership Plans & Platform Promo Codes Studio (Mapped to Landing, Seller, Buyer, Admin)

CREATE TABLE IF NOT EXISTS public.platform_membership_plans (
  id TEXT PRIMARY KEY,
  plan_type TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  badge TEXT NOT NULL DEFAULT 'Plan',
  description TEXT NOT NULL DEFAULT '',
  price_inr INTEGER NOT NULL DEFAULT 0,
  annual_discount_percent INTEGER NOT NULL DEFAULT 20,
  duration_days INTEGER NOT NULL DEFAULT 30,
  max_duration_months INTEGER NOT NULL DEFAULT 24,
  allowed_cycles JSONB NOT NULL DEFAULT '["MONTHLY","ANNUAL"]'::jsonb,
  allowed_durations JSONB NOT NULL DEFAULT '[1,3,6,12,24]'::jsonb,
  platform_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  ai_agents_count INTEGER NOT NULL DEFAULT 2,
  sku_limit TEXT NOT NULL DEFAULT 'Unlimited SKUs',
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  highlighted BOOLEAN NOT NULL DEFAULT FALSE,
  is_default_starter BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.platform_promo_codes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  min_order_inr INTEGER NOT NULL DEFAULT 0,
  max_discount_inr INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  usage_limit INTEGER NOT NULL DEFAULT 0,
  usage_count INTEGER NOT NULL DEFAULT 0,
  total_discount_granted_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  scope TEXT NOT NULL DEFAULT 'ALL' CHECK (scope IN ('ALL', 'LANDING_SUBSCRIPTION', 'SELLER_STORES')),
  target_store_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  buyer_only BOOLEAN NOT NULL DEFAULT TRUE,
  seller_can_apply BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_platform_plans_active_order ON public.platform_membership_plans (active, sort_order);
CREATE INDEX IF NOT EXISTS idx_platform_promos_code_active ON public.platform_promo_codes (code, active, expires_at);

ALTER TABLE public.platform_membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_promo_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_plans_service_all" ON public.platform_membership_plans;
CREATE POLICY "platform_plans_service_all" ON public.platform_membership_plans
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "platform_plans_public_read" ON public.platform_membership_plans;
CREATE POLICY "platform_plans_public_read" ON public.platform_membership_plans
  FOR SELECT USING (active = TRUE);

DROP POLICY IF EXISTS "platform_promos_service_all" ON public.platform_promo_codes;
CREATE POLICY "platform_promos_service_all" ON public.platform_promo_codes
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "platform_promos_public_read" ON public.platform_promo_codes;
CREATE POLICY "platform_promos_public_read" ON public.platform_promo_codes
  FOR SELECT USING (active = TRUE AND expires_at > NOW());
