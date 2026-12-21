-- 021_seller_store_location_columns.sql
-- Idempotent migration: ensure seller/store location columns exist in the
-- Supabase tables written by lib/geo/persist-location.ts. The application's
-- safeSupabaseUpsert() silently strips columns that are missing from the live
-- schema, so without these ALTERs the GPS + city/state/pincode captured at
-- seller registration are dropped on write.
--
-- Safe to run repeatedly. Apply with: npm run db:migrate
-- (scripts/apply-migrations.ts reads *.sql matching /^\d{3}_.*\.sql$/ from
--  the migrations/ folder). Also safe to paste/run directly in Supabase SQL Editor.

-- Stores: canonical seller store location (strings from reverse geocoding,
-- double precision coordinates from browser GPS / IP fallback)
ALTER TABLE IF EXISTS public.stores
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

-- Sellers: mirror on the seller/owner row
ALTER TABLE IF EXISTS public.sellers
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

-- Store settings: location columns (address already exists in some schemas)
ALTER TABLE IF EXISTS public.store_settings
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

-- Buyer/order address fields used by the checkout + published store flows
ALTER TABLE IF EXISTS public.customer_addresses
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS customer_address TEXT,
  ADD COLUMN IF NOT EXISTS shipping_latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS shipping_longitude DOUBLE PRECISION;

-- Helpful indexes for location lookups / rankings
CREATE INDEX IF NOT EXISTS idx_stores_city_state ON public.stores (city, state);
CREATE INDEX IF NOT EXISTS idx_stores_pincode ON public.stores (pincode);

-- Refresh realtime publication for stores if it is not already included
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.stores;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
