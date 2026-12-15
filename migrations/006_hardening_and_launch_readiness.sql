-- =========================================================================
-- MIGRATION 006: HARDENING & LAUNCH READINESS
-- Fixes cross-tenant RLS gaps, adds GDPR consent/deletion audit tables,
-- flow execution logs, performance indexes, and private storage policies.
-- Run after migrations 001-005.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. GDPR / DPDP CONSENT & PRIVACY REQUEST AUDIT
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.consent_records (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    marketing_consent BOOLEAN NOT NULL DEFAULT false,
    analytics_consent BOOLEAN NOT NULL DEFAULT false,
    necessary_consent BOOLEAN NOT NULL DEFAULT true,
    source TEXT NOT NULL DEFAULT 'storefront',
    policy_version TEXT NOT NULL DEFAULT '2026-11',
    ip_hash TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_consent_store_email ON public.consent_records(store_id, email, created_at DESC);

CREATE TABLE IF NOT EXISTS public.privacy_requests (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('export', 'delete')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled', 'expired')),
    reason TEXT,
    token_hash TEXT NOT NULL UNIQUE,
    ip_hash TEXT,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    expires_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_privacy_requests_store ON public.privacy_requests(store_id, status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_email ON public.privacy_requests(store_id, email);

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store staff view consent records" ON public.consent_records;
CREATE POLICY "Store staff view consent records"
ON public.consent_records FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
);

DROP POLICY IF EXISTS "Store staff view privacy requests" ON public.privacy_requests;
CREATE POLICY "Store staff view privacy requests"
ON public.privacy_requests FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

-- Consent columns on Supabase customers mirror (local JSON schema is canonical offline)
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS analytics_consent BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS consent_updated_at TIMESTAMPTZ;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS consent_source TEXT;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS anonymized_at TIMESTAMPTZ;

-- -------------------------------------------------------------------------
-- 2. AUTOMATION FLOW EXECUTION AUDIT
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.flow_run_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    flow_id TEXT NOT NULL,
    trigger_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'completed', 'failed', 'skipped')),
    event_payload JSONB,
    error_message TEXT,
    duration_ms INT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_flow_run_logs_store ON public.flow_run_logs(store_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_flow_run_logs_failures ON public.flow_run_logs(store_id, status) WHERE status = 'failed';

ALTER TABLE public.flow_run_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store staff view flow run logs" ON public.flow_run_logs;
CREATE POLICY "Store staff view flow run logs"
ON public.flow_run_logs FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

-- -------------------------------------------------------------------------
-- 3. RLS HARDENING: DROP LEGACY / OVER-BROAD POLICIES
-- -------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public read-only access for active stores" ON public.stores;
DROP POLICY IF EXISTS "Public can view active stores" ON public.stores;
DROP POLICY IF EXISTS "Store owners can update their store" ON public.stores;
DROP POLICY IF EXISTS "Store owners and admins can update their store" ON public.stores;
DROP POLICY IF EXISTS "Authenticated users can create stores" ON public.stores;
DROP POLICY IF EXISTS "Authenticated sellers can register new store" ON public.stores;
DROP POLICY IF EXISTS "Only store owners can delete a store" ON public.stores;

DROP POLICY IF EXISTS "Public read access for active products" ON public.products;
DROP POLICY IF EXISTS "Public can view active products" ON public.products;
DROP POLICY IF EXISTS "Store staff can insert products" ON public.products;
DROP POLICY IF EXISTS "Store staff can update products" ON public.products;
DROP POLICY IF EXISTS "Store admins can delete products" ON public.products;
DROP POLICY IF EXISTS "Merchants can manage their own store products" ON public.products;

DROP POLICY IF EXISTS "Store members or buyers can view orders" ON public.orders;
DROP POLICY IF EXISTS "Public checkout can create orders" ON public.orders;
DROP POLICY IF EXISTS "Store staff can update order status" ON public.orders;
DROP POLICY IF EXISTS "Merchants can only view their own store orders" ON public.orders;
DROP POLICY IF EXISTS "Public customer checkout can create order" ON public.orders;
DROP POLICY IF EXISTS "Merchants can update their own store orders" ON public.orders;

DROP POLICY IF EXISTS "Access order items via order permission" ON public.order_items;
DROP POLICY IF EXISTS "Public checkout can insert order items" ON public.order_items;
DROP POLICY IF EXISTS "Merchants can only view their store order items" ON public.order_items;
DROP POLICY IF EXISTS "Customer checkout can insert order items" ON public.order_items;

DROP POLICY IF EXISTS "Store staff can view customers" ON public.customers;
DROP POLICY IF EXISTS "Store staff or checkout can insert customers" ON public.customers;
DROP POLICY IF EXISTS "Store staff can update customers" ON public.customers;
DROP POLICY IF EXISTS "Merchants can only view their own customers" ON public.customers;

DROP POLICY IF EXISTS "Buyers can view their own account" ON public.buyer_accounts;
DROP POLICY IF EXISTS "Buyers can update their own account" ON public.buyer_accounts;
DROP POLICY IF EXISTS "Anyone can register a buyer account" ON public.buyer_accounts;
DROP POLICY IF EXISTS "Buyer manages own account" ON public.buyer_accounts;

DROP POLICY IF EXISTS "Buyers can manage their addresses" ON public.customer_addresses;
DROP POLICY IF EXISTS "Customer manages own addresses" ON public.customer_addresses;
DROP POLICY IF EXISTS "Buyers and store staff can access tickets" ON public.customer_tickets;
DROP POLICY IF EXISTS "Customer manages own tickets" ON public.customer_tickets;
DROP POLICY IF EXISTS "Buyers and store staff can access warranties" ON public.customer_warranties;
DROP POLICY IF EXISTS "Customer views warranties" ON public.customer_warranties;
DROP POLICY IF EXISTS "Buyers can view their wallet" ON public.customer_wallets;
DROP POLICY IF EXISTS "Customer views wallet" ON public.customer_wallets;
DROP POLICY IF EXISTS "Buyers can view their wallet transactions" ON public.wallet_transactions;
DROP POLICY IF EXISTS "Customer views wallet transactions" ON public.wallet_transactions;
DROP POLICY IF EXISTS "Public can view approved reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Authenticated buyers can submit reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Public views reviews" ON public.customer_reviews;

DROP POLICY IF EXISTS "Public read for custom schemas" ON public.custom_schemas;
DROP POLICY IF EXISTS "Staff manage custom schemas" ON public.custom_schemas;
DROP POLICY IF EXISTS "Public read published records" ON public.custom_records;
DROP POLICY IF EXISTS "Staff manage custom records" ON public.custom_records;

DROP POLICY IF EXISTS "Sellers can manage their own builder projects" ON public.store_builder_projects;
DROP POLICY IF EXISTS "Sellers can manage their own builder pages" ON public.store_builder_pages;
DROP POLICY IF EXISTS "Sellers can manage their own builder revisions" ON public.store_builder_revisions;
DROP POLICY IF EXISTS "Sellers can manage their own builder assets" ON public.store_builder_assets;
DROP POLICY IF EXISTS "Public read-only access for published storefront revisions" ON public.store_builder_revisions;

-- Drop Phase 13 policy names too so this migration can be re-run safely.
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND policyname = ANY (ARRAY[
              'stores_public_read', 'stores_member_update', 'stores_owner_delete', 'stores_owner_insert',
              'products_public_read_active', 'products_staff_insert', 'products_staff_update', 'products_admin_delete',
              'orders_read_tenant_or_buyer', 'orders_insert_authenticated', 'orders_staff_update',
              'order_items_read_tenant_or_buyer', 'order_items_insert_authenticated',
              'customers_read_tenant_or_buyer', 'customers_insert_authenticated', 'customers_staff_update',
              'buyer_accounts_self_read', 'buyer_accounts_self_update', 'buyer_accounts_register_authenticated',
              'addresses_tenant_or_owner', 'tickets_tenant_or_owner', 'warranties_tenant_or_owner',
              'wallets_tenant_or_owner', 'wallet_tx_tenant_or_owner',
              'reviews_public_read_approved', 'reviews_owner_insert',
              'custom_schemas_public_read', 'custom_schemas_staff_manage',
              'custom_records_public_read_published', 'custom_records_staff_manage',
              'builder_projects_tenant', 'builder_pages_tenant', 'builder_revisions_tenant',
              'builder_assets_tenant', 'builder_asset_usages_tenant', 'builder_components_tenant',
              'builder_templates_tenant', 'builder_conversations_tenant', 'builder_messages_tenant',
              'builder_memories_tenant', 'builder_code_artifacts_tenant', 'builder_builds_tenant',
              'base_sellers_select', 'base_sellers_insert', 'base_sellers_update', 'base_sellers_delete',
              'base_store_settings_staff', 'base_store_themes_public_read', 'base_store_themes_staff',
              'base_store_theme_sections_staff', 'base_store_theme_pages_public_read', 'base_store_theme_pages_staff',
              'base_store_assets_staff', 'base_store_theme_files_staff',
              'base_order_tracking_read', 'base_order_tracking_staff',
              'base_order_invoices_read', 'base_order_invoices_staff',
              'base_store_locations_public_read', 'base_store_locations_staff',
              'base_store_domains_public_read', 'base_store_domains_staff'
          ])
    LOOP
        EXECUTE format('DROP POLICY %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

-- Drop any remaining permissive policies on managed tables (for example the
-- Supabase table editor defaults such as "Enable read access for all users").
-- Intentional public-read policies are recreated in section 4/4b.
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = ANY (ARRAY[
              'stores', 'products', 'orders', 'order_items', 'customers',
              'buyer_accounts', 'customer_addresses', 'customer_tickets',
              'customer_warranties', 'customer_wallets', 'wallet_transactions',
              'customer_reviews', 'custom_schemas', 'custom_records',
              'store_flows', 'store_functions', 'store_hooks',
              'store_builder_projects', 'store_builder_pages', 'store_builder_revisions',
              'store_builder_assets', 'store_builder_asset_usages', 'store_builder_components',
              'store_builder_templates', 'store_builder_conversations', 'store_builder_messages',
              'store_builder_memories', 'store_builder_code_artifacts', 'store_builder_builds',
              'consent_records', 'privacy_requests', 'flow_run_logs',
              'webhook_idempotency_keys', 'sync_mutation_queue', 'sync_conflict_logs',
              'sellers', 'store_settings', 'store_themes', 'store_theme_sections',
              'store_theme_pages', 'store_assets', 'store_theme_files',
              'order_tracking_events', 'order_invoices', 'store_locations', 'store_domains',
              'store_members'
          ])
          AND (
              (cmd = 'SELECT' AND qual = 'true')
              OR (cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE') AND (qual = 'true' OR with_check = 'true'))
          )
    LOOP
        EXECUTE format('DROP POLICY %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

-- -------------------------------------------------------------------------
-- 4. RLS HARDENING: TENANT-SCOPED POLICIES
-- -------------------------------------------------------------------------
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stores_public_read" ON public.stores FOR SELECT USING (true);
CREATE POLICY "stores_member_update" ON public.stores FOR UPDATE USING (public.is_store_member(id, 'admin')) WITH CHECK (public.is_store_member(id, 'admin'));
CREATE POLICY "stores_owner_delete" ON public.stores FOR DELETE USING (public.is_store_member(id, 'owner'));
CREATE POLICY "stores_owner_insert" ON public.stores FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "products_public_read_active" ON public.products FOR SELECT
USING (status = 'ACTIVE' OR public.is_store_member(store_id, 'viewer'));
CREATE POLICY "products_staff_insert" ON public.products FOR INSERT WITH CHECK (public.is_store_member(store_id, 'staff'));
CREATE POLICY "products_staff_update" ON public.products FOR UPDATE USING (public.is_store_member(store_id, 'staff')) WITH CHECK (public.is_store_member(store_id, 'staff'));
CREATE POLICY "products_admin_delete" ON public.products FOR DELETE USING (public.is_store_member(store_id, 'admin'));

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders_read_tenant_or_buyer" ON public.orders FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);
CREATE POLICY "orders_insert_authenticated" ON public.orders FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "orders_staff_update" ON public.orders FOR UPDATE
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "order_items_read_tenant_or_buyer" ON public.order_items FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_items.order_id
          AND (
              public.is_store_member(o.store_id, 'staff')
              OR (auth.jwt()->>'email' IS NOT NULL AND o.customer_email = auth.jwt()->>'email')
          )
    )
);
CREATE POLICY "order_items_insert_authenticated" ON public.order_items FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "customers_read_tenant_or_buyer" ON public.customers FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
);
CREATE POLICY "customers_insert_authenticated" ON public.customers FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "customers_staff_update" ON public.customers FOR UPDATE
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.buyer_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "buyer_accounts_self_read" ON public.buyer_accounts FOR SELECT
USING (auth.uid()::text = id OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email'));
CREATE POLICY "buyer_accounts_self_update" ON public.buyer_accounts FOR UPDATE
USING (auth.uid()::text = id OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email'))
WITH CHECK (auth.uid()::text = id OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email'));
CREATE POLICY "buyer_accounts_register_authenticated" ON public.buyer_accounts FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "addresses_tenant_or_owner" ON public.customer_addresses FOR ALL
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
)
WITH CHECK (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);

ALTER TABLE public.customer_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tickets_tenant_or_owner" ON public.customer_tickets FOR ALL
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
)
WITH CHECK (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);

ALTER TABLE public.customer_warranties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "warranties_tenant_or_owner" ON public.customer_warranties FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);

ALTER TABLE public.customer_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wallets_tenant_or_owner" ON public.customer_wallets FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);

ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wallet_tx_tenant_or_owner" ON public.wallet_transactions FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);

ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reviews_public_read_approved" ON public.customer_reviews FOR SELECT
USING (status = 'APPROVED' OR public.is_store_member(store_id, 'staff'));
CREATE POLICY "reviews_owner_insert" ON public.customer_reviews FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL AND auth.jwt()->>'email' = customer_email);

ALTER TABLE public.custom_schemas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "custom_schemas_public_read" ON public.custom_schemas FOR SELECT USING (true);
CREATE POLICY "custom_schemas_staff_manage" ON public.custom_schemas FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.custom_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "custom_records_public_read_published" ON public.custom_records FOR SELECT
USING (published = true OR public.is_store_member(store_id, 'viewer'));
CREATE POLICY "custom_records_staff_manage" ON public.custom_records FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- Store builder: every table is scoped through store_id or its parent project.
ALTER TABLE public.store_builder_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_projects_tenant" ON public.store_builder_projects FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_builder_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_pages_tenant" ON public.store_builder_pages FOR ALL
USING (EXISTS (SELECT 1 FROM public.store_builder_projects p WHERE p.id = store_builder_pages.project_id AND public.is_store_member(p.store_id, 'staff')))
WITH CHECK (EXISTS (SELECT 1 FROM public.store_builder_projects p WHERE p.id = store_builder_pages.project_id AND public.is_store_member(p.store_id, 'staff')));

ALTER TABLE public.store_builder_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_revisions_tenant" ON public.store_builder_revisions FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_builder_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_assets_tenant" ON public.store_builder_assets FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_builder_asset_usages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_asset_usages_tenant" ON public.store_builder_asset_usages FOR ALL
USING (EXISTS (SELECT 1 FROM public.store_builder_assets a WHERE a.id = store_builder_asset_usages.asset_id AND public.is_store_member(a.store_id, 'staff')))
WITH CHECK (EXISTS (SELECT 1 FROM public.store_builder_assets a WHERE a.id = store_builder_asset_usages.asset_id AND public.is_store_member(a.store_id, 'staff')));

ALTER TABLE public.store_builder_components ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_components_tenant" ON public.store_builder_components FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_builder_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_templates_tenant" ON public.store_builder_templates FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_builder_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_conversations_tenant" ON public.store_builder_conversations FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_builder_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_messages_tenant" ON public.store_builder_messages FOR ALL
USING (EXISTS (SELECT 1 FROM public.store_builder_conversations c WHERE c.id = store_builder_messages.conversation_id AND public.is_store_member(c.store_id, 'staff')))
WITH CHECK (EXISTS (SELECT 1 FROM public.store_builder_conversations c WHERE c.id = store_builder_messages.conversation_id AND public.is_store_member(c.store_id, 'staff')));

ALTER TABLE public.store_builder_memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_memories_tenant" ON public.store_builder_memories FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_builder_code_artifacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_code_artifacts_tenant" ON public.store_builder_code_artifacts FOR ALL
USING (EXISTS (SELECT 1 FROM public.store_builder_projects p WHERE p.id = store_builder_code_artifacts.project_id AND public.is_store_member(p.store_id, 'staff')))
WITH CHECK (EXISTS (SELECT 1 FROM public.store_builder_projects p WHERE p.id = store_builder_code_artifacts.project_id AND public.is_store_member(p.store_id, 'staff')));

ALTER TABLE public.store_builder_builds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "builder_builds_tenant" ON public.store_builder_builds FOR ALL
USING (EXISTS (SELECT 1 FROM public.store_builder_projects p WHERE p.id = store_builder_builds.project_id AND public.is_store_member(p.store_id, 'staff')))
WITH CHECK (EXISTS (SELECT 1 FROM public.store_builder_projects p WHERE p.id = store_builder_builds.project_id AND public.is_store_member(p.store_id, 'staff')));

-- -------------------------------------------------------------------------
-- 4b. RLS FOR BASE TABLES CREATED BY MIGRATION 000
-- -------------------------------------------------------------------------
ALTER TABLE public.sellers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_sellers_select" ON public.sellers FOR SELECT
USING (user_id = auth.uid() OR (store_id IS NOT NULL AND public.is_store_member(store_id, 'staff')));
CREATE POLICY "base_sellers_insert" ON public.sellers FOR INSERT
WITH CHECK (user_id = auth.uid());
CREATE POLICY "base_sellers_update" ON public.sellers FOR UPDATE
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "base_sellers_delete" ON public.sellers FOR DELETE
USING (user_id = auth.uid());

-- Recovery tokens are service-role only: RLS enabled with no policies.
ALTER TABLE public.auth_recovery_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_store_settings_staff" ON public.store_settings FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_themes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_store_themes_public_read" ON public.store_themes FOR SELECT
USING (is_published = true OR public.is_store_member(store_id, 'viewer'));
CREATE POLICY "base_store_themes_staff" ON public.store_themes FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_theme_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_store_theme_sections_staff" ON public.store_theme_sections FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_theme_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_store_theme_pages_public_read" ON public.store_theme_pages FOR SELECT
USING (is_published = true OR public.is_store_member(store_id, 'viewer'));
CREATE POLICY "base_store_theme_pages_staff" ON public.store_theme_pages FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_store_assets_staff" ON public.store_assets FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_theme_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_store_theme_files_staff" ON public.store_theme_files FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.order_tracking_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_order_tracking_read" ON public.order_tracking_events FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_tracking_events.order_id
          AND o.customer_email = auth.jwt()->>'email'
    ))
);
CREATE POLICY "base_order_tracking_staff" ON public.order_tracking_events FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.order_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_order_invoices_read" ON public.order_invoices FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_invoices.order_id
          AND o.customer_email = auth.jwt()->>'email'
    ))
);
CREATE POLICY "base_order_invoices_staff" ON public.order_invoices FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_store_locations_public_read" ON public.store_locations FOR SELECT USING (true);
CREATE POLICY "base_store_locations_staff" ON public.store_locations FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

ALTER TABLE public.store_domains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "base_store_domains_public_read" ON public.store_domains FOR SELECT USING (true);
CREATE POLICY "base_store_domains_staff" ON public.store_domains FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));
-- -------------------------------------------------------------------------
-- 5. STORAGE POLICIES
-- Public storefront media is readable; private documents are never public.
-- Upload paths are namespaced as <store_id>/<asset_type>/<file>.
-- -------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
    ('product-images', 'product-images', true),
    ('store-assets', 'store-assets', true),
    ('order-documents', 'order-documents', false)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS "Public read product images" ON storage.objects;
DROP POLICY IF EXISTS "Public read store assets" ON storage.objects;
DROP POLICY IF EXISTS "Public read order documents" ON storage.objects;
DROP POLICY IF EXISTS "Store staff manage product images" ON storage.objects;
DROP POLICY IF EXISTS "Store staff manage store assets" ON storage.objects;
DROP POLICY IF EXISTS "Store staff manage order documents" ON storage.objects;

CREATE POLICY "Public read product images"
ON storage.objects FOR SELECT
USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id = (storage.foldername(name))[1])
);

CREATE POLICY "Public read store assets"
ON storage.objects FOR SELECT
USING (
    bucket_id = 'store-assets'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id = (storage.foldername(name))[1])
);

CREATE POLICY "Store staff manage product images"
ON storage.objects FOR ALL
USING (
    bucket_id = 'product-images'
    AND public.is_store_member((storage.foldername(name))[1], 'staff')
)
WITH CHECK (
    bucket_id = 'product-images'
    AND public.is_store_member((storage.foldername(name))[1], 'staff')
);

CREATE POLICY "Store staff manage store assets"
ON storage.objects FOR ALL
USING (
    bucket_id = 'store-assets'
    AND public.is_store_member((storage.foldername(name))[1], 'staff')
)
WITH CHECK (
    bucket_id = 'store-assets'
    AND public.is_store_member((storage.foldername(name))[1], 'staff')
);

CREATE POLICY "Store staff manage order documents"
ON storage.objects FOR ALL
USING (
    bucket_id = 'order-documents'
    AND public.is_store_member((storage.foldername(name))[1], 'staff')
)
WITH CHECK (
    bucket_id = 'order-documents'
    AND public.is_store_member((storage.foldername(name))[1], 'staff')
);

-- -------------------------------------------------------------------------
-- 6. PERFORMANCE INDEXES
-- -------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_orders_store_created ON public.orders(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON public.orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status_store ON public.orders(store_id, status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_products_store_status ON public.products(store_id, status);
CREATE INDEX IF NOT EXISTS idx_customers_store_email ON public.customers(store_id, email);
CREATE INDEX IF NOT EXISTS idx_addresses_store_email ON public.customer_addresses(store_id, customer_email);
CREATE INDEX IF NOT EXISTS idx_tickets_store_email ON public.customer_tickets(store_id, customer_email);
CREATE INDEX IF NOT EXISTS idx_warranties_store_email ON public.customer_warranties(store_id, customer_email);
CREATE INDEX IF NOT EXISTS idx_wallets_store_email ON public.customer_wallets(store_id, customer_email);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_store_email ON public.wallet_transactions(store_id, customer_email);
CREATE INDEX IF NOT EXISTS idx_reviews_store_created ON public.customer_reviews(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sb_pages_project_slug ON public.store_builder_pages(project_id, slug);
CREATE INDEX IF NOT EXISTS idx_sb_revisions_store_created ON public.store_builder_revisions(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sb_assets_store_created ON public.store_builder_assets(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_flows_store_active ON public.store_flows(store_id, is_active);
CREATE INDEX IF NOT EXISTS idx_webhook_idempotency_store ON public.webhook_idempotency_keys(store_id, created_at DESC);

-- -------------------------------------------------------------------------
-- 7. RLS VERIFICATION HELPER
-- Returns one row per issue. Empty result means the critical tables are OK.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_rls_hardening()
RETURNS TABLE (table_name TEXT, issue TEXT, details TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
    WITH required(tbl) AS (
        VALUES
            ('stores'), ('products'), ('orders'), ('order_items'), ('customers'),
            ('buyer_accounts'), ('customer_addresses'), ('customer_tickets'),
            ('customer_warranties'), ('customer_wallets'), ('wallet_transactions'),
            ('customer_reviews'), ('custom_schemas'), ('custom_records'),
            ('store_flows'), ('store_functions'), ('store_hooks'),
            ('store_builder_projects'), ('store_builder_pages'), ('store_builder_revisions'),
            ('store_builder_assets'), ('store_builder_asset_usages'), ('store_builder_components'),
            ('store_builder_templates'), ('store_builder_conversations'), ('store_builder_messages'),
            ('store_builder_memories'), ('store_builder_code_artifacts'), ('store_builder_builds'),
            ('consent_records'), ('privacy_requests'), ('flow_run_logs'),
            ('webhook_idempotency_keys'), ('sync_mutation_queue'), ('sync_conflict_logs'),
            ('sellers'), ('store_settings'), ('store_themes'), ('store_theme_sections'),
            ('store_theme_pages'), ('store_assets'), ('store_theme_files'),
            ('order_tracking_events'), ('order_invoices'), ('store_locations'), ('store_domains'),
            ('store_members')
    ),
    class_info AS (
        SELECT r.tbl, c.oid, c.relrowsecurity
        FROM required r
        LEFT JOIN pg_class c
          ON c.relname = r.tbl
         AND c.relnamespace = 'public'::regnamespace
    ),
    policy_info AS (
        SELECT c.tbl,
               count(p.policyname) AS policy_count,
               bool_or(
                   p.cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
                   AND (p.qual = 'true' OR p.with_check = 'true')
               ) AS insecure_write,
               bool_or(
                   p.cmd = 'SELECT'
                   AND p.qual = 'true'
                   AND c.tbl NOT IN ('stores', 'custom_schemas', 'store_locations', 'store_domains')
               ) AS insecure_read
        FROM class_info c
        LEFT JOIN pg_policies p
          ON p.schemaname = 'public'
         AND p.tablename = c.tbl
        GROUP BY c.tbl
    )
    SELECT c.tbl::text,
           CASE
               WHEN c.oid IS NULL THEN 'MISSING_TABLE'
               WHEN c.relrowsecurity IS FALSE THEN 'RLS_DISABLED'
               WHEN COALESCE(p.insecure_write, false) THEN 'INSECURE_WRITE_POLICY'
               WHEN COALESCE(p.insecure_read, false) THEN 'INSECURE_READ_POLICY'
               WHEN COALESCE(p.policy_count, 0) = 0 THEN 'NO_POLICIES'
           END,
           'rls=' || COALESCE(c.relrowsecurity, false)::text || ', policies=' || COALESCE(p.policy_count, 0)::text
    FROM class_info c
    LEFT JOIN policy_info p ON p.tbl = c.tbl
    WHERE c.oid IS NULL
       OR c.relrowsecurity IS FALSE
       OR COALESCE(p.insecure_write, false)
       OR COALESCE(p.insecure_read, false)
       OR COALESCE(p.policy_count, 0) = 0;
$$;

COMMENT ON FUNCTION public.verify_rls_hardening() IS
    'Phase 13 launch gate: returns any critical table with missing RLS or an insecure write policy.';
