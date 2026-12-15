-- 001_catalog_and_flow_schema.sql
-- Additional tables for end-to-end flows: catalog, product variants, analytics, sync runs.

-- =========================================================
-- product variants
-- =========================================================
create table public.product_variants (
  id uuid primary key default uuid_generate_v4(),
  product_id uuid references public.products(id) on delete cascade,
  sku text unique,
  name text,
  price numeric(12,2) default 0,
  stock_quantity integer default 0,
  options jsonb default '{}',
  created_at timestamptz default now()
);

-- =========================================================
-- product images / media
-- =========================================================
create table public.product_images (
  id uuid primary key default uuid_generate_v4(),
  product_id uuid references public.products(id) on delete cascade,
  url text not null,
  alt text,
  position integer default 0,
  created_at timestamptz default now()
);

-- =========================================================
-- collections (manual & automated)
-- =========================================================
create table public.collections (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  name text not null,
  slug text not null,
  type text default 'manual', -- 'manual' | 'automated'
  rules jsonb default '[]',   -- [{ field, operator, value }]
  product_ids uuid[] default '{}',
  featured boolean default false,
  is_published boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- external sync runs (for dashboard sync failures widget)
-- =========================================================
create table public.external_sync_runs (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  source text,               -- e.g. 'shopify', 'amazon', 'csv'
  status text default 'running', -- running | completed | failed
  records_processed integer default 0,
  records_failed integer default 0,
  error text,
  started_at timestamptz default now(),
  finished_at timestamptz
);

-- =========================================================
-- analytics events (for dashboard AI suggestions & KPI)
-- =========================================================
create table public.analytics_events (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  event text not null,       -- e.g. 'product.published', 'order.created'
  payload jsonb default '{}',
  created_at timestamptz default now()
);

-- =========================================================
-- active store session (multi-tenant context, Flow 2)
-- =========================================================
create table public.store_sessions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id),
  store_id uuid references public.stores(id) on delete cascade,
  active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- indexes
-- =========================================================
create index idx_product_variants_product on public.product_variants(product_id);
create index idx_product_images_product on public.product_images(product_id);
create index idx_collections_store on public.collections(store_id);
create index idx_collections_slug on public.collections(slug);
create index idx_external_sync_runs_store on public.external_sync_runs(store_id);
create index idx_analytics_events_store on public.analytics_events(store_id);
create index idx_store_sessions_user on public.store_sessions(user_id);

-- =========================================================
-- row-level security policies for flow tables
-- =========================================================
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.collections enable row level security;
alter table public.external_sync_runs enable row level security;
alter table public.analytics_events enable row level security;
alter table public.store_sessions enable row level security;

create policy "product variants scoped to store" on public.product_variants
  for all using (
    product_id in (select id from public.products where store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    ))
  );

create policy "product images scoped to store" on public.product_images
  for all using (
    product_id in (select id from public.products where store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    ))
  );

create policy "store sessions user-scoped" on public.store_sessions
  for all using (user_id = auth.uid());

create policy "analytics events store-scoped" on public.analytics_events
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "external sync runs store-scoped" on public.external_sync_runs
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );
