-- 013_create_missing_supabase_tables.sql
-- Creates all Supabase tables referenced by application code but missing from migrations.
-- Tables: store_settings, store_themes, store_blueprints, store_assets, store_media_assets,
--         collection_products, sync_* (prisma mirror tables)
-- Idempotent: uses CREATE TABLE IF NOT EXISTS and ALTER TABLE ADD COLUMN IF NOT EXISTS.

-- =========================================================
-- store_settings
-- =========================================================
create table if not exists public.store_settings (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid not null references public.stores(id) on delete cascade,
  store_name text not null,
  logo_url text,
  favicon_url text,
  currency text default 'INR',
  locale text default 'en-IN',
  email text,
  phone text,
  address text,
  city text,
  state text,
  pincode text,
  country text default 'India',
  latitude double precision,
  longitude double precision,
  social_links jsonb default '{}'::jsonb,
  payment_methods jsonb default '[]'::jsonb,
  policies jsonb default '{}'::jsonb,
  version integer default 1,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create index if not exists idx_store_settings_store_id on public.store_settings(store_id);
alter table public.store_settings enable row level security;
drop policy if exists "store_settings scoped to store" on public.store_settings;
create policy "store_settings scoped to store" on public.store_settings
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );
drop policy if exists "store_settings public read" on public.store_settings;
create policy "store_settings public read" on public.store_settings
  for select using (true);

-- =========================================================
-- store_themes
-- =========================================================
create table if not exists public.store_themes (
  id text primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  active_theme_id text not null,
  name text,
  primary_color text default '#10B981',
  secondary_color text default '#F59E0B',
  background_color text default '#FAF7F2',
  text_color text default '#0F172A',
  font_family text default '"Cinzel", serif',
  font_size text default '16px',
  mode text default 'light',
  surface_color text,
  muted_color text,
  border_color text,
  accent_color text,
  heading_color text,
  font_heading text,
  font_body text,
  heading_colors jsonb default '{}'::jsonb,
  typography jsonb default '{}'::jsonb,
  effects jsonb default '{}'::jsonb,
  footer_styles jsonb default '{}'::jsonb,
  logo_url text,
  favicon_url text,
  is_published boolean default false,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create index if not exists idx_store_themes_store_id on public.store_themes(store_id);
create index if not exists idx_store_themes_active on public.store_themes(active_theme_id);
alter table public.store_themes enable row level security;
drop policy if exists "store_themes scoped to store" on public.store_themes;
create policy "store_themes scoped to store" on public.store_themes
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );
drop policy if exists "store_themes public read" on public.store_themes;
create policy "store_themes public read" on public.store_themes
  for select using (true);

-- =========================================================
-- store_blueprints
-- =========================================================
create table if not exists public.store_blueprints (
  store_id uuid not null references public.stores(id) on delete cascade,
  store_name text not null,
  version integer default 1,
  data_source_mode text default 'sample',
  selected_page_id text default 'page_home',
  blueprint_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  primary key (store_id, version)
);

create index if not exists idx_store_blueprints_store_id on public.store_blueprints(store_id);
create index if not exists idx_store_blueprints_updated_at on public.store_blueprints(updated_at);
alter table public.store_blueprints enable row level security;
drop policy if exists "store_blueprints scoped to store" on public.store_blueprints;
create policy "store_blueprints scoped to store" on public.store_blueprints
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- store_assets
-- =========================================================
create table if not exists public.store_assets (
  id text primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  asset_type text not null default 'media',
  file_name text not null,
  file_path text not null,
  public_url text,
  mime_type text default 'image/png',
  size_bytes integer default 0,
  metadata jsonb default '{}'::jsonb,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create index if not exists idx_store_assets_store_id on public.store_assets(store_id);
create index if not exists idx_store_assets_asset_type on public.store_assets(asset_type);
alter table public.store_assets enable row level security;
drop policy if exists "store_assets scoped to store" on public.store_assets;
create policy "store_assets scoped to store" on public.store_assets
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- store_media_assets
-- =========================================================
create table if not exists public.store_media_assets (
  id text primary key default uuid_generate_v4(),
  store_id text not null,
  file_name text not null,
  url text not null,
  relative_path text default '',
  asset_type text default 'media',
  mime_type text default 'image/png',
  size integer default 0,
  is_video boolean default false,
  storage_type text default 'local_disk',
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

create index if not exists idx_store_media_assets_store_id on public.store_media_assets(store_id);
create index if not exists idx_store_media_assets_asset_type on public.store_media_assets(asset_type);
alter table public.store_media_assets enable row level security;
drop policy if exists "store_media_assets scoped to store" on public.store_media_assets;
create policy "store_media_assets scoped to store" on public.store_media_assets
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- collection_products (junction table for collections <-> products)
-- =========================================================
create table if not exists public.collection_products (
  id uuid primary key default uuid_generate_v4(),
  collection_id uuid not null references public.collections(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  position integer default 0,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  unique (collection_id, product_id)
);

create index if not exists idx_collection_products_collection on public.collection_products(collection_id);
create index if not exists idx_collection_products_product on public.collection_products(product_id);
alter table public.collection_products enable row level security;
drop policy if exists "collection_products scoped to store" on public.collection_products;
create policy "collection_products scoped to store" on public.collection_products
  for all using (
    collection_id in (
      select id from public.collections where store_id in (
        select id from public.stores where owner_id = auth.uid()
        union
        select store_id from public.store_members where user_id = auth.uid() and is_active
      )
    )
  );

-- =========================================================
-- sync_* tables (Prisma mirror tables for Supabase sync)
-- =========================================================
create table if not exists public.sync_store (
  id text primary key,
  name text not null,
  slug text not null unique,
  owner_id text,
  owner_email text,
  description text,
  category text,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_store enable row level security;
drop policy if exists "sync_store_service_role_all" on public.sync_store;
create policy "sync_store_service_role_all" on public.sync_store for all to service_role using (true) with check (true);

create table if not exists public.sync_product (
  id text primary key,
  store_id text not null default 'artisancrafts',
  name text not null,
  slug text not null unique,
  description text not null default '',
  price integer not null default 0,
  compare_price integer,
  currency text not null default 'INR',
  images text not null default '[]',
  category text not null default 'General',
  tags text not null default '[]',
  featured boolean not null default false,
  active boolean not null default true,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_product enable row level security;
drop policy if exists "sync_product_service_role_all" on public.sync_product;
create policy "sync_product_service_role_all" on public.sync_product for all to service_role using (true) with check (true);

create table if not exists public.sync_inventory_item (
  id text primary key,
  product_id text not null unique,
  sku text not null unique,
  stock_quantity integer not null default 0,
  stock_status text not null default 'in_stock',
  low_stock_threshold integer not null default 5,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_inventory_item enable row level security;
drop policy if exists "sync_inventory_item_service_role_all" on public.sync_inventory_item;
create policy "sync_inventory_item_service_role_all" on public.sync_inventory_item for all to service_role using (true) with check (true);

create table if not exists public.sync_order (
  id text primary key,
  store_id text not null default 'artisancrafts',
  order_number text,
  awb text,
  customer_name text not null,
  email text not null,
  phone text,
  status text not null default 'pending',
  payment_status text not null default 'pending',
  fulfillment_status text not null default 'unfulfilled',
  total integer not null default 0,
  currency text not null default 'INR',
  shipping_address text,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_order enable row level security;
drop policy if exists "sync_order_service_role_all" on public.sync_order;
create policy "sync_order_service_role_all" on public.sync_order for all to service_role using (true) with check (true);

create table if not exists public.sync_buyer_address (
  id text primary key,
  customer_email text not null,
  store_id text not null default 'artisancrafts',
  label text not null default 'Home',
  recipient_name text not null,
  phone text not null,
  address_line1 text not null,
  address_line2 text default '',
  landmark text default '',
  city text not null,
  state text not null,
  postal_code text not null,
  country text not null default 'India',
  latitude double precision,
  longitude double precision,
  is_default boolean not null default false,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_buyer_address enable row level security;
drop policy if exists "sync_buyer_address_service_role_all" on public.sync_buyer_address;
create policy "sync_buyer_address_service_role_all" on public.sync_buyer_address for all to service_role using (true) with check (true);

create table if not exists public.sync_order_item (
  id text primary key,
  order_id text not null,
  product_id text not null,
  quantity integer not null default 1,
  price integer not null default 0
);
alter table public.sync_order_item enable row level security;
drop policy if exists "sync_order_item_service_role_all" on public.sync_order_item;
create policy "sync_order_item_service_role_all" on public.sync_order_item for all to service_role using (true) with check (true);

create table if not exists public.sync_logistics_method (
  id text primary key,
  store_id text not null default 'artisancrafts',
  name text not null,
  cost integer not null default 0,
  estimated_days text not null default '2-4 business days',
  free_above integer,
  zones text not null default '[]',
  cod_available boolean not null default true,
  pickup_available boolean not null default false,
  active boolean not null default true,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_logistics_method enable row level security;
drop policy if exists "sync_logistics_method_service_role_all" on public.sync_logistics_method;
create policy "sync_logistics_method_service_role_all" on public.sync_logistics_method for all to service_role using (true) with check (true);

create table if not exists public.sync_store_settings (
  id text primary key,
  store_id text not null default 'artisancrafts',
  store_name text not null,
  logo_url text,
  favicon_url text,
  currency text not null default 'INR',
  locale text not null default 'en-IN',
  email text not null,
  phone text not null,
  address text not null,
  social_links text not null default '{}',
  payment_methods text not null default '[]',
  policies text not null default '{}',
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_store_settings enable row level security;
drop policy if exists "sync_store_settings_service_role_all" on public.sync_store_settings;
create policy "sync_store_settings_service_role_all" on public.sync_store_settings for all to service_role using (true) with check (true);

create table if not exists public.sync_blueprint_record (
  id text primary key,
  store_id text not null,
  blueprint_json text not null,
  version integer not null default 1,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_blueprint_record enable row level security;
drop policy if exists "sync_blueprint_record_service_role_all" on public.sync_blueprint_record;
create policy "sync_blueprint_record_service_role_all" on public.sync_blueprint_record for all to service_role using (true) with check (true);

create table if not exists public.sync_published_deployment (
  id text primary key,
  store_id text not null,
  output_dir text not null,
  url text not null,
  port integer not null default 4100,
  status text not null default 'active',
  created_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_published_deployment enable row level security;
drop policy if exists "sync_published_deployment_service_role_all" on public.sync_published_deployment;
create policy "sync_published_deployment_service_role_all" on public.sync_published_deployment for all to service_role using (true) with check (true);

create table if not exists public.sync_buyer_account (
  id text primary key,
  email text not null unique,
  name text not null,
  phone text,
  avatar text,
  store_id text not null default 'dtech-cart',
  password_hash text not null,
  salt text not null,
  is_verified boolean not null default true,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_buyer_account enable row level security;
drop policy if exists "sync_buyer_account_service_role_all" on public.sync_buyer_account;
create policy "sync_buyer_account_service_role_all" on public.sync_buyer_account for all to service_role using (true) with check (true);

create table if not exists public.sync_custom_html_component (
  id text primary key,
  store_id text not null default 'default',
  name text not null,
  category text not null default 'custom',
  description text,
  icon text default 'code_blocks',
  html_markup text not null,
  bootstrap_classes text default '',
  custom_css text default '',
  custom_js text default '',
  custom_attributes text default '{}',
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_custom_html_component enable row level security;
drop policy if exists "sync_custom_html_component_service_role_all" on public.sync_custom_html_component;
create policy "sync_custom_html_component_service_role_all" on public.sync_custom_html_component for all to service_role using (true) with check (true);

create table if not exists public.sync_pincode_directory (
  pincode text primary key,
  city text not null,
  district text default '',
  state text not null,
  country text not null default 'India',
  latitude double precision,
  longitude double precision,
  serviceable boolean not null default true,
  cod_available boolean not null default true,
  eta_days text default '2 - 4 Business Days',
  post_offices text default '[]',
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_pincode_directory enable row level security;
drop policy if exists "sync_pincode_directory_service_role_all" on public.sync_pincode_directory;
create policy "sync_pincode_directory_service_role_all" on public.sync_pincode_directory for all to service_role using (true) with check (true);

create table if not exists public.sync_store_media_asset (
  id text primary key,
  store_id text not null default 'default',
  file_name text not null,
  url text not null,
  relative_path text default '',
  asset_type text not null default 'media',
  mime_type text not null default 'image/png',
  size integer not null default 0,
  is_video boolean not null default false,
  storage_type text not null default 'local_disk',
  created_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_store_media_asset enable row level security;
drop policy if exists "sync_store_media_asset_service_role_all" on public.sync_store_media_asset;
create policy "sync_store_media_asset_service_role_all" on public.sync_store_media_asset for all to service_role using (true) with check (true);

create table if not exists public.sync_wishlist_item (
  id text primary key,
  store_id text not null default 'artisancrafts',
  user_email text not null,
  product_id text not null,
  title text not null,
  price integer not null default 0,
  base_price integer not null default 0,
  image text default '',
  category text default 'Masterpiece',
  created_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_wishlist_item enable row level security;
drop policy if exists "sync_wishlist_item_service_role_all" on public.sync_wishlist_item;
create policy "sync_wishlist_item_service_role_all" on public.sync_wishlist_item for all to service_role using (true) with check (true);

create table if not exists public.sync_app_state (
  key text primary key,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.sync_app_state enable row level security;
drop policy if exists "sync_app_state_service_role_all" on public.sync_app_state;
create policy "sync_app_state_service_role_all" on public.sync_app_state for all to service_role using (true) with check (true);
