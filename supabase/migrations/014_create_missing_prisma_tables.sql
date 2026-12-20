-- 014_create_missing_prisma_tables.sql
-- Creates remaining Prisma models missing from Supabase:
-- seller_domain_configs, seller_kyc_profiles, buyer_wallets,
-- buyer_wallet_transactions, app_state_records, published_artifacts
-- Idempotent: uses CREATE TABLE IF NOT EXISTS.

-- =========================================================
-- seller_domain_configs
-- =========================================================
create table if not exists public.seller_domain_configs (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid not null references public.stores(id) on delete cascade,
  domain text not null,
  payload_json jsonb default '{}'::jsonb,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create index if not exists idx_seller_domain_configs_store_id on public.seller_domain_configs(store_id);
create unique index if not exists idx_seller_domain_configs_store_domain on public.seller_domain_configs(store_id, domain);

alter table public.seller_domain_configs enable row level security;
drop policy if exists "seller_domain_configs scoped to store" on public.seller_domain_configs;
create policy "seller_domain_configs scoped to store" on public.seller_domain_configs
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- seller_kyc_profiles
-- =========================================================
create table if not exists public.seller_kyc_profiles (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid not null unique references public.stores(id) on delete cascade,
  owner_name text not null default '',
  pan text not null default '',
  gstin text not null default '',
  verification_status text not null default 'PENDING',
  bank_json jsonb default '{}'::jsonb,
  documents_json jsonb default '{}'::jsonb,
  locations_json jsonb default '[]'::jsonb,
  membership_json jsonb default '{}'::jsonb,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create index if not exists idx_seller_kyc_profiles_store_id on public.seller_kyc_profiles(store_id);

alter table public.seller_kyc_profiles enable row level security;
drop policy if exists "seller_kyc_profiles scoped to store" on public.seller_kyc_profiles;
create policy "seller_kyc_profiles scoped to store" on public.seller_kyc_profiles
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- buyer_wallets
-- =========================================================
create table if not exists public.buyer_wallets (
  id uuid primary key default uuid_generate_v4(),
  customer_email text not null,
  store_id uuid not null references public.stores(id) on delete cascade,
  balance numeric(12,2) default 0,
  cashback_earned numeric(12,2) default 0,
  loyalty_tier text not null default 'Bronze',
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create unique index if not exists idx_buyer_wallets_email_store on public.buyer_wallets(customer_email, store_id);
create index if not exists idx_buyer_wallets_store_id on public.buyer_wallets(store_id);

alter table public.buyer_wallets enable row level security;
drop policy if exists "buyer_wallets scoped to store" on public.buyer_wallets;
create policy "buyer_wallets scoped to store" on public.buyer_wallets
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- buyer_wallet_transactions
-- =========================================================
create table if not exists public.buyer_wallet_transactions (
  id uuid primary key default uuid_generate_v4(),
  wallet_id uuid not null references public.buyer_wallets(id) on delete cascade,
  customer_email text not null,
  store_id uuid not null references public.stores(id) on delete cascade,
  type text not null,
  amount numeric(12,2) default 0,
  description text not null default '',
  order_id uuid,
  utr_ref text,
  status text not null default 'completed',
  created_at timestamptz default timezone('utc'::text, now()) not null
);

create index if not exists idx_buyer_wallet_transactions_wallet_id on public.buyer_wallet_transactions(wallet_id);
create index if not exists idx_buyer_wallet_transactions_customer_email on public.buyer_wallet_transactions(customer_email);
create index if not exists idx_buyer_wallet_transactions_store_id on public.buyer_wallet_transactions(store_id);

alter table public.buyer_wallet_transactions enable row level security;
drop policy if exists "buyer_wallet_transactions scoped to store" on public.buyer_wallet_transactions;
create policy "buyer_wallet_transactions scoped to store" on public.buyer_wallet_transactions
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- app_state_records
-- =========================================================
create table if not exists public.app_state_records (
  id uuid primary key default uuid_generate_v4(),
  namespace text not null,
  scope_key text not null,
  payload_json jsonb default '{}'::jsonb,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create unique index if not exists idx_app_state_records_namespace_scope on public.app_state_records(namespace, scope_key);
create index if not exists idx_app_state_records_namespace on public.app_state_records(namespace);

alter table public.app_state_records enable row level security;
drop policy if exists "app_state_records all" on public.app_state_records;
create policy "app_state_records all" on public.app_state_records
  for all using (true) with check (true);

-- =========================================================
-- published_artifacts
-- =========================================================
create table if not exists public.published_artifacts (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid not null references public.stores(id) on delete cascade,
  relative_path text not null,
  content_type text not null default 'text/html',
  storage_url text not null default '',
  size_bytes integer default 0,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create unique index if not exists idx_published_artifacts_store_path on public.published_artifacts(store_id, relative_path);
create index if not exists idx_published_artifacts_store_id on public.published_artifacts(store_id);

alter table public.published_artifacts enable row level security;
drop policy if exists "published_artifacts scoped to store" on public.published_artifacts;
create policy "published_artifacts scoped to store" on public.published_artifacts
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- Published artifacts public read (for storefront artifact delivery)
-- =========================================================
drop policy if exists "published_artifacts public read" on public.published_artifacts;
create policy "published_artifacts public read" on public.published_artifacts
  for select using (true);
