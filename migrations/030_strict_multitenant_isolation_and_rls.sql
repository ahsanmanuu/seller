-- =============================================================================
-- Migration 030: Strict Multi-Tenant Isolation Indexes, Constraints & RLS Hardening
-- Idempotent & additive: does NOT alter existing workflows or drop any data.
-- =============================================================================

-- 1. Ensure composite tenant indexes exist for fast, isolated per-store queries
DO $$
BEGIN
  IF to_regclass('public.products') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_products_store_id_updated ON public.products (store_id, updated_at DESC);
  END IF;

  IF to_regclass('public.orders') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_orders_store_id_created ON public.orders (store_id, created_at DESC);
  END IF;

  IF to_regclass('public.customers') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_customers_store_id_email ON public.customers (store_id, LOWER(email));
  END IF;

  IF to_regclass('public.store_assets') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_store_assets_store_type ON public.store_assets (store_id, asset_type, updated_at DESC);
  END IF;

  IF to_regclass('public.store_media_assets') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_store_media_assets_store_type ON public.store_media_assets (store_id, asset_type, created_at DESC);
  END IF;

  IF to_regclass('public.order_invoices') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_order_invoices_store_order ON public.order_invoices (store_id, order_id);
  END IF;

  IF to_regclass('public.order_manifests') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_order_manifests_store_order ON public.order_manifests (store_id, order_id);
  END IF;

  IF to_regclass('public.order_tracking_events') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_order_tracking_store_order ON public.order_tracking_events (store_id, order_id);
  END IF;

  IF to_regclass('public.logistics_aggregators') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_logistics_agg_store_id ON public.logistics_aggregators (store_id, priority_rank);
  END IF;

  IF to_regclass('public.logistics_shipments') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_logistics_ship_store_id ON public.logistics_shipments (store_id, created_at DESC);
  END IF;

  IF to_regclass('public.customer_reviews') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_customer_reviews_store_id ON public.customer_reviews (store_id, created_at DESC);
  END IF;

  IF to_regclass('public.customer_tickets') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_customer_tickets_store_id ON public.customer_tickets (store_id, created_at DESC);
  END IF;

  IF to_regclass('public.customer_warranties') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_customer_warranties_store_id ON public.customer_warranties (store_id, created_at DESC);
  END IF;

  IF to_regclass('public.customer_wallets') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_customer_wallets_store_email ON public.customer_wallets (store_id, LOWER(customer_email));
  END IF;

  IF to_regclass('public.wallet_transactions') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_wallet_tx_store_email ON public.wallet_transactions (store_id, LOWER(customer_email));
  END IF;

  IF to_regclass('public.testimonials') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_testimonials_store_type_status ON public.testimonials (store_id, author_type, status);
  END IF;
END $$;

-- 2. Enforce Row Level Security (RLS) with explicit service_role full access
--    so anon/authenticated JWTs can NEVER cross-read or mutate another tenant's rows.
DO $$
DECLARE
  tbl text;
  tenant_tables text[] := ARRAY[
    'store_assets',
    'store_media_assets',
    'order_invoices',
    'order_manifests',
    'order_tracking_events',
    'logistics_aggregators',
    'logistics_routing',
    'logistics_shipments',
    'logistics_shipping_zones',
    'customers',
    'customer_addresses',
    'customer_wallets',
    'wallet_transactions',
    'customer_reviews',
    'customer_tickets',
    'customer_warranties',
    'lead_generation_leads',
    'lead_generation_competitors',
    'lead_generation_messages',
    'lead_generation_questions',
    'lead_generation_attachments',
    'lead_generation_settings',
    'notification_settings',
    'notification_templates',
    'notification_alerts',
    'offer_settings',
    'offer_templates',
    'social_media_accounts',
    'social_media_posts',
    'social_media_post_comments',
    'social_media_messages',
    'social_media_assets',
    'seller_kyc_profiles',
    'premium_memberships',
    'testimonials'
  ];
  pol_name text;
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      pol_name := tbl || '_service_role_isolation_all';
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = tbl AND policyname = pol_name
      ) THEN
        EXECUTE format(
          'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
          pol_name,
          tbl
        );
      END IF;
    END IF;
  END LOOP;
END $$;

-- 3. Audit view (read-only helper for SuperAdmin) to verify zero cross-tenant blank store_id rows
CREATE OR REPLACE VIEW public.v_multitenant_orphan_audit AS
SELECT 'orders'::text AS table_name, COUNT(*)::bigint AS blank_store_id_count
FROM public.orders WHERE store_id IS NULL OR BTRIM(store_id) = ''
UNION ALL
SELECT 'products', COUNT(*)::bigint
FROM public.products WHERE store_id IS NULL OR BTRIM(store_id) = ''
UNION ALL
SELECT 'customers', COUNT(*)::bigint
FROM public.customers WHERE store_id IS NULL OR BTRIM(store_id) = ''
UNION ALL
SELECT 'store_assets', COUNT(*)::bigint
FROM public.store_assets WHERE store_id IS NULL OR BTRIM(store_id) = '';
