-- 013_premium_memberships_and_kyc.sql
-- Dedicated Supabase tables for Premium Membership Registry and Seller KYC Profiles
-- Idempotent and protected with Row Level Security (service_role full access).

CREATE TABLE IF NOT EXISTS public.premium_memberships (
  "store_id" text PRIMARY KEY,
  "slug" text NOT NULL DEFAULT '',
  "store_name" text NOT NULL DEFAULT '',
  "owner_name" text NOT NULL DEFAULT '',
  "owner_email" text NOT NULL DEFAULT '',
  "owner_phone" text NOT NULL DEFAULT '',
  "plan_type" text NOT NULL DEFAULT 'SOVEREIGN_FREE_0_COMM',
  "plan_label" text NOT NULL DEFAULT 'Sovereign 0% Commission Plan',
  "billing_cycle" text NOT NULL DEFAULT 'ANNUAL',
  "duration_months" integer NOT NULL DEFAULT 12,
  "started_at" timestamptz,
  "expires_at" timestamptz,
  "days_remaining" integer,
  "auto_renew" boolean NOT NULL DEFAULT true,
  "commission_rate" numeric NOT NULL DEFAULT 0,
  "payment_status" text NOT NULL DEFAULT 'OK',
  "payment_detail" text NOT NULL DEFAULT 'Active · free plan',
  "account_status" text NOT NULL DEFAULT 'ACTIVE',
  "kyc_status" text NOT NULL DEFAULT 'ACTION_REQUIRED',
  "is_premium" boolean NOT NULL DEFAULT false,
  "times_taken" integer NOT NULL DEFAULT 1,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_premium_memberships_slug ON public.premium_memberships ("slug");
CREATE INDEX IF NOT EXISTS idx_premium_memberships_payment_status ON public.premium_memberships ("payment_status");

ALTER TABLE public.premium_memberships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "premium_memberships_service_role_all" ON public.premium_memberships;
CREATE POLICY "premium_memberships_service_role_all"
  ON public.premium_memberships
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.seller_kyc_profiles (
  "store_id" text PRIMARY KEY,
  "store_name" text NOT NULL DEFAULT '',
  "owner_name" text NOT NULL DEFAULT '',
  "pan" text NOT NULL DEFAULT '',
  "gstin" text NOT NULL DEFAULT '',
  "verification_status" text NOT NULL DEFAULT 'ACTION_REQUIRED',
  "readiness_score" integer NOT NULL DEFAULT 0,
  "owner_json" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "bank_json" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "documents_json" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "locations_json" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "membership_json" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "admin_review_json" jsonb,
  "submitted_at" timestamptz,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.seller_kyc_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "seller_kyc_profiles_service_role_all" ON public.seller_kyc_profiles;
CREATE POLICY "seller_kyc_profiles_service_role_all"
  ON public.seller_kyc_profiles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
