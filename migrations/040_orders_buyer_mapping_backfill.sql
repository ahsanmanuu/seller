-- =============================================================================
-- Migration 040: Orders Buyer/Seller Mapping Backfill & Render Spin-Down Hardening
-- Ensures every order in public.orders retains buyer identity (email/name/phone),
-- shipping city/state/pincode, carrier, and AWB across Render spin-downs & redeploys,
-- with fast indexes for Buyer, Seller, and SuperAdmin multi-tenant queries.
-- Idempotent & additive: never overwrites non-null values or alters workflows.
-- =============================================================================

-- 1. Backfill missing buyer/shipping/AWB columns from shipping_address JSONB & delivery_meta
UPDATE public.orders
SET
  customer_name = COALESCE(NULLIF(customer_name, ''), NULLIF(shipping_address->>'recipientName', ''), NULLIF(delivery_meta->>'buyerName', '')),
  customer_email = COALESCE(NULLIF(customer_email, ''), NULLIF(lower(shipping_address->>'email'), ''), NULLIF(lower(delivery_meta->>'buyerEmail'), '')),
  customer_phone = COALESCE(NULLIF(customer_phone, ''), NULLIF(shipping_address->>'phone', ''), NULLIF(delivery_meta->>'buyerPhone', '')),
  customer_city = COALESCE(NULLIF(customer_city, ''), NULLIF(shipping_address->>'city', '')),
  customer_state = COALESCE(NULLIF(customer_state, ''), NULLIF(shipping_address->>'state', '')),
  customer_pincode = COALESCE(NULLIF(customer_pincode, ''), NULLIF(shipping_address->>'postalCode', ''), NULLIF(shipping_address->>'pincode', '')),
  awb = COALESCE(NULLIF(awb, ''), NULLIF(awb_number, ''), NULLIF(delivery_meta->>'awb', '')),
  awb_number = COALESCE(NULLIF(awb_number, ''), NULLIF(awb, ''), NULLIF(delivery_meta->>'awb', '')),
  carrier = COALESCE(NULLIF(carrier, ''), NULLIF(delivery_meta->>'carrier', '')),
  invoice_number = COALESCE(NULLIF(invoice_number, ''), NULLIF(delivery_meta->>'invoiceNumber', ''))
WHERE
  customer_name IS NULL OR customer_email IS NULL OR customer_phone IS NULL
  OR awb_number IS NULL OR awb IS NULL OR invoice_number IS NULL;

-- 2. Backfill legacy NULL customer_email from matching public.customer_reviews (same store + product)
UPDATE public.orders o
SET
  customer_email = COALESCE(NULLIF(o.customer_email, ''), lower(r.customer_email)),
  customer_name = COALESCE(NULLIF(o.customer_name, ''), r.customer_name),
  customer_phone = COALESCE(NULLIF(o.customer_phone, ''), r.customer_phone)
FROM public.order_items oi
JOIN public.customer_reviews r
  ON r.product_id = oi.product_id
WHERE
  oi.order_id = o.id
  AND r.store_id = o.store_id
  AND (o.customer_email IS NULL OR o.customer_email = '');

-- 3. Backfill legacy NULL customer_email from exact same-store customer_addresses (when unique for store)
WITH unique_store_addr AS (
  SELECT
    store_id,
    MIN(lower(customer_email)) AS email,
    MIN(recipient_name) AS name,
    MIN(phone) AS phone,
    MIN(address_line1) AS address_line1,
    MIN(city) AS city,
    MIN(state) AS state,
    MIN(pincode) AS pincode
  FROM public.customer_addresses
  WHERE customer_email IS NOT NULL AND customer_email <> ''
  GROUP BY store_id
  HAVING COUNT(DISTINCT lower(customer_email)) = 1
)
UPDATE public.orders o
SET
  customer_email = COALESCE(NULLIF(o.customer_email, ''), a.email),
  customer_name = COALESCE(NULLIF(o.customer_name, ''), a.name),
  customer_phone = COALESCE(NULLIF(o.customer_phone, ''), a.phone),
  customer_city = COALESCE(NULLIF(o.customer_city, ''), a.city),
  customer_state = COALESCE(NULLIF(o.customer_state, ''), a.state),
  customer_pincode = COALESCE(NULLIF(o.customer_pincode, ''), a.pincode),
  customer_address = COALESCE(NULLIF(o.customer_address, ''), a.address_line1)
FROM unique_store_addr a
WHERE
  o.store_id = a.store_id
  AND (o.customer_email IS NULL OR o.customer_email = '');

-- 4. Performance indexes for instant cold-start queries after Render spin-down
CREATE INDEX IF NOT EXISTS idx_orders_customer_email_created
  ON public.orders (lower(customer_email), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_store_created
  ON public.orders (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items (order_id);

-- 5. Guarantee full Realtime payloads for orders, order_items, and order_invoices
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['orders', 'order_items', 'order_invoices']
  LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', tbl);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY['orders', 'order_items', 'order_invoices']
    LOOP
      IF to_regclass('public.' || tbl) IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM pg_publication_tables
           WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
         ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;
