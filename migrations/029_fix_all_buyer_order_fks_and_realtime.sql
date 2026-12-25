-- 029_fix_all_buyer_order_fks_and_realtime.sql
-- Idempotent migration ensuring:
--  1. Legacy default store rows exist in public.stores so FK inserts never fail with 23503
--  2. Buyer/Order tables have required columns & fast lookup indexes
--  3. ALL buyer, order, wallet, address, review, ticket, warranty & testimonial tables emit Supabase Realtime events

INSERT INTO public.stores (id, name, slug, category)
VALUES
  ('store_artisan_01', 'ArtisanCrafts by Priya', 'artisancrafts-legacy', 'Handicrafts & Decor'),
  ('artisancrafts', 'ArtisanCrafts by Priya', 'artisancrafts', 'Handicrafts & Decor')
ON CONFLICT DO NOTHING;

-- Ensure required columns exist across buyer & order tables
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

-- Fast lookup indexes for bidirectional Buyer / Seller / SuperAdmin queries
CREATE INDEX IF NOT EXISTS idx_orders_store_created_desc ON public.orders (store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_email_lower_created ON public.orders (LOWER(customer_email), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cust_addr_email_lower ON public.customer_addresses (LOWER(customer_email));
CREATE INDEX IF NOT EXISTS idx_cust_wallets_email_lower ON public.customer_wallets (LOWER(customer_email));
CREATE INDEX IF NOT EXISTS idx_wallet_tx_email_lower ON public.wallet_transactions (LOWER(customer_email));
CREATE INDEX IF NOT EXISTS idx_cust_reviews_email_lower ON public.customer_reviews (LOWER(customer_email));
CREATE INDEX IF NOT EXISTS idx_cust_tickets_email_lower ON public.customer_tickets (LOWER(customer_email));
CREATE INDEX IF NOT EXISTS idx_cust_warranties_email_lower ON public.customer_warranties (LOWER(customer_email));

-- Enable Supabase Realtime publication for all bidirectional tables
DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'stores',
      'store_settings',
      'store_locations',
      'store_assets',
      'products',
      'orders',
      'order_items',
      'order_invoices',
      'order_tracking_events',
      'customers',
      'buyer_accounts',
      'customer_addresses',
      'customer_wallets',
      'wallet_transactions',
      'customer_reviews',
      'customer_tickets',
      'customer_warranties',
      'logistics_aggregators',
      'logistics_routing',
      'logistics_shipments',
      'logistics_shipping_zones',
      'testimonials'
    ]
    LOOP
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = tbl
      ) AND NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;
