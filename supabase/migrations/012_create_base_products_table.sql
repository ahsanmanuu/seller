-- 012_create_base_products_table.sql
-- Creates the base public.products table referenced by all other migrations.
-- This table was missing from the schema, causing Supabase product sync to fail.
-- Idempotent: uses CREATE TABLE IF NOT EXISTS and ALTER TABLE ADD COLUMN IF NOT EXISTS.

-- =========================================================
-- Base products table (multi-tenant, store-scoped)
-- =========================================================
create table if not exists public.products (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid not null references public.stores(id) on delete cascade,
  title text not null,
  slug text,
  sku text unique,
  description text,
  base_price numeric(12,2) default 0,
  base_mrp numeric(12,2),
  stock_quantity integer default 0,
  low_stock_threshold integer default 5,
  category text default 'General',
  tags jsonb default '[]'::jsonb,
  images jsonb default '[]'::jsonb,
  cover_image_url text,
  video_url text,
  video_aspect_ratio text default '16:9',
  status text default 'ACTIVE', -- ACTIVE | BLOCKED | DRAFT | OUT_OF_STOCK
  rto_count integer default 0,
  units_sold integer default 0,
  specifications jsonb default '{}'::jsonb,
  is_cod_available boolean default true,
  warranty text default '1-Year Artisan Craftsmanship Warranty',
  return_policy text default '7-Day Hassle-Free Returns & Replacements',
  dispatch_time text default 'Dispatches within 24–48 hrs',
  delivery_time text default 'Free Express Delivery in 3–5 Business Days',
  store_assured_tag text default 'Artisan Assured • 100% Authentic Handcrafted',
  material text,
  craft_technique text,
  origin text,
  gi_tag_status text,
  artisan_guild text,
  care_instructions text,
  material_icon text,
  certified_purity text,
  cost_price numeric(12,2),
  margin_percent numeric(5,2),
  hsn_code text,
  gst_rate numeric(5,2),
  source_url text,
  source_domain text,
  imported_from text,
  variants jsonb default '[]'::jsonb,
  image_details jsonb default '[]'::jsonb,
  weight_grams numeric(10,2),
  dimensions_cm jsonb default '{}'::jsonb,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

-- =========================================================
-- Indexes for common query patterns
-- =========================================================
create index if not exists idx_products_store_id on public.products(store_id);
create index if not exists idx_products_slug on public.products(slug);
create index if not exists idx_products_sku on public.products(sku);
create index if not exists idx_products_status on public.products(status);
create index if not exists idx_products_category on public.products(category);
create index if not exists idx_products_source_domain on public.products(source_domain);
create index if not exists idx_products_hsn on public.products(hsn_code);
create index if not exists idx_products_specifications on public.products using gin(specifications);
create index if not exists idx_products_cod on public.products(is_cod_available);
create index if not exists idx_products_material on public.products(material);
create index if not exists idx_products_cover_image on public.products(cover_image_url);
create index if not exists idx_products_updated_at on public.products(updated_at);

-- =========================================================
-- Row-level security
-- =========================================================
alter table public.products enable row level security;

drop policy if exists "products scoped to store owner/member" on public.products;
create policy "products scoped to store owner/member" on public.products
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- Allow public read for published storefronts
drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products
  for select using (true);
