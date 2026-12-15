-- 002_external_ingestion.sql
-- Tables for Flow 6: External Product Ingestion
-- Tracks external sources, record mappings, and idempotent ingestion.

-- =========================================================
-- external sources (Shopify, Amazon, CSV, etc.)
-- =========================================================
create table public.external_sources (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  name text not null,                 -- e.g. 'shopify', 'amazon', 'csv'
  type text not null,                 -- 'ecommerce' | 'csv' | 'api'
  hmac_secret text,                   -- shared secret for HMAC validation
  api_key text,                       -- optional API key
  base_url text,                      -- source base URL
  config jsonb default '{}',          -- source-specific config
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- external record mapping (idempotency: source_id + external_id)
-- =========================================================
create table public.external_records (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  source_id uuid references public.external_sources(id) on delete cascade,
  external_source_id text not null,   -- source-specific source identifier
  external_id text not null,          -- source-specific record identifier
  internal_product_id uuid references public.products(id) on delete cascade,
  external_checksum text,             -- hash of payload to detect changes
  last_synced_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (source_id, external_source_id, external_id)
);

-- =========================================================
-- external sync runs (idempotency key tracking + summary)
-- =========================================================
create table public.external_sync_runs (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  source_id uuid references public.external_sources(id) on delete cascade,
  idempotency_key text not null,
  status text default 'running',      -- running | completed | failed | skipped
  products_imported integer default 0,
  products_updated integer default 0,
  products_skipped integer default 0,
  errors jsonb default '[]',
  started_at timestamptz default now(),
  finished_at timestamptz,
  unique (source_id, idempotency_key)
);

-- =========================================================
-- indexes
-- =========================================================
create index idx_external_sources_store on public.external_sources(store_id);
create index idx_external_records_store on public.external_records(store_id);
create index idx_external_records_mapping on public.external_records(source_id, external_source_id, external_id);
create index idx_external_sync_runs_store on public.external_sync_runs(store_id);
create index idx_external_sync_runs_idempotency on public.external_sync_runs(source_id, idempotency_key);

-- =========================================================
-- row-level security
-- =========================================================
alter table public.external_sources enable row level security;
alter table public.external_records enable row level security;
alter table public.external_sync_runs enable row level security;

create policy "external sources scoped to store" on public.external_sources
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "external records scoped to store" on public.external_records
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "external sync runs scoped to store" on public.external_sync_runs
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );
