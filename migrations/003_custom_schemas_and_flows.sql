-- =========================================================================
-- MIGRATION 003: CUSTOM SCHEMAS, CONTENT MODELS, FUNCTIONS, HOOKS & FLOWS
-- =========================================================================

-- 1. CUSTOM SCHEMAS TABLE (Seller-Defined Content Models)
CREATE TABLE IF NOT EXISTS public.custom_schemas (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    icon TEXT DEFAULT 'database',
    fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_system BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_by TEXT NOT NULL DEFAULT 'seller',
    CONSTRAINT unq_store_custom_schema_slug UNIQUE (store_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_custom_schemas_store ON public.custom_schemas(store_id);

-- 2. CUSTOM RECORDS TABLE (Instances of Custom Schemas)
CREATE TABLE IF NOT EXISTS public.custom_records (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    schema_id TEXT NOT NULL REFERENCES public.custom_schemas(id) ON DELETE CASCADE,
    slug TEXT,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    published BOOLEAN NOT NULL DEFAULT true,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_by TEXT NOT NULL DEFAULT 'seller'
);

CREATE INDEX IF NOT EXISTS idx_custom_records_schema ON public.custom_records(store_id, schema_id);
CREATE INDEX IF NOT EXISTS idx_custom_records_published ON public.custom_records(store_id, published);

-- 3. STORE FUNCTIONS TABLE (Custom Serverless Functions & Business Logic)
CREATE TABLE IF NOT EXISTS public.store_functions (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    runtime TEXT NOT NULL DEFAULT 'javascript' CHECK (runtime IN ('javascript', 'typescript')),
    code TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    timeout_ms INT NOT NULL DEFAULT 3000,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_by TEXT NOT NULL DEFAULT 'seller',
    CONSTRAINT unq_store_function_name UNIQUE (store_id, name)
);

CREATE INDEX IF NOT EXISTS idx_store_functions_store ON public.store_functions(store_id, is_active);

-- 4. STORE HOOKS TABLE (Lifecycle Event Hooks)
CREATE TABLE IF NOT EXISTS public.store_hooks (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN (
        'product.before_create', 'product.after_create',
        'order.before_create', 'order.after_create', 'order.status_change',
        'customer.registered', 'cart.abandoned'
    )),
    function_id TEXT REFERENCES public.store_functions(id) ON DELETE CASCADE,
    endpoint_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_store_hooks_event ON public.store_hooks(store_id, event_type, is_active);

-- 5. STORE FLOWS TABLE (Event-Driven Business Logic Automations)
CREATE TABLE IF NOT EXISTS public.store_flows (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    trigger_type TEXT NOT NULL CHECK (trigger_type IN (
        'order_created', 'order_dispatched', 'order_delivered',
        'stock_low', 'abandoned_cart', 'customer_signup', 'review_received', 'cron_schedule'
    )),
    trigger_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
    actions JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    total_runs INT NOT NULL DEFAULT 0,
    last_run_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_by TEXT NOT NULL DEFAULT 'seller'
);

CREATE INDEX IF NOT EXISTS idx_store_flows_trigger ON public.store_flows(store_id, trigger_type, is_active);

-- Enable RLS across all 5 tables
ALTER TABLE public.custom_schemas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_functions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_hooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_flows ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Schemas
CREATE POLICY "Public read for custom schemas"
ON public.custom_schemas FOR SELECT
USING (true);

CREATE POLICY "Staff manage custom schemas"
ON public.custom_schemas FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- Records
CREATE POLICY "Public read published records"
ON public.custom_records FOR SELECT
USING (published = true OR public.is_store_member(store_id, 'viewer'));

CREATE POLICY "Staff manage custom records"
ON public.custom_records FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- Functions, Hooks, Flows
CREATE POLICY "Admins manage store functions"
ON public.store_functions FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

CREATE POLICY "Admins manage store hooks"
ON public.store_hooks FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

CREATE POLICY "Admins manage store flows"
ON public.store_flows FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

