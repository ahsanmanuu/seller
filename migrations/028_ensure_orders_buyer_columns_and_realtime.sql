-- 028_ensure_orders_buyer_columns_and_realtime.sql
-- Idempotent migration ensuring public.orders & public.order_items preserve full buyer identity,
-- support fast multi-tenant + buyer-email queries, and emit Supabase Realtime updates.

ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS customer_phone text,
  ADD COLUMN IF NOT EXISTS customer_address text,
  ADD COLUMN IF NOT EXISTS customer_city text,
  ADD COLUMN IF NOT EXISTS customer_state text,
  ADD COLUMN IF NOT EXISTS customer_pincode text,
  ADD COLUMN IF NOT EXISTS fulfillment_status text DEFAULT 'processing',
  ADD COLUMN IF NOT EXISTS shipping_latitude double precision,
  ADD COLUMN IF NOT EXISTS shipping_longitude double precision,
  ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT timezone('utc'::text, now());

-- Fast indexes for Seller/Admin store views and Buyer "My Orders" lookups
CREATE INDEX IF NOT EXISTS idx_orders_store_created_desc
  ON public.orders (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_customer_email_lower
  ON public.orders (LOWER(customer_email), created_at DESC);

-- Ensure Supabase Realtime emits INSERT/UPDATE/DELETE for orders & order_items
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'order_items') THEN
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'order_items'
      ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
      END IF;
    END IF;
  END IF;
END $$;
