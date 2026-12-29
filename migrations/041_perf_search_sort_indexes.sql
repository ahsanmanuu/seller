-- 041_perf_search_sort_indexes.sql
-- Idempotent search & sort indexes for Supabase Postgres multi-tenant tables.
-- Safe to re-run: checks table & column existence before creating each index.

DO $$
DECLARE
  idx_sql TEXT;
  idx_list TEXT[] := ARRAY[
    'CREATE INDEX IF NOT EXISTS idx_stores_owner_email ON public.stores (owner_email)',
    'CREATE INDEX IF NOT EXISTS idx_stores_slug ON public.stores (slug)',
    'CREATE INDEX IF NOT EXISTS idx_stores_category ON public.stores (category)',
    'CREATE INDEX IF NOT EXISTS idx_stores_created_at ON public.stores (created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_store_domains_custom ON public.store_domains (domain_type, domain_name)',
    'CREATE INDEX IF NOT EXISTS idx_store_domains_store_id ON public.store_domains (store_id)',
    'CREATE INDEX IF NOT EXISTS idx_products_store_active_featured ON public.products (store_id, active, featured)',
    'CREATE INDEX IF NOT EXISTS idx_products_store_category ON public.products (store_id, category)',
    'CREATE INDEX IF NOT EXISTS idx_products_store_created_at ON public.products (store_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_orders_store_created_at ON public.orders (store_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_orders_email ON public.orders (email)',
    'CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status)',
    'CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders (payment_status)',
    'CREATE INDEX IF NOT EXISTS idx_orders_fulfillment_status ON public.orders (fulfillment_status)',
    'CREATE INDEX IF NOT EXISTS idx_orders_order_number ON public.orders (order_number)',
    'CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id)',
    'CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items (product_id)',
    'CREATE INDEX IF NOT EXISTS idx_buyer_accounts_email ON public.buyer_accounts (email)',
    'CREATE INDEX IF NOT EXISTS idx_buyer_accounts_store_created ON public.buyer_accounts (store_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_customer_reviews_store_created ON public.customer_reviews (store_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_customer_tickets_store_updated ON public.customer_tickets (store_id, updated_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_customer_warranties_store_created ON public.customer_warranties (store_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_customer_addresses_email ON public.customer_addresses (customer_email)',
    'CREATE INDEX IF NOT EXISTS idx_wallet_txns_email_created ON public.wallet_transactions (customer_email, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_wallet_txns_store_created ON public.wallet_transactions (store_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_lead_messages_store_lead_ts ON public.lead_generation_messages (store_id, lead_id, timestamp)',
    'CREATE INDEX IF NOT EXISTS idx_lead_questions_store_lead_created ON public.lead_generation_questions (store_id, lead_id, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_lead_attachments_store_lead_uploaded ON public.lead_generation_attachments (store_id, lead_id, uploaded_at)',
    'CREATE INDEX IF NOT EXISTS idx_store_analytics_store_ts ON public.store_analytics_events (store_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_testimonials_store_status ON public.testimonials (store_id, status, created_at DESC)'
  ];
BEGIN
  FOREACH idx_sql IN ARRAY idx_list LOOP
    BEGIN
      EXECUTE idx_sql;
    EXCEPTION
      WHEN undefined_table OR undefined_column THEN
        NULL;
    END;
  END LOOP;
END $$;
