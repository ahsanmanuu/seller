-- 000_base_schema.sql
-- Base Supabase schema for SellerHub multi‑tenant SaaS.
-- Run with: supabase db reset --schema public   (or migrate up via supabase migration up)

-- Enable extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- =========================================================
-- core table: stores (the heart of multi‑tenancy)
-- =========================================================
create table public.stores (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text unique not null,
  owner_email text not null,
  gstin text,
  custom_domain text,
  status text default 'ACTIVE',
  theme_id text,
  theme_config jsonb default '{}',
  metrics jsonb default '{}',
  preferences jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Row‑level security (RLS) will be enabled later in production;
-- for now the tables are open for the Express backend.

-- =========================================================
-- buyer accounts (registered buyers / customers)
-- =========================================================
create table public.buyer_accounts (
  id uuid primary key default uuid_generate_v4(),
  email text unique not null,
  name text,
  role text default 'viewer',
  is_active boolean default true,
  store_id uuid references public.stores(id) on delete cascade,
  created_at timestamptz default now()
);

-- =========================================================
-- store members (RBAC inside a store)
-- =========================================================
create table public.store_members (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  user_id uuid references auth.users(id),
  role text default 'viewer',
  is_active boolean default true,
  joined_at timestamptz default now()
);

-- =========================================================
-- orders (seller‑generated orders)
-- =========================================================
create table public.orders (
  id uuid primary key default uuid_generate_v4(),
  order_number text not null,
  store_id uuid references public.stores(id) on delete cascade,
  customer_id uuid references public.buyer_accounts(id),
  total numeric(12,2) default 0,
  status text default 'CONFIRMED',
  currency text default 'INR',
  payment_method text,
  payment_status text default 'PAID',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- order timeline events (optional)
create table public.order_timeline (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade,
  event text not null,
  details jsonb default '{}',
  created_at timestamptz default now()
);

-- =========================================================
-- shipments (logistics)
-- =========================================================
create table public.shipments (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade,
  carrier text,
  tracking_number text,
  status text default 'PENDING',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- transactions (payments / refunds / payouts)
-- =========================================================
create table public.transactions (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id),
  type text not null,               -- e.g. 'sale','refund','payout'
  amount numeric(12,2) default 0,
  currency text default 'INR',
  status text default 'COMPLETED',
  provider text,                    -- e.g. 'razorpay','stripe'
  raw_payload jsonb default '{}',
  created_at timestamptz default now()
);

-- =========================================================
-- coupons / discounts
-- =========================================================
create table public.coupons (
  id uuid primary key default uuid_generate_v4(),
  code text unique not null,
  store_id uuid references public.stores(id) on delete cascade,
  discount_percent numeric(5,2) default 0,
  max_uses integer default -1,       -- -1 means unlimited
  current_uses integer default 0,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- =========================================================
-- editor / content scaffolding tables
-- =========================================================
create table public.pages (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  path text not null,                 -- e.g. '/about', '/policy'
  content jsonb default '{}',
  is_published boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.routes (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  path text not null,
  component text,                     -- front‑end component name or path
  auth_guard text default 'public',   -- 'public' | 'buyer' | 'seller'
  is_published boolean default false,
  created_at timestamptz default now()
);

create table public.navigations (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  label text not null,
  parent_id uuid references public.navigations(id),
  order_num integer default 0,
  is_published boolean default false,
  created_at timestamptz default now()
);

create table public.content_types (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  name text not null,                 -- e.g. 'article', 'faq'
  schema jsonb default '{}',          -- Zod / JSON‑Schema definition
  is_published boolean default false,
  created_at timestamptz default now()
);

create table public.content_entries (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  content_type_id uuid references public.content_types(id) on delete cascade,
  slug text not null,
  title text,
  content jsonb default '{}',
  is_published boolean default false,
  created_at timestamptz default now()
);

-- editor logic: functions (inline code snippets) and hooks (execution order)
create table public.editor_functions (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  name text not null,
  code text,                          -- raw JavaScript / TypeScript snippet
  entry_point text default 'handler',
  is_active boolean default true,
  created_at timestamptz default now()
);

create table public.editor_hooks (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  name text not null,
  trigger text not null,              -- e.g. 'order.created', 'page.published'
  code text,                          -- JavaScript snippet executed in sandbox
  order_num integer default 0,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- workflow / flow definitions (state‑machine style)
create table public.flows (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  name text not null,
  definition jsonb default '{}',      -- JSON state‑machine description
  is_active boolean default true,
  created_at timestamptz default now()
);

-- snapshots for editor undo/rollback
create table public.snapshots (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  version integer not null,
  draft_version integer,
  data jsonb default '{}',            -- full store state at that snapshot
  created_at timestamptz default now()
);

-- webhook event log (for external services)
create table public.webhook_events (
  id uuid primary key default uuid_generate_v4(),
  event text not null,                -- e.g. 'payment.captured','shipment.update'
  payload jsonb default '{}',
  status text default 'received',
  received_at timestamptz default now(),
  processed_at timestamptz
);

-- =========================================================
-- indexes for common query patterns
-- =========================================================
create index idx_stores_slug on public.stores(slug);
create index idx_stores_owner on public.stores(owner_email);
create index idx_buyer_accounts_email on public.buyer_accounts(email);
create index idx_store_members_store on public.store_members(store_id);
create index idx_orders_store on public.orders(store_id);
create index idx_orders_status on public.orders(status);
create index idx_transactions_order on public.transactions(order_id);
create index idx_coupons_store on public.coupons(store_id);
create index idx_pages_store_path on public.pages(store_id, path);
create index idx_routes_store_path on public.routes(store_id, path);
create index idx_navigations_store on public.navigations(store_id);
create index idx_content_type_store on public.content_types(store_id);
create index idx_content_entries_type on public.content_entries(content_type_id);
create index idx_editor_functions_store on public.editor_functions(store_id);
create index idx_editor_hooks_store on public.editor_hooks(store_id);
create index idx_flows_store on public.flows(store_id);
create index idx_snapshots_store on public.snapshots(store_id);
create index idx_webhook_events_received on public.webhook_events(received_at);

-- =========================================================
-- row-level security policies
-- =========================================================
alter table public.stores enable row level security;
alter table public.buyer_accounts enable row level security;
alter table public.store_members enable row level security;
alter table public.orders enable row level security;
alter table public.order_timeline enable row level security;
alter table public.shipments enable row level security;
alter table public.transactions enable row level security;
alter table public.coupons enable row level security;
alter table public.pages enable row level security;
alter table public.routes enable row level security;
alter table public.navigations enable row level security;
alter table public.content_types enable row level security;
alter table public.content_entries enable row level security;
alter table public.editor_functions enable row level security;
alter table public.editor_hooks enable row level security;
alter table public.flows enable row level security;
alter table public.snapshots enable row level security;
alter table public.webhook_events enable row level security;

create policy "owners manage own stores" on public.stores
  for all using (auth.uid() = owner_id);

create policy "members read stores they belong to" on public.stores
  for select using (
    exists (
      select 1 from public.store_members sm
      where sm.store_id = stores.id and sm.user_id = auth.uid() and sm.is_active
    )
  );

create policy "owners manage buyer accounts" on public.buyer_accounts
  for all using (
    store_id in (select id from public.stores where owner_id = auth.uid())
  );

create policy "orders scoped to store owner/member" on public.orders
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "shipments scoped to store owner/member" on public.shipments
  for all using (
    order_id in (select id from public.orders where store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    ))
  );

create policy "transactions scoped to store owner/member" on public.transactions
  for all using (
    order_id in (select id from public.orders where store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    ))
  );

create policy "products scoped to store owner/member" on public.products
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "collections scoped to store owner/member" on public.collections
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "public pages/routes readable" on public.pages
  for select using (is_published);

create policy "public routes readable" on public.routes
  for select using (is_published);

create policy "authenticated manage editor content" on public.pages
  for all using (auth.uid() is not null);

create policy "authenticated manage routes" on public.routes
  for all using (auth.uid() is not null);

-- verify helper function
create or replace function public.verify_rls_hardening()
returns jsonb language plpgsql as $$
declare
  result jsonb := '{}'::jsonb;
  tbl text;
  cnt int;
begin
  for tbl in select tablename from pg_tables where schemaname = 'public' loop
    execute format('select count(*) from pg_policies where tablename = %L and schemaname = ''public''', tbl) into cnt;
    result := jsonb_set(result, array[tbl], to_jsonb(cnt > 0));
  end loop;
  return result;
end;
$$;
