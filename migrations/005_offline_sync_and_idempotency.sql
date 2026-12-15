-- =========================================================================
-- MIGRATION 005: WEBHOOK IDEMPOTENCY & OFFLINE CLIENT SYNC LEDGER
-- =========================================================================

-- 1. WEBHOOK IDEMPOTENCY LEDGER (Guarantee exact-once processing)
CREATE TABLE IF NOT EXISTS public.webhook_idempotency_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider TEXT NOT NULL CHECK (provider IN ('whatsapp', 'meta_ads', 'shopify', 'razorpay', 'shiprocket', 'custom')),
    event_id TEXT NOT NULL,
    store_id TEXT REFERENCES public.stores(id) ON DELETE CASCADE,
    request_signature TEXT,
    status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed')),
    payload_hash TEXT NOT NULL,
    response_payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMPTZ,
    CONSTRAINT unq_provider_event_id UNIQUE (provider, event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_idempotency_lookup ON public.webhook_idempotency_keys(provider, event_id);
CREATE INDEX IF NOT EXISTS idx_webhook_idempotency_created ON public.webhook_idempotency_keys(created_at DESC);

-- 2. OFFLINE MUTATION SYNC QUEUE (Server-side tracking of client sync requests)
CREATE TABLE IF NOT EXISTS public.sync_mutation_queue (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL,
    entity TEXT NOT NULL CHECK (entity IN ('page', 'section', 'token', 'custom_code', 'product', 'schema', 'flow')),
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),
    payload JSONB NOT NULL,
    base_version BIGINT NOT NULL,
    server_version BIGINT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'conflict', 'failed')),
    retry_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    applied_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sync_queue_store ON public.sync_mutation_queue(store_id, status);

-- 3. SYNC CONFLICT LOGS (Durable conflict history & resolution audit)
CREATE TABLE IF NOT EXISTS public.sync_conflict_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    mutation_id TEXT,
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    client_payload JSONB NOT NULL,
    server_payload JSONB NOT NULL,
    resolution_strategy TEXT NOT NULL DEFAULT 'last_write_wins' CHECK (resolution_strategy IN ('last_write_wins', 'client_draft', 'manual_merge')),
    resolved_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    resolved_by TEXT NOT NULL DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_sync_conflicts_store ON public.sync_conflict_logs(store_id);

-- Enable RLS
ALTER TABLE public.webhook_idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_mutation_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_conflict_logs ENABLE ROW LEVEL SECURITY;

-- Policies:
-- Webhook keys are written by service/edge handlers, readable by store admins
CREATE POLICY "Store admins view webhook idempotency logs"
ON public.webhook_idempotency_keys FOR SELECT
USING (store_id IS NULL OR public.is_store_member(store_id, 'admin'));

-- Sync mutations and conflicts are managed by authenticated store staff
CREATE POLICY "Store staff manage sync mutation queue"
ON public.sync_mutation_queue FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store staff view sync conflict logs"
ON public.sync_conflict_logs FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

