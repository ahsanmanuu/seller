-- =============================================================================
-- Migration 034: Complete public.orders & public.order_items Render Persistence
-- Guarantees every buyer order, line item, shipping address, carrier, invoice,
-- promo & delivery snapshot survives Render redeploys across all tenants.
-- Idempotent & additive (safe to run multiple times).
-- =============================================================================

ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS order_number TEXT,
  ADD COLUMN IF NOT EXISTS store_id TEXT,
  ADD COLUMN IF NOT EXISTS total_amount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'CONFIRMED',
  ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'UPI',
  ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS fulfillment_status TEXT DEFAULT 'processing',
  ADD COLUMN IF NOT EXISTS customer_name TEXT,
  ADD COLUMN IF NOT EXISTS customer_email TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT,
  ADD COLUMN IF NOT EXISTS customer_address TEXT,
  ADD COLUMN IF NOT EXISTS customer_city TEXT,
  ADD COLUMN IF NOT EXISTS customer_state TEXT,
  ADD COLUMN IF NOT EXISTS customer_pincode TEXT,
  ADD COLUMN IF NOT EXISTS shipping_latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS shipping_longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS shipping_address JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS billing_address JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS carrier TEXT,
  ADD COLUMN IF NOT EXISTS awb_number TEXT,
  ADD COLUMN IF NOT EXISTS awb TEXT,
  ADD COLUMN IF NOT EXISTS invoice_number TEXT,
  ADD COLUMN IF NOT EXISTS promo_code TEXT,
  ADD COLUMN IF NOT EXISTS discount NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_meta JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'storefront',
  ADD COLUMN IF NOT EXISTS sla_adherence TEXT DEFAULT 'processing',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- Backfill missing total / fulfillment_status from canonical columns
UPDATE public.orders
SET total = total_amount
WHERE total IS NULL AND total_amount IS NOT NULL;

UPDATE public.orders
SET total_amount = total
WHERE total_amount IS NULL AND total IS NOT NULL;

-- Backfill missing customer email/name/phone from matching buyer_payment_transactions
UPDATE public.orders o
SET
  customer_email = COALESCE(NULLIF(o.customer_email, ''), t.buyer_email),
  customer_name  = COALESCE(NULLIF(o.customer_name,  ''), t.buyer_name),
  customer_phone = COALESCE(NULLIF(o.customer_phone, ''), t.buyer_phone),
  updated_at     = now()
FROM public.buyer_payment_transactions t
WHERE (t.order_ref = o.order_number OR t.order_ref = o.id)
  AND (o.customer_email IS NULL OR o.customer_email = '');

-- Fast multi-tenant & buyer-lookup indexes
CREATE INDEX IF NOT EXISTS idx_orders_store_created_desc
  ON public.orders (store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email_lower
  ON public.orders (LOWER(customer_email));
CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items (order_id);

-- Ensure Supabase Realtime emits live events for orders & order_items
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF to_regclass('public.orders') IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
       ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;
    IF to_regclass('public.order_items') IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'order_items'
       ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
    END IF;
  END IF;
END $$;
