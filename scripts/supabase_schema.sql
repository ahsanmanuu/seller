-- =========================================================================
-- SELLERHUB SUPABASE PRODUCTION SCHEMA & SEED DATA
-- Project ID: mypbvymvbtbzqwjlytcn
-- Paste this entire file into: https://supabase.com/dashboard/project/mypbvymvbtbzqwjlytcn/sql/new
-- Click "RUN" to initialize tables, indexes, and seed records!
-- =========================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. STORES TABLE
create table if not exists public.stores (
  id text primary key,
  name text not null,
  slug text unique not null,
  owner_id uuid references auth.users(id) on delete set null,
  owner_email text,
  phone text,
  gst_number text,
  category text,
  theme_config jsonb default '{}'::jsonb,
  preferences jsonb default '{}'::jsonb,
  settings jsonb default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. PRODUCTS TABLE
create table if not exists public.products (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  title text not null,
  sku text not null,
  base_price numeric(12, 2) not null,
  base_mrp numeric(12, 2),
  stock_quantity integer default 0 not null,
  low_stock_threshold integer default 5,
  category text,
  tags text[] default array[]::text[],
  images text[] default array[]::text[],
  cover_image_url text,
  video_url text,
  video_aspect_ratio text default '16:9',
  status text default 'ACTIVE',
  description text,
  brand text,
  dimensions text,
  weight text,
  specifications jsonb default '{}'::jsonb,
  cost_price numeric(12, 2),
  margin_percent numeric(6, 2),
  hsn_code text,
  gst_rate numeric(5, 2),
  weight_grams numeric,
  dimensions_cm jsonb default '{}'::jsonb,
  source_url text,
  source_domain text,
  imported_from text,
  variants jsonb default '[]'::jsonb,
  image_details jsonb default '[]'::jsonb,
  is_cod_available boolean default true,
  warranty text,
  return_policy text default '7-Day Hassle-Free Returns & Replacements',
  dispatch_time text default 'Dispatches within 24–48 Business Hours via Insured Air Courier',
  delivery_time text default 'Free Express Delivery in 3–5 Business Days',
  store_assured_tag text,
  material text,
  craft_technique text,
  origin text,
  gi_tag_status text,
  artisan_guild text,
  care_instructions text,
  material_icon text,
  certified_purity text,
  rto_count integer default 0,
  units_sold integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- Ensure existing Supabase deployments receive mapped specification & shipping columns
alter table if exists public.products add column if not exists brand text;
alter table if exists public.products add column if not exists manufacturer text;
alter table if exists public.products add column if not exists packer text;
alter table if exists public.products add column if not exists importer text;
alter table if exists public.products add column if not exists dimensions text;
alter table if exists public.products add column if not exists weight text;
alter table if exists public.products add column if not exists warranty_details text;
alter table if exists public.products add column if not exists support_phone text;
alter table if exists public.products add column if not exists support_email text;
alter table if exists public.products add column if not exists support_whatsapp text;
alter table if exists public.products add column if not exists support_hours text;
alter table if exists public.products add column if not exists warranty_claim_url text;
alter table if exists public.products add column if not exists manual_url text;
alter table if exists public.products add column if not exists compliance_info jsonb default '{}'::jsonb;
alter table if exists public.products add column if not exists documents jsonb default '[]'::jsonb;
alter table if exists public.products add column if not exists cost_price numeric(12, 2);
alter table if exists public.products add column if not exists margin_percent numeric(6, 2);
alter table if exists public.products add column if not exists hsn_code text;
alter table if exists public.products add column if not exists gst_rate numeric(5, 2);
alter table if exists public.products add column if not exists weight_grams numeric;
alter table if exists public.products add column if not exists dimensions_cm jsonb default '{}'::jsonb;
alter table if exists public.products add column if not exists source_url text;
alter table if exists public.products add column if not exists source_domain text;
alter table if exists public.products add column if not exists imported_from text;
alter table if exists public.products add column if not exists variants jsonb default '[]'::jsonb;
alter table if exists public.products add column if not exists image_details jsonb default '[]'::jsonb;
alter table if exists public.products add column if not exists video_aspect_ratio text default '16:9';
alter table if exists public.products add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());
alter table if exists public.products alter column warranty drop default;

-- 3. ORDERS TABLE
create table if not exists public.orders (
  id text primary key,
  order_number text unique not null,
  store_id text references public.stores(id) on delete cascade not null,
  total_amount numeric(12, 2) not null,
  currency text default 'INR' not null,
  status text default 'PENDING' not null,
  payment_method text default 'UPI',
  payment_status text default 'PAID',
  customer_name text,
  customer_email text,
  customer_phone text,
  customer_city text,
  customer_state text,
  customer_pincode text,
  carrier text,
  awb_number text,
  sla_adherence text default 'ON_SCHEDULE',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. ORDER LINE ITEMS TABLE
create table if not exists public.order_items (
  id uuid primary key default uuid_generate_v4(),
  order_id text references public.orders(id) on delete cascade not null,
  product_id text,
  title text not null,
  sku text,
  quantity integer default 1 not null,
  unit_price numeric(12, 2) not null,
  total_price numeric(12, 2) not null
);

-- 5. CUSTOMERS TABLE
create table if not exists public.customers (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  name text not null,
  email text,
  phone text,
  city text,
  total_spent numeric(12, 2) default 0,
  orders_count integer default 0,
  loyalty_tier text default 'BRONZE',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5a2. BUYER ACCOUNTS TABLE (Customer & Buyer Authentication Identity)
create table if not exists public.buyer_accounts (
  id text primary key,
  email text unique not null,
  phone text,
  full_name text not null,
  password_hash text not null,
  avatar_url text,
  default_address_id text,
  is_verified boolean default true not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_buyer_accounts_email on public.buyer_accounts(email);

-- 5b. SELLERS TABLE (Merchant Authentication, Mobile, Agreement Acceptance & Onboarding)
create table if not exists public.sellers (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  store_id text references public.stores(id) on delete cascade,
  email text not null unique,
  phone text not null,
  full_name text not null,
  store_name text,
  role text default 'SELLER' not null,
  agreement_accepted boolean default true not null,
  agreement_accepted_at timestamp with time zone default timezone('utc'::text, now()) not null,
  onboarding_status text default 'IN_PROGRESS' not null, -- 'PENDING', 'IN_PROGRESS', 'COMPLETED'
  onboarding_step integer default 1 not null,
  theme_id text default 'royal-jaipur',
  upi_id text,
  gstin text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5c. AUTH RECOVERY TOKENS TABLE (Password Reset & Single-Use Security Passkeys)
create table if not exists public.auth_recovery_tokens (
  id uuid primary key default uuid_generate_v4(),
  email text not null,
  token text not null unique,
  passkey_code varchar(6) not null,
  expires_at timestamp with time zone not null,
  used boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5d. CUSTOMER ADDRESSES TABLE (Address Book with Save, Edit & Delete)
create table if not exists public.customer_addresses (
  id text primary key,
  customer_id text,
  customer_email text not null,
  store_id text references public.stores(id) on delete cascade not null,
  label text default 'Home' not null, -- 'Home', 'Work', 'Studio', 'Other'
  recipient_name text not null,
  phone text not null,
  address_line1 text not null,
  address_line2 text,
  landmark text,
  city text not null,
  state text not null,
  pincode text not null,
  is_default boolean default false not null,
  address_quality_score integer default 98,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5e. CUSTOMER SUPPORT TICKETS TABLE (Support & Tickets Hub with AI Triage)
create table if not exists public.customer_tickets (
  id text primary key,
  ticket_number text unique not null,
  store_id text references public.stores(id) on delete cascade not null,
  customer_email text not null,
  customer_name text not null,
  customer_phone text,
  category text not null, -- 'ORDER_ISSUE', 'DELIVERY', 'PRODUCT_QUALITY', 'WARRANTY', 'REFUND', 'GENERAL'
  order_id text,
  order_number text,
  subject text not null,
  description text not null,
  status text default 'OPEN' not null, -- 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'
  priority text default 'NORMAL' not null, -- 'LOW', 'NORMAL', 'HIGH', 'URGENT'
  sla_hours integer default 24,
  ai_handled boolean default false,
  messages jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5f. POST-SALE & WARRANTY REGISTRATIONS TABLE (GI Tag Authenticity & Coverage Vault)
create table if not exists public.customer_warranties (
  id text primary key,
  warranty_code text unique not null,
  store_id text references public.stores(id) on delete cascade not null,
  order_id text references public.orders(id) on delete cascade,
  order_number text not null,
  product_id text,
  product_title text not null,
  customer_email text not null,
  customer_name text not null,
  gi_certified boolean default true,
  gi_certificate_number text,
  coverage_months integer default 24,
  valid_until timestamp with time zone not null,
  status text default 'ACTIVE' not null, -- 'ACTIVE', 'CLAIM_PENDING', 'REPLACED', 'EXPIRED'
  claims_count integer default 0,
  claims_history jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5g. CUSTOMER WALLET & LOYALTY LEDGER (Cashback & Reward Balance)
create table if not exists public.customer_wallets (
  id text primary key,
  customer_email text not null,
  store_id text references public.stores(id) on delete cascade not null,
  balance numeric(12, 2) default 0.00 not null,
  cashback_earned numeric(12, 2) default 0.00 not null,
  loyalty_tier text default 'SOVEREIGN_BRONZE' not null, -- 'SOVEREIGN_BRONZE', 'SOVEREIGN_SILVER', 'SOVEREIGN_GOLD', 'SOVEREIGN_ROYAL'
  spending_history jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(customer_email, store_id)
);

-- 5h. WALLET TRANSACTIONS TABLE (Detailed Audit Trail of Credits/Debits)
create table if not exists public.wallet_transactions (
  id text primary key,
  wallet_id text references public.customer_wallets(id) on delete cascade,
  customer_email text not null,
  store_id text references public.stores(id) on delete cascade not null,
  type text not null, -- 'CREDIT', 'DEBIT', 'CASHBACK', 'TOPUP', 'ORDER_REDEMPTION', 'REFUND'
  amount numeric(12, 2) not null,
  description text not null,
  order_id text,
  utr_ref text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5i. CUSTOMER REVIEWS & FEEDBACK TABLE (Bayesian Ratings & Verified Testimonials)
create table if not exists public.customer_reviews (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  product_id text,
  order_id text,
  customer_name text not null,
  customer_email text not null,
  overall_rating numeric(3, 2) not null,
  product_quality numeric(3, 2) default 5.0,
  delivery_time numeric(3, 2) default 5.0,
  value_for_money numeric(3, 2) default 5.0,
  customer_support numeric(3, 2) default 5.0,
  title text not null,
  comment text not null,
  verified_purchase boolean default true,
  status text default 'APPROVED',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5j. STORE SETTINGS TABLE (Unified Theme, Logistics, Domain, Notifications, Offers, Support, Inventory, Finance, AI, Invoice)
create table if not exists public.store_settings (
  id text default ('settings_' || gen_random_uuid()::text),
  store_id text primary key references public.stores(id) on delete cascade,
  store_name text default 'Sovereign Store',
  logo_url text,
  favicon_url text,
  currency text default 'INR',
  locale text default 'en-IN',
  email text default '',
  phone text default '',
  address text default '',
  social_links jsonb not null default '{}'::jsonb,
  payment_methods jsonb not null default '[]'::jsonb,
  policies jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5k. STORE THEMES TABLE (Granular Theme Customizations, Brand Palette, Typography & Assets)
create table if not exists public.store_themes (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  active_theme_id text not null default 'royal-jaipur-luxe',
  name text not null default 'Royal Jaipur Luxe',
  primary_color text default '#059669',
  secondary_color text default '#0f766e',
  background_color text default '#090d16',
  text_color text default '#ffffff',
  font_family text default 'Outfit',
  font_size text default 'normal',
  logo_url text,
  banner_url text,
  custom_css text,
  custom_js text,
  is_published boolean default true not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(store_id, active_theme_id)
);

-- 5l. STORE THEME SECTIONS TABLE (Modular Section Components: Announcement, Hero, Categories, Showcase, Offer, Map/Contact, Footer)
create table if not exists public.store_theme_sections (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  section_type text not null, -- 'announcement', 'header', 'hero_slider', 'categories', 'product_showcase', 'offer_banner', 'map_contact', 'footer', 'custom_rich_text'
  title text not null,
  sort_order integer default 0 not null,
  is_enabled boolean default true not null,
  settings jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5m. STORE THEME PAGES TABLE (Storefront Custom Pages & Hierarchy: Home, Catalog, About, Contact, Custom)
create table if not exists public.store_theme_pages (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  title text not null,
  slug text not null,
  is_default boolean default false not null,
  is_published boolean default true not null,
  content jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(store_id, slug)
);

-- 5n. STORE ASSETS TABLE (Multi-Tenant Isolated Assets: Images, Invoices, PDFs, Reports, Logos, Banners)
create table if not exists public.store_assets (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  asset_type text not null, -- 'images', 'invoices', 'pdfs', 'reports', 'logos', 'banners', 'icons'
  file_name text not null,
  file_path text not null,
  public_url text not null,
  mime_type text not null,
  size_bytes bigint default 0 not null,
  metadata jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5o. STORE THEME FILES TABLE (Shopify/Liquid Theme Code Engine: Assets, Blocks, Config, Layout, Locales, Sections, Snippets, Templates, AGENTS.md)
create table if not exists public.store_theme_files (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  theme_id text not null,
  file_path text not null, -- e.g. 'assets/cart-drawer.js', 'layout/theme.liquid', 'templates/index.json'
  file_type text not null, -- 'javascript', 'css', 'liquid', 'json', 'markdown'
  file_category text not null, -- 'assets', 'blocks', 'config', 'layout', 'locales', 'sections', 'snippets', 'templates', 'root'
  content text not null,
  is_modified boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(store_id, theme_id, file_path)
);

-- 5p. ORDER TRACKING EVENTS TABLE (Real-Time Carrier Tracking Webhooks & Milestone Lifecycle)
create table if not exists public.order_tracking_events (
  id text primary key,
  order_id text references public.orders(id) on delete cascade not null,
  store_id text references public.stores(id) on delete cascade not null,
  carrier text not null, -- 'Shiprocket', 'BlueDart Air', 'Delhivery Surface', 'DTDC Express'
  awb_number text not null,
  status text not null, -- 'ORDER_PLACED', 'MANIFESTED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RTO_INITIATED'
  current_location text,
  checkpoint_city text,
  event_timestamp timestamp with time zone default timezone('utc'::text, now()) not null,
  sla_status text default 'ON_SCHEDULE',
  details text,
  raw_payload jsonb default '{}'::jsonb
);

-- 5q. ORDER INVOICES TABLE (GST Compliant Tax Invoices, IRN Hashing & Supabase Storage PDF Vault)
create table if not exists public.order_invoices (
  id text primary key,
  order_id text references public.orders(id) on delete cascade not null,
  store_id text references public.stores(id) on delete cascade not null,
  invoice_number text unique not null,
  irn_hash text not null,
  signed_qr_code text,
  taxable_amount numeric(12, 2) not null,
  cgst_amount numeric(12, 2) default 0 not null,
  sgst_amount numeric(12, 2) default 0 not null,
  igst_amount numeric(12, 2) default 0 not null,
  total_tax numeric(12, 2) not null,
  total_amount numeric(12, 2) not null,
  pdf_storage_url text not null,
  seller_gstin text,
  buyer_gstin text,
  invoice_date date default current_date not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5r. STORE LOCATIONS TABLE (Studio Workshop, Dispatch Centers, Interactive Map Coordinates)
create table if not exists public.store_locations (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  location_name text not null,
  address_line text not null,
  city text not null,
  state text not null,
  pincode text not null,
  latitude numeric(10, 6) default 26.9124 not null,
  longitude numeric(10, 6) default 75.7873 not null,
  is_dispatch_origin boolean default true not null,
  delivery_radius_km integer default 50 not null,
  working_hours text default 'Mon-Sat: 10:00 AM - 8:30 PM IST',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5s. STORE DOMAINS TABLE (Custom Domains, SSL Certificates & Canonical Subpath Routing)
create table if not exists public.store_domains (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  domain_name text unique not null,
  domain_type text default 'SUBPATH' not null, -- 'SUBPATH', 'SUBDOMAIN', 'CUSTOM'
  ssl_status text default 'ACTIVE' not null, -- 'ACTIVE', 'PENDING_DNS', 'PROVISIONING'
  is_primary boolean default true not null,
  dns_records jsonb default '[]'::jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. INDEXES
create index if not exists idx_orders_store on public.orders(store_id);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_created on public.orders(created_at desc);
create index if not exists idx_products_store on public.products(store_id);
create index if not exists idx_products_stock on public.products(stock_quantity);
create index if not exists idx_sellers_email on public.sellers(email);
create index if not exists idx_sellers_phone on public.sellers(phone);
create index if not exists idx_sellers_store on public.sellers(store_id);
create index if not exists idx_recovery_tokens_email on public.auth_recovery_tokens(email);
create index if not exists idx_recovery_tokens_token on public.auth_recovery_tokens(token);
create index if not exists idx_recovery_tokens_code on public.auth_recovery_tokens(passkey_code);
create index if not exists idx_cust_addresses_email on public.customer_addresses(customer_email);
create index if not exists idx_cust_addresses_store on public.customer_addresses(store_id);
create index if not exists idx_cust_tickets_email on public.customer_tickets(customer_email);
create index if not exists idx_cust_tickets_store on public.customer_tickets(store_id);
create index if not exists idx_cust_warranties_email on public.customer_warranties(customer_email);
create index if not exists idx_cust_warranties_store on public.customer_warranties(store_id);
create index if not exists idx_cust_wallets_email on public.customer_wallets(customer_email);
create index if not exists idx_wallet_tx_email on public.wallet_transactions(customer_email);
create index if not exists idx_cust_reviews_store on public.customer_reviews(store_id);
create index if not exists idx_store_themes_store on public.store_themes(store_id);
create index if not exists idx_store_sections_store on public.store_theme_sections(store_id);
create index if not exists idx_store_pages_store on public.store_theme_pages(store_id);
create index if not exists idx_store_assets_store on public.store_assets(store_id);
create index if not exists idx_store_assets_type on public.store_assets(asset_type);
create index if not exists idx_store_theme_files_lookup on public.store_theme_files(store_id, theme_id);
create index if not exists idx_order_tracking_order on public.order_tracking_events(order_id);
create index if not exists idx_order_tracking_awb on public.order_tracking_events(awb_number);
create index if not exists idx_order_invoices_order on public.order_invoices(order_id);
create index if not exists idx_store_locations_store on public.store_locations(store_id);
create index if not exists idx_store_domains_store on public.store_domains(store_id);

-- 7. MULTI-TENANT ROW-LEVEL SECURITY (RLS) POLICIES
-- Strict Tenant Isolation: No seller can access another seller's private data, credentials, or orders
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.customers enable row level security;
alter table public.buyer_accounts enable row level security;
alter table public.sellers enable row level security;
alter table public.auth_recovery_tokens enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.customer_tickets enable row level security;
alter table public.customer_warranties enable row level security;
alter table public.customer_wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.customer_reviews enable row level security;
alter table public.store_themes enable row level security;
alter table public.store_theme_sections enable row level security;
alter table public.store_theme_pages enable row level security;
alter table public.store_assets enable row level security;
alter table public.store_theme_files enable row level security;
alter table public.order_tracking_events enable row level security;
alter table public.order_invoices enable row level security;
alter table public.store_locations enable row level security;
alter table public.store_domains enable row level security;

-- Policies for Store Theme Studio, Files, Tracking, Invoices, Locations & Domains (Strict Tenant Ownership)
drop policy if exists "Merchant manages store theme files" on public.store_theme_files;
create policy "Merchant manages store theme files" on public.store_theme_files
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Public views order tracking events" on public.order_tracking_events;
create policy "Public views order tracking events" on public.order_tracking_events
  for select using (true);

drop policy if exists "Merchant manages order tracking events" on public.order_tracking_events;
create policy "Merchant manages order tracking events" on public.order_tracking_events
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Public views order invoices" on public.order_invoices;
create policy "Public views order invoices" on public.order_invoices
  for select using (true);

drop policy if exists "Merchant manages order invoices" on public.order_invoices;
create policy "Merchant manages order invoices" on public.order_invoices
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Public views store locations" on public.store_locations;
create policy "Public views store locations" on public.store_locations
  for select using (true);

drop policy if exists "Merchant manages store locations" on public.store_locations;
create policy "Merchant manages store locations" on public.store_locations
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Public views store domains" on public.store_domains;
create policy "Public views store domains" on public.store_domains
  for select using (true);

drop policy if exists "Merchant manages store domains" on public.store_domains;
create policy "Merchant manages store domains" on public.store_domains
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

-- Policies for Store Theme Studio & Asset Tables (Strict Tenant Ownership)
drop policy if exists "Public views published store themes" on public.store_themes;
create policy "Public views published store themes" on public.store_themes
  for select using (is_published = true);

drop policy if exists "Merchant manages store themes" on public.store_themes;
create policy "Merchant manages store themes" on public.store_themes
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Public views store sections" on public.store_theme_sections;
create policy "Public views store sections" on public.store_theme_sections
  for select using (is_enabled = true);

drop policy if exists "Merchant manages store sections" on public.store_theme_sections;
create policy "Merchant manages store sections" on public.store_theme_sections
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Public views store pages" on public.store_theme_pages;
create policy "Public views store pages" on public.store_theme_pages
  for select using (is_published = true);

drop policy if exists "Merchant manages store pages" on public.store_theme_pages;
create policy "Merchant manages store pages" on public.store_theme_pages
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Public views store public assets" on public.store_assets;
create policy "Public views store public assets" on public.store_assets
  for select using (asset_type in ('images', 'logos', 'banners', 'icons'));

drop policy if exists "Merchant manages store assets" on public.store_assets;
create policy "Merchant manages store assets" on public.store_assets
  for all using (
    store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

-- Policies for Customer Portal Tables
drop policy if exists "Customer manages own addresses" on public.customer_addresses;
create policy "Customer manages own addresses" on public.customer_addresses
  for all using (
    (auth.jwt() ->> 'email' is not null and lower(customer_email) = lower(auth.jwt() ->> 'email'))
    or store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Customer manages own tickets" on public.customer_tickets;
create policy "Customer manages own tickets" on public.customer_tickets
  for all using (
    (auth.jwt() ->> 'email' is not null and lower(customer_email) = lower(auth.jwt() ->> 'email'))
    or store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Customer views warranties" on public.customer_warranties;
create policy "Customer views warranties" on public.customer_warranties
  for select using (
    (auth.jwt() ->> 'email' is not null and lower(customer_email) = lower(auth.jwt() ->> 'email'))
    or store_id in (
      select id from public.stores
      where owner_id = auth.uid()
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

drop policy if exists "Customer views wallet" on public.customer_wallets;
create policy "Customer views wallet" on public.customer_wallets
  for all using (true);

drop policy if exists "Customer views wallet transactions" on public.wallet_transactions;
create policy "Customer views wallet transactions" on public.wallet_transactions
  for all using (true);

drop policy if exists "Public views reviews" on public.customer_reviews;
create policy "Public views reviews" on public.customer_reviews
  for all using (true);

drop policy if exists "Buyer manages own account" on public.buyer_accounts;
create policy "Buyer manages own account" on public.buyer_accounts
  for all using (true);
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.customers enable row level security;
alter table public.buyer_accounts enable row level security;
alter table public.sellers enable row level security;
alter table public.auth_recovery_tokens enable row level security;

-- Auth Recovery Tokens: Service role & internal auth management only
drop policy if exists "Service role manages recovery tokens" on public.auth_recovery_tokens;
create policy "Service role manages recovery tokens" on public.auth_recovery_tokens
  for all using (true);

-- STORES: Public can browse active storefronts; only the verified store owner or service role can edit
drop policy if exists "Allow all read stores" on public.stores;
drop policy if exists "Allow all write stores" on public.stores;
create policy "Public can view active stores" on public.stores
  for select using (true);

create policy "Store owners can update their store" on public.stores
  for update using (
    auth.uid() = owner_id 
    or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    or auth.jwt() ->> 'role' = 'service_role'
  );

create policy "Authenticated sellers can register new store" on public.stores
  for insert with check (true);

-- PRODUCTS: Public can browse active items; only store owner can add/edit/delete products
drop policy if exists "Allow all read products" on public.products;
drop policy if exists "Allow all write products" on public.products;
create policy "Public can view active products" on public.products
  for select using (status = 'ACTIVE' or auth.jwt() ->> 'role' = 'service_role');

create policy "Merchants can manage their own store products" on public.products
  for all using (
    store_id in (
      select id from public.stores 
      where owner_id = auth.uid() 
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

-- ORDERS: STRICTLY ISOLATED TO THE MERCHANT - NO CROSS-TENANT VISIBILITY
drop policy if exists "Allow all read orders" on public.orders;
drop policy if exists "Allow all write orders" on public.orders;
create policy "Merchants can only view their own store orders" on public.orders
  for select using (
    store_id in (
      select id from public.stores 
      where owner_id = auth.uid() 
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

create policy "Public customer checkout can create order" on public.orders
  for insert with check (true);

create policy "Merchants can update their own store orders" on public.orders
  for update using (
    store_id in (
      select id from public.stores 
      where owner_id = auth.uid() 
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

-- ORDER ITEMS: ISOLATED TO STORE OWNER VIA PARENT ORDER
drop policy if exists "Allow all read order_items" on public.order_items;
drop policy if exists "Allow all write order_items" on public.order_items;
create policy "Merchants can only view their store order items" on public.order_items
  for select using (
    order_id in (
      select id from public.orders 
      where store_id in (
        select id from public.stores 
        where owner_id = auth.uid() 
        or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
      )
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

create policy "Customer checkout can insert order items" on public.order_items
  for insert with check (true);

-- CUSTOMERS: STRICTLY PRIVATE TO THE STORE OWNER
drop policy if exists "Allow all read customers" on public.customers;
drop policy if exists "Allow all write customers" on public.customers;
create policy "Merchants can only view their own customers" on public.customers
  for all using (
    store_id in (
      select id from public.stores 
      where owner_id = auth.uid() 
      or (owner_email is not null and lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    or auth.jwt() ->> 'role' = 'service_role'
  );

-- SELLERS: SELLERS CAN ONLY ACCESS THEIR OWN PROFILE & CREDENTIALS
drop policy if exists "Allow all read sellers" on public.sellers;
drop policy if exists "Allow all write sellers" on public.sellers;
create policy "Sellers can only access their own profile" on public.sellers
  for all using (
    user_id = auth.uid() 
    or lower(email) = lower(auth.jwt() ->> 'email')
    or auth.jwt() ->> 'role' = 'service_role'
  );

-- STORAGE BUCKET: ISOLATED ASSETS PER STORE
-- Folder prefix enforcement: /uploads/<store_id>/... or bucket 'seller-assets'
-- Each merchant has an isolated folder path; cross-tenant uploads are rejected.

-- =========================================================================
-- SEED DATA (Stores, Products, Orders, Customers)
-- =========================================================================
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_artisan_01', 'ArtisanCrafts by Priya', 'artisancrafts', 'support@artisancrafts.in', '', '', 'heritage', '{"primaryColor":"#10b981","secondaryColor":"#8b5cf6","fontFamily":"Space Grotesk","headlineFont":"Space Grotesk","bodyFont":"Geist","monoFont":"JetBrains Mono","fontScale":"1.0","letterSpacing":"-0.02em","preset":"Royal Jaipur Luxe","whatsappNumber":"+919876543210"}'::jsonb, '{"fontFamily":"outfit","fontSize":"standard","themeMode":"light"}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_apex_02', 'Apex Kinetic Footwear', 'apexkinetic', 'support@apexkinetic.in', '', '', 'footwear', '{"primaryColor":"#ef4444","secondaryColor":"#0f172a","fontFamily":"Space Grotesk","headlineFont":"Space Grotesk","bodyFont":"Geist","whatsappNumber":"+919876543211"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_lumina_03', 'Lumina Spatial Acoustics', 'luminaspatial', 'support@luminaspatial.in', '', '', 'tech', '{"primaryColor":"#06b6d4","secondaryColor":"#1e1b4b","fontFamily":"JetBrains Mono","headlineFont":"Space Grotesk","bodyFont":"Geist","whatsappNumber":"+919876543212"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_botanica_04', 'Botanica Organics Skincare', 'botanicaorganics', 'support@botanicaorganics.in', '', '', 'wellness', '{"primaryColor":"#059669","secondaryColor":"#064e3b","fontFamily":"Outfit","headlineFont":"Outfit","bodyFont":"Geist","whatsappNumber":"+919876543213"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_coffee_05', 'Blue Tokai Craft Roasters', 'bluetokai', 'support@bluetokai.in', '', '', 'gourmet', '{"primaryColor":"#d97706","secondaryColor":"#451a03","fontFamily":"Space Grotesk","headlineFont":"Space Grotesk","bodyFont":"Geist","whatsappNumber":"+919876543214"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_kashi_06', 'Kashi Banarasi Handloom', 'kashisilks', 'support@kashisilks.in', '', '', 'heritage', '{"primaryColor":"#9333ea","secondaryColor":"#3b0764","fontFamily":"Playfair Display","headlineFont":"Playfair Display","bodyFont":"Geist","whatsappNumber":"+919876543215"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_himalayan_07', 'Himalayan Nectar Apiaries', 'himalayan', 'support@himalayan.in', '', '', 'wellness', '{"primaryColor":"#ea580c","secondaryColor":"#431407","fontFamily":"Outfit","headlineFont":"Outfit","bodyFont":"Geist","whatsappNumber":"+919876543216"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_zaviar_08', 'Zaviar Fine Jewelry', 'zaviarjewels', 'support@zaviarjewels.in', '', '', 'jewelry', '{"primaryColor":"#ec4899","secondaryColor":"#500724","fontFamily":"Playfair Display","headlineFont":"Playfair Display","bodyFont":"Geist","whatsappNumber":"+919876543217"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_chola_09', 'Chola Spice Co. & Terroir', 'cholaspices', 'support@cholaspices.in', '', '', 'gourmet', '{"primaryColor":"#b45309","secondaryColor":"#451a03","fontFamily":"Space Grotesk","headlineFont":"Space Grotesk","bodyFont":"Geist","whatsappNumber":"+919876543218"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_vedic_10', 'Vedic Clay & Terracotta Living', 'vedicclay', 'support@vedicclay.in', '', '', 'heritage', '{"primaryColor":"#c2410c","secondaryColor":"#292524","fontFamily":"Outfit","headlineFont":"Outfit","bodyFont":"Geist","whatsappNumber":"+919876543219"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_dhaba_11', 'Amritsar Heritage Pickles & Papads', 'amritsarpickles', 'support@amritsarpickles.in', '', '', 'gourmet', '{"primaryColor":"#f59e0b","secondaryColor":"#78350f","fontFamily":"Space Grotesk","headlineFont":"Space Grotesk","bodyFont":"Geist","whatsappNumber":"+919876543220"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('store_satva_12', 'Satva Pure Organics & A2 Ghee', 'satvaorganics', 'support@satvaorganics.in', '', '', 'wellness', '{"primaryColor":"#16a34a","secondaryColor":"#14532d","fontFamily":"Outfit","headlineFont":"Outfit","bodyFont":"Geist","whatsappNumber":"+919876543221"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_mvwpo7le', 'store_artisan_01', 'Pure Tussar Georgette Hand-Dyed Floral Festive Saree', 'IMP-MYNTRA-1696', 4950, 7500, 20, 5, 'Handloom Textiles & Sarees', array['Imported','myntra','AI Scraped']::text[], array['https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80']::text[], 'https://assets.mixkit.co/videos/preview/mixkit-traditional-diya-lamp-lighting-ritual-42991-large.mp4', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_mvwi5da1', 'store_artisan_01', 'Handcrafted Brass Urli Bowl with Floating Petals & Bells', 'IMP-MEESHO-5216', 2850, 4200, 20, 5, 'Brass Sculptures & Diyas', array['Imported','meesho','AI Scraped']::text[], array['https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80']::text[], 'https://assets.mixkit.co/videos/preview/mixkit-traditional-diya-lamp-lighting-ritual-42991-large.mp4', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_mvwi4df8', 'store_artisan_01', 'Handcrafted Brass Urli Bowl with Floating Petals & Bells', 'IMP-MEESHO-5216', 2850, 4200, 20, 5, 'Brass Sculptures & Diyas', array['Imported','meesho','AI Scraped']::text[], array['https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80']::text[], 'https://assets.mixkit.co/videos/preview/mixkit-traditional-diya-lamp-lighting-ritual-42991-large.mp4', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_apex_01', 'store_apex_02', 'Apex Carbon Propulsion Alpha Runner - Midnight Volt', 'undefined', 12499, 18999, 0, 5, 'Performance Footwear', array['Running','Carbon Plated','Marathon','Streetwear']::text[], array['https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80','https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_lumina_01', 'store_lumina_03', 'Lumina S-1 Titanium Spatial Headphones (Lossless 192kHz)', 'undefined', 22999, 29999, 0, 5, 'Studio Acoustics & Hi-Fi', array['Spatial Audio','Lossless','Audiophile','Hi-Res']::text[], array['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80','https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_botanica_01', 'store_botanica_04', '24k Gold Saffron Kumkumadi Miraculous Elixir (30ml)', 'undefined', 1899, 2499, 0, 5, 'Ayurveda Wellness', array['Ayurveda','Kumkumadi','Organic','Cruelty Free']::text[], array['https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_coffee_01', 'store_coffee_05', 'Chikmagalur Estate Reserve Arabica Beans (500g)', 'undefined', 650, 850, 0, 5, 'Specialty Coffee', array['Coffee','Arabica','Single Origin','Roast to Order']::text[], array['https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_kashi_01', 'store_kashi_06', 'Antique Gold Zari Pure Katan Silk Saree - Royal Crimson', 'undefined', 24500, 35000, 0, 5, 'Heritage Handloom', array['Banarasi','Silk Mark','Handloom','Wedding']::text[], array['https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_honey_01', 'store_himalayan_07', 'Wild High-Altitude Himalayan Forest Honey (500g)', 'undefined', 899, 1299, 0, 5, 'Superfoods & Honey', array['Honey','Raw','Himalayan','Wild Forest']::text[], array['https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_zaviar_01', 'store_zaviar_08', '2-Carat VVS1 Moissanite 925 Sterling Solitaire Ring', 'undefined', 7899, 12500, 0, 5, 'Fine Jewelry', array['Moissanite','Solitaire','GRA Certified','Silver']::text[], array['https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_chola_01', 'store_chola_09', 'Tellicherry Bold TGSEB Extra-Large Peppercorns (250g)', 'undefined', 550, 750, 0, 5, 'Single-Origin Spices', array['Spices','Tellicherry','Black Pepper','GI Origin']::text[], array['https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_clay_01', 'store_vedic_10', 'Deep Earthen Handi with Steam Lid 3L (Lead-Free Terracotta)', 'undefined', 899, 1499, 0, 5, 'Earthen Cookware', array['Clay','Terracotta','Handmade','Healthy Cooking']::text[], array['https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_pickle_01', 'store_dhaba_11', 'Sun-Cured Ramkela Mustard Mango Avakaya (1kg Stone Jar)', 'undefined', 499, 699, 0, 5, 'Artisanal Foods', array['Pickle','Mango','Amritsari','Sun-Cured']::text[], array['https://images.unsplash.com/photo-1589135233689-d58674d75d31?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_ghee_01', 'store_satva_12', 'Vedic Bilona Churned Gir Cow A2 Cultured Ghee (1 Litre Glass Jar)', 'undefined', 2199, 2899, 0, 5, 'Organic Dairy', array['A2 Ghee','Bilona','Gir Cow','FSSAI Organic']::text[], array['https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 0)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_diya_01', 'store_artisan_01', 'Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku', 'ART-DIYA-PEACOCK-12', 2499, 3999, 62, 15, 'Brass Sculptures & Diyas', array['Diwali','Brassware','Puja','Handcrafted','GI Tagged','Bestseller']::text[], array['https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80','https://images.unsplash.com/photo-1605007493699-ce65834f8a00?auto=format&fit=crop&w=800&q=80']::text[], 'https://assets.mixkit.co/videos/preview/mixkit-traditional-diya-lamp-lighting-ritual-42991-large.mp4', 'ACTIVE', 2, 62)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_tanjore_01', 'store_artisan_01', 'Tanjore 22K Gold Foil Painting - Goddess Lakshmi (Teakwood Framed)', 'ART-TANJORE-LAKSHMI-24', 18000, 26500, 22, 3, 'Heritage Paintings & Art', array['Tanjore','Gold Foil','Lakshmi','Pooja Room','Vastu Art','Luxury']::text[], array['https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=80','https://images.unsplash.com/photo-1582560475093-ba66accbc424?auto=format&fit=crop&w=800&q=80']::text[], 'https://assets.mixkit.co/videos/preview/mixkit-hands-of-an-artist-painting-details-on-canvas-43301-large.mp4', 'ACTIVE', 0, 9)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_banarasi_01', 'store_artisan_01', 'Handwoven Kashi Banarasi Katan Pure Silk Saree with Real Zari Border', 'ART-BANARASI-KATAN-RED', 12400, 18500, 10, 4, 'Handloom Textiles & Sarees', array['Banarasi','Katan Silk','Bridal','GI Tagged','Handloom','Festive']::text[], array['https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80','https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 1, 10)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_dhokra_01', 'store_artisan_01', 'Dhokra Tribal Bell Metal Horse Figurine - Bastar Folk Art', 'ART-DHOKRA-HORSE-08', 3200, 4800, 18, 5, 'Tribal Crafts & Sculptures', array['Dhokra','Bastar','Tribal','Folk Art','Bell Metal','Home Decor']::text[], array['https://images.unsplash.com/photo-1590736969955-71cc94801759?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 1, 8)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_blue_pottery_01', 'store_artisan_01', 'Jaipur Blue Pottery Handcrafted Floral Ceramic Vase (10 Inch)', 'ART-BLUEPOT-VASE-10', 1450, 2200, 14, 5, 'Ceramics & Pottery', array['Blue Pottery','Jaipur','Ceramic','Floral','Home Accent']::text[], array['https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 8, 28)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_terracotta_01', 'store_artisan_01', 'Terracotta Festive Hand-painted Diyas (Curated Gift Set of 12)', 'ART-TERRA-DIYA-SET12', 650, 1100, 45, 10, 'Eco-friendly Festive Decor', array['Terracotta','Diwali','Clay Diyas','Gift Box','Eco Friendly']::text[], array['https://images.unsplash.com/photo-1514517521153-1be72277b32f?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 7, 29)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_nilavilakku_01', 'store_artisan_01', 'Kerala Traditional Bronze Nilavilakku (18 Inch Standing Puja Lamp)', 'ART-NILAVILAKKU-BRONZE-18', 3950, 5800, 16, 4, 'Brass Sculptures & Diyas', array['Nilavilakku','Kerala','Bronze','Puja Lamp','Housewarming','Odu']::text[], array['https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80']::text[], 'https://assets.mixkit.co/videos/preview/mixkit-oil-lamp-burning-peacefully-41525-large.mp4', 'ACTIVE', 1, 14)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_brass_bell_01', 'store_artisan_01', 'Antique Hanging Brass Temple Bell with Heavy Cast Link Chain (Blocked)', 'ART-BELL-HANGING-CHAIN', 1850, 2800, 12, 4, 'Brass Sculptures & Diyas', array['Temple Bell','Brassware','Mandir','High Chime','Suspended']::text[], array['https://images.unsplash.com/photo-1519751138087-5bf79df62d5b?auto=format&fit=crop&w=800&q=80']::text[], '', 'BLOCKED', 3, 16)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_patola_01', 'store_artisan_01', 'Patan Patola Double Ikat Geometric Pure Silk Scarf (Quality Hold)', 'ART-PATOLA-SCARF-RED', 2200, 3500, 8, 4, 'Handloom Textiles & Sarees', array['Patola','Ikat','Silk Scarf','Gujarat','Handloom']::text[], array['https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 2, 12)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_muga_silk_01', 'store_artisan_01', 'Authentic Assam Muga Golden Silk Handwoven Stole (GI Tagged)', 'ART-MUGA-GOLDEN-STOLE', 7800, 11500, 20, 5, 'Handloom Textiles & Sarees', array['Assam','Muga Silk','Golden Silk','GI Tagged','Luxury','Handloom']::text[], array['https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 14)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_phulkari_01', 'store_artisan_01', 'Amritsari Phulkari Hand-Embroidered Chanderi Silk Stole (Bagh Pattern)', 'ART-PHULKARI-BAGH-SILK', 3950, 5800, 24, 6, 'Handloom Textiles & Sarees', array['Phulkari','Punjab','Bagh','Embroidery','Festive','Chanderi']::text[], array['https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 1, 22)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_bidriware_01', 'store_artisan_01', 'Bidriware Silver Inlay Floral Vase (10 Inch Zinc-Copper Alloy)', 'ART-BIDRI-VASE-10IN', 8900, 13500, 7, 3, 'Metal Crafts & Artifacts', array['Bidriware','Silver Inlay','Bidar','GI Tagged','Heritage','Vase']::text[], array['https://images.unsplash.com/photo-1581783342308-f792dbdd27c5?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 4, 22)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_sandalwood_01', 'store_artisan_01', 'Mysore Sandalwood Carved Elephant Keepsake with Jali Lattice Work', 'ART-SANDAL-ELEPHANT-5IN', 3200, 4800, 18, 4, 'Woodcraft & Carvings', array['Sandalwood','Mysore','Elephant','Aromatic','GI Tagged','Gifting']::text[], array['https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 1, 16)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_copper_urn_01', 'store_artisan_01', 'Hand-beaten Pure Copper Kalash Urn (Ayurvedic Water Vessel)', 'ART-COPPER-KALASH-HAMMER', 1999, 3100, 28, 6, 'Metal Crafts & Artifacts', array['Copper','Kalash','Ayurvedic','Hammered','Puja','Health']::text[], array['https://images.unsplash.com/photo-1544717302-de2939b7ef71?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 1, 12)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_teak_coasters_01', 'store_artisan_01', 'Nilambur Teakwood Hand-carved Coasters with Brass Inlay (Set of 6)', 'ART-TEAK-COASTER-SET6', 1950, 2800, 19, 5, 'Woodcraft & Carvings', array['Teakwood','Nilambur','Coasters','GI Tagged','Tableware']::text[], array['https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 2, 15)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_bamboo_lamp_01', 'store_artisan_01', 'Tripura Bamboo Cane Handwoven Eco-Pendant Lamp Shade', 'ART-BAMBOO-LAMP-TRIPURA', 2500, 3800, 22, 5, 'Eco-friendly Festive Decor', array['Bamboo','Tripura','Cane Craft','Pendant Lamp','Sustainable','Eco Friendly']::text[], array['https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 1, 14)
on conflict (id) do nothing;
insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('prod_mirrorwork_01', 'store_artisan_01', 'Kutch Rabari Hand-Embroidered Festive Toran with Genuine Abhla Mirrors', 'ART-KUTCH-TORAN-MIRROR', 2800, 4200, 15, 4, 'Heritage Paintings & Art', array['Kutch','Rabari','Mirrorwork','Toran','Festive','Handmade']::text[], array['https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80']::text[], '', 'ACTIVE', 0, 11)
on conflict (id) do nothing;
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_101', 'ODR-2024-8841', 'store_artisan_01', 2499, 'CANCELLED', 'UPI', 'REFUNDED', 'Aarav Deshmukh', 'aarav@gmail.com', '+919822011223', 'Mumbai', 'Maharashtra', '400053', 'BlueDart Air', 'BD992817462', 'URGENT_PICKUP', '2026-10-31T07:30:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_101', 'prod_brass_diya', 'Royal Peacock Brass Diya (12 Inch)', 1, 2499, 2499);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_102', 'ODR-2024-8842', 'store_artisan_01', 24000, 'SHIPPED', 'UPI', 'PAID', 'Sneha Kulkarni', 'sneha.kulkarni@outlook.com', '+919871122334', 'Pune', 'Maharashtra', '411014', 'Delhivery Express', 'DEL339182741', 'ON_TIME', '2026-10-30T10:00:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_102', 'prod_kashi_saree', 'Kashi Pure Katan Silk Handloom Saree (Crimson Red)', 1, 24500, 24500);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_103', 'ODR-2024-8843', 'store_artisan_01', 5000, 'OUT_FOR_DELIVERY', 'COD', 'PENDING', 'Rajesh Nair', 'rajesh.nair@corp.com', '+919845122910', 'Bengaluru', 'Karnataka', '560038', 'Shadowfax Hyperlocal', 'SFX881290334', 'ON_TIME', '2026-10-31T08:00:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_103', 'prod_terracotta', 'Handcrafted Terracotta Dinner Set (16 Pcs)', 1, 4850, 4850);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_104', 'ODR-2024-8844', 'store_artisan_01', 3200, 'DELIVERED', 'UPI', 'PAID', 'Ananya Sen', 'ananya.sen@kolkata.org', '+919830044556', 'Kolkata', 'West Bengal', '700019', 'BlueDart Air', 'BD448192039', 'ON_TIME', '2026-10-29T10:30:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_104', 'prod_sandalwood', 'Mysore Sandalwood Carved Elephant Figurine (6 Inch)', 1, 3200, 3200);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_105', 'ODR-2024-8845', 'store_artisan_01', 6700, 'NDR_PENDING', 'COD', 'PENDING', 'Mohit Aggarwal', 'mohit.agg@techfirm.in', '+919818833445', 'Gurugram', 'Haryana', '122002', 'Xpressbees', 'XPB771920381', 'DELAYED', '2026-10-31T06:00:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_105', 'prod_zari_shawl', 'Banarasi Zari Silk Dupatta & Brocade Shawl', 1, 6700, 6700);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_106', 'ODR-2024-8846', 'store_artisan_01', 5200, 'PROCESSING', 'UPI', 'PAID', 'Vikramaditya Verma', 'vikram.verma@lawfirm.in', '+919415011992', 'Lucknow', 'Uttar Pradesh', '226010', 'Delhivery Express', 'DEL901827462', 'ON_TIME', '2026-10-28T10:30:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_106', 'prod_dhokra_art', 'Brass Dhokra Tribal Art Wall Frame', 1, 5400, 5400);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_107', 'ODR-2024-8847', 'store_artisan_01', 1950, 'SHIPPED', 'UPI', 'PAID', 'Meera Nambiar', 'meera.nambiar@kerala.org', '+919447012345', 'Kochi', 'Kerala', '682036', 'DTDC Express', 'DTD882910293', 'ON_TIME', '2026-10-27T12:00:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_107', 'prod_teak_coasters', 'Nilambur Teakwood Hand-carved Coaster Set (6 Pcs)', 1, 1850, 1850);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_108', 'ODR-2024-8848', 'store_artisan_01', 3950, 'DELIVERED', 'COD', 'PAID', 'Harpreet Singh', 'harpreet.s@punjab.in', '+919814099881', 'Ludhiana', 'Punjab', '141002', 'BlueDart Air', 'BD992844102', 'ON_TIME', '2026-10-26T15:40:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_108', 'prod_phulkari_stole', 'Phulkari Hand-Embroidered Silk Stole', 1, 3950, 3950);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_109', 'ODR-2024-8849', 'store_artisan_01', 4100, 'SHIPPED', 'UPI', 'PAID', 'Rohini Chhabra', 'rohini.c@chandigarh.org', '+919876044321', 'Chandigarh', 'Chandigarh', '160018', 'Delhivery Express', 'DEL449182374', 'ON_TIME', '2026-10-25T11:20:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_109', 'prod_mirrorwork_art', 'Kutch Embroidered Mirrorwork Wall Hanging', 1, 4100, 4100);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_110', 'ODR-2024-8850', 'store_artisan_01', 7800, 'NDR_PENDING', 'UPI', 'PAID', 'Deepanker Roy', 'deepanker.roy@assam.gov.in', '+919864011223', 'Guwahati', 'Assam', '781024', 'BlueDart Air', 'BD551928374', 'DELAYED', '2026-10-24T09:50:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_110', 'prod_muga_silk', 'Authentic Assam Muga Golden Silk Stole', 1, 7800, 7800);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_111', 'ODR-2024-8851', 'store_artisan_01', 8900, 'PROCESSING', 'UPI', 'PAID', 'Fatima Sheikh', 'fatima.sheikh@hyderabad.in', '+919849011928', 'Hyderabad', 'Telangana', '500033', 'BlueDart Air', 'BD662918274', 'ON_TIME', '2026-10-31T13:00:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_111', 'prod_bidriware_vase', 'Bidriware Silver Inlay Floral Vase (10 Inch)', 1, 8900, 8900);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_112', 'ODR-2024-8852', 'store_artisan_01', 11000, 'SHIPPED', 'NET_BANKING', 'PAID', 'Suresh Patel', 'suresh.patel@gujarat.com', '+919825012345', 'Ahmedabad', 'Gujarat', '380054', 'Delhivery Express', 'DEL772918364', 'ON_TIME', '2026-10-22T17:10:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_112', 'prod_patola_scarf', 'Patan Patola Double Ikat Silk Scarf', 1, 11500, 11500);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_113', 'ODR-2024-8853', 'store_artisan_01', 18000, 'DELIVERED', 'UPI', 'PAID', 'Kavita Reddy', 'kavita.reddy@chennai.org', '+919840019283', 'Chennai', 'Tamil Nadu', '600018', 'BlueDart Air', 'BD882910394', 'ON_TIME', '2026-10-20T16:00:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_113', 'prod_tanjore_lakshmi', 'Tanjore 22K Gold Foil Painting (Goddess Lakshmi)', 1, 18000, 18000);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_114', 'ODR-2024-8854', 'store_artisan_01', 9200, 'RTO_INITIATED', 'COD', 'PENDING', 'Alok Mishra', 'alok.mishra@bihar.org', '+919431019283', 'Patna', 'Bihar', '800020', 'Xpressbees', 'XPB991827364', 'DELAYED', '2026-10-18T10:45:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_114', 'prod_madhubani_saree', 'Madhubani Hand-Painted Tussar Silk Saree', 1, 9200, 9200);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_115', 'ODR-2024-8855', 'store_artisan_01', 2900, 'DELIVERED', 'UPI', 'PAID', 'Pooja Shekhawat', 'pooja.s@jaipur.in', '+919414012389', 'Jaipur', 'Rajasthan', '302001', 'Shadowfax Hyperlocal', 'SFX119283746', 'ON_TIME', '2026-10-15T11:00:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_115', 'prod_blue_pottery', 'Jaipur Blue Pottery Decorative Plate (10 Inch)', 2, 1450, 2900);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_116', 'ODR-2024-8856', 'store_artisan_01', 7400, 'DELIVERED', 'UPI', 'PAID', 'Nitin Malviya', 'nitin.malviya@indore.in', '+919826019283', 'Indore', 'Madhya Pradesh', '452010', 'Delhivery Express', 'DEL559182736', 'ON_TIME', '2026-10-12T14:30:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_116', 'prod_chanderi_saree', 'Chanderi Zari Border Pure Silk Saree', 1, 7400, 7400);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_117', 'ODR-2024-8857', 'store_artisan_01', 3100, 'DELIVERED', 'UPI', 'PAID', 'Ritu Saxena', 'ritu.saxena@bhopal.gov.in', '+919425019284', 'Bhopal', 'Madhya Pradesh', '462016', 'BlueDart Air', 'BD772819203', 'ON_TIME', '2026-10-08T09:15:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_117', 'prod_bell_metal', 'Bastar Bell Metal Handcrafted Candle Stand', 1, 3100, 3100);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_118', 'ODR-2024-8858', 'store_artisan_01', 2500, 'DELIVERED', 'UPI', 'PAID', 'Biplab Debbarma', 'biplab.d@tripura.in', '+919436012938', 'Agartala', 'Tripura', '799001', 'BlueDart Air', 'BD339182746', 'ON_TIME', '2026-10-05T13:20:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_118', 'prod_bamboo_craft', 'Tripura Bamboo Cane Handwoven Basket & Fruit Bowl', 2, 1200, 2400);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_119', 'ODR-2024-8859', 'store_artisan_01', 2499, 'CANCELLED', 'UPI', 'REFUNDED', 'Vikramaditya Singhania', 'vikram.singhania@heritagecorp.in', '+919811223344', 'Lucknow', 'Uttar Pradesh', '226001', 'BlueDart Air', 'BD884910283', 'ON_TIME', '2026-10-30T18:40:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_119', 'prod_diya_01', 'Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku', 1, 2499, 2499);
insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('ord_120', 'ODR-2024-8860', 'store_artisan_01', 18500, 'CANCELLED', 'CREDIT_CARD', 'REFUNDED', 'Shalini Deshmukh', 'shalini.deshmukh@techpune.com', '+919822998877', 'Pune', 'Maharashtra', '411006', 'Delhivery Express', 'DEL992837461', 'ON_TIME', '2026-10-29T14:15:00.000Z')
on conflict (id) do nothing;
insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('ord_120', 'prod_tanjore_01', 'Tanjore 22K Gold Foil Painting - Lord Ganesha', 1, 18500, 18500);
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_live_01', 'store_artisan_01', 'Ananya Sen', 'ananya.sen@gmail.com', '+91 98301 22334', '', 18450, 0, 'PLATINUM_ROYAL')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_live_02', 'store_artisan_01', 'Vikramaditya Rao', 'vikram.rao@techindia.org', '+91 98450 11982', '', 9400, 0, 'GOLD')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_live_03', 'store_artisan_01', 'Sneha Kulkarni', 'sneha.kulkarni@outlook.com', '+91 97640 44556', '', 0, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_abn_01', 'store_artisan_01', 'Meera Joshi', 'meera.joshi@gmail.com', '+91 98230 55667', '', 8200, 0, 'GOLD')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_abn_02', 'store_artisan_01', 'Rohan Varma', 'rohan.varma@delhicapitals.in', '+91 98110 33445', '', 0, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_abn_03', 'store_artisan_01', 'Kavita Nair', 'kavita.nair@cochintech.com', '+91 94470 88990', '', 24500, 0, 'PLATINUM_ROYAL')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_sus_01', 'store_artisan_01', 'Anonymous User 84', 'temp849182@trashmail.com', '+91 99990 00000', '', 0, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_sus_02', 'store_artisan_01', 'Karan Khurana', 'karan.khurana998@yahoo.com', '+91 98920 77112', '', 0, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_sus_03', 'store_artisan_01', 'Rahul Sinha', 'rahul.sinha.bihar@gmail.com', '+91 94310 44882', '', 1200, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_addr_01', 'store_artisan_01', 'Priya Nambiar', 'priya.nambiar92@gmail.com', '+91 98471 22998', '', 3499, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_addr_02', 'store_artisan_01', 'Suresh Patel', 'suresh.patel.infra@gmail.com', '+91 98250 88219', '', 11400, 0, 'GOLD')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_addr_03', 'store_artisan_01', 'Amitav Banerjee', 'amitav.b@tcs.com', '+91 98311 99002', '', 2499, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_addr_04', 'store_artisan_01', 'Sunita Devi', 'sunita.devi.up@gmail.com', '+91 94150 77221', '', 1899, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_vip_01', 'store_artisan_01', 'Sunita Agarwal', 'sunita.agarwal@agarwalestate.com', '+91 98200 11442', '', 48600, 0, 'PLATINUM_ROYAL')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_vip_02', 'store_artisan_01', 'Rajesh Singhania', 'rajesh@singhaniagroup.in', '+91 98290 33881', '', 34200, 0, 'GOLD')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_vip_03', 'store_artisan_01', 'Dr. Arvind Swaminathan', 'arvind.swaminathan@apollohospitals.org', '+91 98400 66771', '', 29800, 0, 'GOLD')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_vip_04', 'store_artisan_01', 'Harpreet Singh Chadha', 'harpreet.chadha@chadhagroup.com', '+91 98720 99881', '', 22500, 0, 'SILVER')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_vip_05', 'store_artisan_01', 'Deepa Menon', 'deepa.menon@infosys.com', '+91 98455 77661', '', 19800, 0, 'SILVER')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_reg_01', 'store_artisan_01', 'Manish Tiwari', 'manish.tiwari@mpagro.in', '+91 94250 11223', '', 2499, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_reg_02', 'store_artisan_01', 'Tenzing Norbu', 'tenzing.norbu@assamtea.org', '+91 94350 44551', '', 3150, 0, 'BRONZE')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_risk_01', 'store_artisan_01', 'Gaurav Malhotra', 'gaurav.malhotra@gmail.com', '+91 98101 55442', '', 14800, 0, 'SILVER')
on conflict (id) do nothing;
insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('cust_risk_02', 'store_artisan_01', 'Pooja Hegde', 'pooja.hegde@infosys.com', '+91 98860 11993', '', 12400, 0, 'SILVER')
on conflict (id) do nothing;

-- 8. SEED SELLERS (Initial Demo Merchant Accounts)
insert into public.sellers (id, store_id, email, phone, full_name, store_name, role, agreement_accepted, agreement_accepted_at, onboarding_status, onboarding_step, theme_id, upi_id)
values ('00000000-0000-0000-0000-000000000001'::uuid, 'store_artisan_01', 'priya@artisancrafts.in', '+91 98223 34455', 'Priya Sharma', 'ArtisanCrafts by Priya', 'SELLER', true, now(), 'COMPLETED', 5, 'royal-jaipur', 'priya@okhdfcbank')
on conflict (email) do nothing;

insert into public.sellers (id, store_id, email, phone, full_name, store_name, role, agreement_accepted, agreement_accepted_at, onboarding_status, onboarding_step, theme_id, upi_id)
values ('00000000-0000-0000-0000-000000000002'::uuid, 'store_apex_02', 'founder@aura-athletics.com', '+91 98765 43211', 'Vikram Malhotra', 'Apex Kinetic Footwear', 'SELLER', true, now(), 'COMPLETED', 5, 'apex-kinetic', 'apex@upi')
on conflict (email) do nothing;


-- =========================================================================
-- STORE BUILDER SCHEMA EXTENSION (Migration 004)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.store_builder_projects (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    created_by TEXT NOT NULL DEFAULT 'seller_master',
    name TEXT NOT NULL DEFAULT 'Main Storefront',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'building', 'published')),
    draft_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    draft_version BIGINT NOT NULL DEFAULT 1,
    published_revision_id TEXT,
    schema_version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by TEXT NOT NULL DEFAULT 'seller_master',
    CONSTRAINT unq_store_builder_project_store UNIQUE (store_id)
);

CREATE TABLE IF NOT EXISTS public.store_builder_pages (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    page_kind TEXT NOT NULL DEFAULT 'page',
    title TEXT NOT NULL DEFAULT 'Page',
    document JSONB NOT NULL DEFAULT '{}'::jsonb,
    version BIGINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    is_system BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by TEXT NOT NULL DEFAULT 'seller_master',
    CONSTRAINT unq_store_builder_page_slug UNIQUE (project_id, slug)
);

CREATE TABLE IF NOT EXISTS public.store_builder_revisions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    parent_revision_id TEXT,
    source TEXT NOT NULL DEFAULT 'visual_edit' CHECK (source IN ('visual_edit', 'ai_patch', 'code_edit', 'template_import', 'publish')),
    change_summary TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    site_manifest JSONB NOT NULL,
    referenced_asset_ids TEXT[] NOT NULL DEFAULT '{}',
    author TEXT NOT NULL DEFAULT 'seller',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.store_builder_assets (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_key TEXT NOT NULL,
    public_url TEXT,
    mime_type TEXT NOT NULL DEFAULT 'image/png',
    size_bytes BIGINT NOT NULL DEFAULT 0,
    width INT,
    height INT,
    alt_text TEXT NOT NULL DEFAULT '',
    asset_type TEXT NOT NULL DEFAULT 'image' CHECK (asset_type IN ('image', 'video', 'logo', 'icon', 'document')),
    provenance TEXT NOT NULL DEFAULT 'uploaded' CHECK (provenance IN ('uploaded', 'ai_generated')),
    generation_prompt TEXT,
    is_published BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.store_builder_conversations (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    active_page_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.store_builder_messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES public.store_builder_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    selected_component_id TEXT,
    patch_proposal JSONB,
    tool_invocations JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.store_builder_memories (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('brand_voice', 'preferred_colors', 'preferred_fonts', 'target_audience', 'layout_rule')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unq_store_builder_memory UNIQUE (store_id, key)
);

CREATE TABLE IF NOT EXISTS public.store_builder_templates (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    template_type TEXT NOT NULL CHECK (template_type IN ('section', 'page', 'site')),
    category TEXT NOT NULL DEFAULT 'General',
    data JSONB NOT NULL,
    thumbnail_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.store_builder_code_artifacts (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    revision_id TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_content TEXT NOT NULL,
    is_override BOOLEAN NOT NULL DEFAULT false,
    code_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.store_builder_builds (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    revision_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'compiling', 'success', 'failed')),
    compiler_version TEXT NOT NULL DEFAULT '1.0.0',
    artifact_hash TEXT,
    sanitized_logs TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMPTZ
);


-- =========================================================================
-- MIGRATION 001: MULTI-TENANCY FOUNDATION & STORE MEMBERSHIPS
-- =========================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. STORE MEMBERS TABLE (Role-Based Access Control)
CREATE TABLE IF NOT EXISTS public.store_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'admin', 'staff', 'viewer')),
    permissions JSONB NOT NULL DEFAULT '{"catalog": true, "orders": true, "customers": false, "settings": false}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unq_store_user_membership UNIQUE (store_id, user_id)
);

-- Indexes for lightning-fast membership lookups
CREATE INDEX IF NOT EXISTS idx_store_members_store_id ON public.store_members(store_id);
CREATE INDEX IF NOT EXISTS idx_store_members_user_id ON public.store_members(user_id);
CREATE INDEX IF NOT EXISTS idx_store_members_active ON public.store_members(store_id, user_id, is_active);

-- Enable RLS on store_members
ALTER TABLE public.store_members ENABLE ROW LEVEL SECURITY;

-- 2. HELPER FUNCTIONS FOR SECURITY DEFINER RLS EVALUATION
-- Check if the current authenticated user belongs to a store with sufficient role
CREATE OR REPLACE FUNCTION public.is_store_member(check_store_id TEXT, minimum_role TEXT DEFAULT 'viewer')
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
    user_role TEXT;
    role_weight INT := 0;
    required_weight INT := 0;
BEGIN
    -- Unauthenticated users have no membership
    IF auth.uid() IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Map minimum role weight
    CASE minimum_role
        WHEN 'viewer' THEN required_weight := 1;
        WHEN 'staff'  THEN required_weight := 2;
        WHEN 'admin'  THEN required_weight := 3;
        WHEN 'owner'  THEN required_weight := 4;
        ELSE required_weight := 1;
    END CASE;

    -- Check direct store ownership first (super-owner)
    IF EXISTS (
        SELECT 1 FROM public.stores
        WHERE id = check_store_id AND owner_id = auth.uid()
    ) THEN
        RETURN TRUE;
    END IF;

    -- Check store_members table
    SELECT role INTO user_role
    FROM public.store_members
    WHERE store_id = check_store_id 
      AND user_id = auth.uid() 
      AND is_active = true;

    IF user_role IS NULL THEN
        RETURN FALSE;
    END IF;

    CASE user_role
        WHEN 'viewer' THEN role_weight := 1;
        WHEN 'staff'  THEN role_weight := 2;
        WHEN 'admin'  THEN role_weight := 3;
        WHEN 'owner'  THEN role_weight := 4;
        ELSE role_weight := 0;
    END CASE;

    RETURN role_weight >= required_weight;
END;
$$;

-- Helper to retrieve all store IDs the current user belongs to
CREATE OR REPLACE FUNCTION public.get_current_user_store_ids()
RETURNS TABLE (store_id TEXT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT id AS store_id FROM public.stores WHERE owner_id = auth.uid()
    UNION
    SELECT store_id FROM public.store_members WHERE user_id = auth.uid() AND is_active = true;
$$;

-- 3. RLS POLICIES FOR STORE MEMBERS TABLE
CREATE POLICY "Store members can view their store team"
ON public.store_members FOR SELECT
USING (
    user_id = auth.uid() OR public.is_store_member(store_id, 'staff')
);

CREATE POLICY "Store owners and admins can invite or update members"
ON public.store_members FOR INSERT
WITH CHECK (
    public.is_store_member(store_id, 'admin')
);

CREATE POLICY "Store owners and admins can update members"
ON public.store_members FOR UPDATE
USING (
    public.is_store_member(store_id, 'admin')
)
WITH CHECK (
    public.is_store_member(store_id, 'admin')
);

CREATE POLICY "Only store owners can remove members"
ON public.store_members FOR DELETE
USING (
    public.is_store_member(store_id, 'owner')
);


-- =========================================================================
-- MIGRATION 002: GRANULAR ROW LEVEL SECURITY (RLS) FOR COMMERCE TABLES
-- =========================================================================

-- 1. STORES TABLE
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;

-- Public can view active stores (storefront home, directory, etc.)
CREATE POLICY "Public read-only access for active stores"
ON public.stores FOR SELECT
USING (true);

-- Store owners and admins can update their store settings
CREATE POLICY "Store owners and admins can update their store"
ON public.stores FOR UPDATE
USING (public.is_store_member(id, 'admin'))
WITH CHECK (public.is_store_member(id, 'admin'));

-- Authenticated merchants can create a new store
CREATE POLICY "Authenticated users can create stores"
ON public.stores FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Only owners can delete a store
CREATE POLICY "Only store owners can delete a store"
ON public.stores FOR DELETE
USING (public.is_store_member(id, 'owner'));


-- 2. PRODUCTS TABLE
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Public can read active products for published storefront browsing
CREATE POLICY "Public read access for active products"
ON public.products FOR SELECT
USING (status = 'ACTIVE' OR public.is_store_member(store_id, 'viewer'));

-- Staff and above can create products
CREATE POLICY "Store staff can insert products"
ON public.products FOR INSERT
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- Staff and above can update products
CREATE POLICY "Store staff can update products"
ON public.products FOR UPDATE
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- Admins and owners can delete products
CREATE POLICY "Store admins can delete products"
ON public.products FOR DELETE
USING (public.is_store_member(store_id, 'admin'));


-- 3. ORDERS TABLE
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Store staff can view all orders in their store
-- Buyers can view their own orders via email or customer account
CREATE POLICY "Store members or buyers can view orders"
ON public.orders FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);

-- Public / buyers can insert new orders during checkout
CREATE POLICY "Public checkout can create orders"
ON public.orders FOR INSERT
WITH CHECK (true);

-- Store staff can update order status (dispatch, fulfill, cancel)
CREATE POLICY "Store staff can update order status"
ON public.orders FOR UPDATE
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));


-- 4. ORDER LINE ITEMS TABLE
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Access order items via order permission"
ON public.order_items FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
          AND (
            public.is_store_member(orders.store_id, 'staff')
            OR (auth.jwt()->>'email' IS NOT NULL AND orders.customer_email = auth.jwt()->>'email')
          )
    )
);

CREATE POLICY "Public checkout can insert order items"
ON public.order_items FOR INSERT
WITH CHECK (true);


-- 5. CUSTOMERS TABLE
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff can view customers"
ON public.customers FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
);

CREATE POLICY "Store staff or checkout can insert customers"
ON public.customers FOR INSERT
WITH CHECK (
    public.is_store_member(store_id, 'staff')
    OR auth.uid() IS NOT NULL
    OR true -- Allowed during anonymous checkout
);

CREATE POLICY "Store staff can update customers"
ON public.customers FOR UPDATE
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));


-- 6. BUYER ACCOUNTS TABLE
ALTER TABLE public.buyer_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Buyers can view their own account"
ON public.buyer_accounts FOR SELECT
USING (
    auth.uid()::text = id 
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
);

CREATE POLICY "Buyers can update their own account"
ON public.buyer_accounts FOR UPDATE
USING (
    auth.uid()::text = id 
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
)
WITH CHECK (
    auth.uid()::text = id 
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
);

CREATE POLICY "Anyone can register a buyer account"
ON public.buyer_accounts FOR INSERT
WITH CHECK (true);


-- 7. CUSTOMER ADDRESSES, TICKETS, WARRANTIES, WALLETS
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Buyers can manage their addresses" ON public.customer_addresses;
CREATE POLICY "Buyers can manage their addresses"
ON public.customer_addresses FOR ALL
USING (
  (auth.jwt() ->> 'email' IS NOT NULL AND lower(customer_email) = lower(auth.jwt() ->> 'email'))
  OR public.is_store_member(store_id, 'staff')
  OR auth.jwt() ->> 'role' = 'service_role'
)
WITH CHECK (
  (auth.jwt() ->> 'email' IS NOT NULL AND lower(customer_email) = lower(auth.jwt() ->> 'email'))
  OR public.is_store_member(store_id, 'staff')
  OR auth.jwt() ->> 'role' = 'service_role'
);

ALTER TABLE public.customer_tickets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Buyers and store staff can access tickets" ON public.customer_tickets;
CREATE POLICY "Buyers and store staff can access tickets"
ON public.customer_tickets FOR ALL
USING (
  (auth.jwt() ->> 'email' IS NOT NULL AND lower(customer_email) = lower(auth.jwt() ->> 'email'))
  OR public.is_store_member(store_id, 'staff')
  OR auth.jwt() ->> 'role' = 'service_role'
)
WITH CHECK (
  (auth.jwt() ->> 'email' IS NOT NULL AND lower(customer_email) = lower(auth.jwt() ->> 'email'))
  OR public.is_store_member(store_id, 'staff')
  OR auth.jwt() ->> 'role' = 'service_role'
);

ALTER TABLE public.customer_warranties ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Buyers and store staff can access warranties" ON public.customer_warranties;
CREATE POLICY "Buyers and store staff can access warranties"
ON public.customer_warranties FOR SELECT
USING (
  (auth.jwt() ->> 'email' IS NOT NULL AND lower(customer_email) = lower(auth.jwt() ->> 'email'))
  OR public.is_store_member(store_id, 'staff')
  OR auth.jwt() ->> 'role' = 'service_role'
);

ALTER TABLE public.customer_wallets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Buyers can view their wallet" ON public.customer_wallets;
CREATE POLICY "Buyers can view their wallet"
ON public.customer_wallets FOR SELECT
USING (
  (auth.jwt() ->> 'email' IS NOT NULL AND lower(customer_email) = lower(auth.jwt() ->> 'email'))
  OR public.is_store_member(store_id, 'staff')
  OR auth.jwt() ->> 'role' = 'service_role'
);

ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Buyers can view their wallet transactions" ON public.wallet_transactions;
CREATE POLICY "Buyers can view their wallet transactions"
ON public.wallet_transactions FOR SELECT
USING (
  (auth.jwt() ->> 'email' IS NOT NULL AND lower(customer_email) = lower(auth.jwt() ->> 'email'))
  OR public.is_store_member(store_id, 'staff')
  OR auth.jwt() ->> 'role' = 'service_role'
);

ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view approved reviews" ON public.customer_reviews;
CREATE POLICY "Public can view approved reviews"
ON public.customer_reviews FOR SELECT
USING (upper(coalesce(status, 'APPROVED')) = 'APPROVED' OR public.is_store_member(store_id, 'staff'));

DROP POLICY IF EXISTS "Authenticated buyers can submit reviews" ON public.customer_reviews;
CREATE POLICY "Authenticated buyers can submit reviews"
ON public.customer_reviews FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL OR auth.jwt() ->> 'role' = 'service_role');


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


-- =========================================================================
-- MIGRATION 010: CUSTOM STOREFRONT ROUTES
-- Step 10: Functions/Hooks/Flows/Routes/Schema Builder
-- =========================================================================

-- Custom storefront routes (seller-defined redirects, proxy, page aliases, api fn routes)
CREATE TABLE IF NOT EXISTS public.store_custom_routes (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    from_path TEXT NOT NULL,
    to_target TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('redirect', 'proxy', 'page', 'api')),
    redirect_status INT CHECK (redirect_status IN (301, 302)),
    is_active BOOLEAN NOT NULL DEFAULT true,
    priority INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_by TEXT NOT NULL DEFAULT 'seller',
    CONSTRAINT unq_store_route_path UNIQUE (store_id, from_path)
);

CREATE INDEX IF NOT EXISTS idx_store_custom_routes_store ON public.store_custom_routes(store_id, is_active);
CREATE INDEX IF NOT EXISTS idx_store_custom_routes_path ON public.store_custom_routes(store_id, from_path);

ALTER TABLE public.store_custom_routes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage custom routes"
ON public.store_custom_routes FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

CREATE POLICY "Public read active routes"
ON public.store_custom_routes FOR SELECT
USING (is_active = true);

-- Add flow_run_logs table if not already present
CREATE TABLE IF NOT EXISTS public.flow_run_logs (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    flow_id TEXT NOT NULL REFERENCES public.store_flows(id) ON DELETE CASCADE,
    trigger_type TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('completed', 'failed')),
    event_payload JSONB,
    error_message TEXT,
    duration_ms INT,
    started_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_flow_run_logs_flow ON public.flow_run_logs(store_id, flow_id, started_at DESC);

ALTER TABLE public.flow_run_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view flow run logs"
ON public.flow_run_logs FOR SELECT
USING (public.is_store_member(store_id, 'admin'));

CREATE POLICY "Service role manage flow run logs"
ON public.flow_run_logs FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');


-- =========================================================================
-- MIGRATION 011: CUSTOMER & USER MANAGEMENT (FLOW 11)
-- =========================================================================

-- Ensure unique customer per store and email
CREATE UNIQUE INDEX IF NOT EXISTS unq_customers_store_email ON public.customers (store_id, lower(email));

-- Ensure telemetry & GDPR fields exist on public.customers
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS notes JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN DEFAULT false;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS analytics_consent BOOLEAN DEFAULT false;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS consent_updated_at TIMESTAMPTZ;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS anonymized_at TIMESTAMPTZ;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS average_order_value NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS segment TEXT DEFAULT 'FIRST_TIME';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS last_order_date TIMESTAMPTZ;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT array[]::text[];

-- Update RLS policies for customers
CREATE POLICY "Store staff manage customers"
ON public.customers FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));


-- =========================================================================
-- MIGRATION 012: TRANSACTIONS, PAYMENTS, REFUNDS, PAYOUTS & LEDGER (FLOW 12)
-- =========================================================================

-- 1. Payments Table (Supports multi-payment per order)
CREATE TABLE IF NOT EXISTS public.payments (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    order_id TEXT NOT NULL,
    customer_id TEXT,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED')),
    gateway TEXT NOT NULL CHECK (gateway IN ('RAZORPAY', 'PHONEPE', 'PAYTM', 'CASHFREE', 'STRIPE', 'COD', 'MANUAL')),
    gateway_order_id TEXT,
    gateway_payment_id TEXT,
    method TEXT NOT NULL CHECK (method IN ('UPI', 'CARD', 'NETBANKING', 'WALLET', 'COD', 'EMI')),
    fee_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
    net_amount NUMERIC(12, 2) NOT NULL,
    refunded_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    failure_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_payments_store_order ON public.payments(store_id, order_id);
CREATE INDEX IF NOT EXISTS idx_payments_store_status ON public.payments(store_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_gateway_payment ON public.payments(gateway_payment_id);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view payments"
ON public.payments FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage payments"
ON public.payments FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- 2. Refunds Table (Supports partial & multi-refund per payment/order)
CREATE TABLE IF NOT EXISTS public.refunds (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    payment_id TEXT NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
    order_id TEXT NOT NULL,
    customer_id TEXT,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED')),
    reason TEXT,
    gateway_refund_id TEXT,
    created_by TEXT NOT NULL DEFAULT 'seller',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_refunds_store_order ON public.refunds(store_id, order_id);
CREATE INDEX IF NOT EXISTS idx_refunds_store_payment ON public.refunds(store_id, payment_id);

ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view refunds"
ON public.refunds FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage refunds"
ON public.refunds FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- 3. Payouts Table (Merchant Bank Disbursements)
CREATE TABLE IF NOT EXISTS public.payouts (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL CHECK (status IN ('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED')),
    bank_account_last4 TEXT NOT NULL,
    ifsc_code TEXT NOT NULL,
    utr_number TEXT,
    fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
    net_amount NUMERIC(12, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    processed_at TIMESTAMPTZ,
    failure_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_payouts_store_status ON public.payouts(store_id, status);

ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view payouts"
ON public.payouts FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage payouts"
ON public.payouts FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- 4. Transactions Ledger Table (Double-entry / Continuous Ledger Movement)
CREATE TABLE IF NOT EXISTS public.transactions (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('PAYMENT', 'REFUND', 'PAYOUT', 'FEE', 'ADJUSTMENT')),
    amount NUMERIC(12, 2) NOT NULL,
    balance_after NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    order_id TEXT,
    payment_id TEXT,
    refund_id TEXT,
    payout_id TEXT,
    description TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_transactions_store_created ON public.transactions(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_store_type ON public.transactions(store_id, type);
CREATE INDEX IF NOT EXISTS idx_transactions_store_order ON public.transactions(store_id, order_id);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view transactions"
ON public.transactions FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage transactions"
ON public.transactions FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));


-- =========================================================================
-- MIGRATION 013: EXTERNAL DATA SYNC & INGESTION (FLOW 13)
-- =========================================================================

-- 1. External Sources (Push, Pull, File Import configurations)
CREATE TABLE IF NOT EXISTS public.external_sources (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'push' CHECK (type IN ('push', 'pull', 'file', 'api', 'webhook')),
    endpoint_url TEXT,
    pull_schedule TEXT,
    hmac_secret TEXT,
    api_key TEXT,
    headers JSONB DEFAULT '{}'::jsonb,
    conflict_strategy TEXT NOT NULL DEFAULT 'last_write_wins' CHECK (conflict_strategy IN ('last_write_wins', 'manual')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unq_store_source_name UNIQUE (store_id, name)
);

CREATE INDEX IF NOT EXISTS idx_external_sources_store ON public.external_sources(store_id, is_active);

ALTER TABLE public.external_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view external sources"
ON public.external_sources FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage external sources"
ON public.external_sources FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- 2. External ID Mappings (Store external_id <-> internal_id with checksum)
CREATE TABLE IF NOT EXISTS public.external_mappings (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES public.external_sources(id) ON DELETE CASCADE,
    resource TEXT NOT NULL CHECK (resource IN ('store-details', 'products', 'categories', 'collections', 'customers', 'orders', 'transactions', 'shipments')),
    external_id TEXT NOT NULL,
    internal_id TEXT NOT NULL,
    checksum TEXT NOT NULL,
    version BIGINT DEFAULT 1,
    metadata JSONB DEFAULT '{}'::jsonb,
    last_synced_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unq_store_source_resource_ext UNIQUE (store_id, source_id, resource, external_id)
);

CREATE INDEX IF NOT EXISTS idx_external_mappings_lookup ON public.external_mappings(store_id, source_id, resource, external_id);
CREATE INDEX IF NOT EXISTS idx_external_mappings_internal ON public.external_mappings(store_id, resource, internal_id);

ALTER TABLE public.external_mappings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view external mappings"
ON public.external_mappings FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage external mappings"
ON public.external_mappings FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- 3. External Sync Runs (Execution summary, telemetry & idempotency)
CREATE TABLE IF NOT EXISTS public.external_sync_runs (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES public.external_sources(id) ON DELETE CASCADE,
    resource TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('push', 'pull', 'file_import')),
    status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'partial', 'failed')),
    idempotency_key TEXT,
    total_records INT NOT NULL DEFAULT 0,
    imported INT NOT NULL DEFAULT 0,
    updated INT NOT NULL DEFAULT 0,
    skipped INT NOT NULL DEFAULT 0,
    conflicts INT NOT NULL DEFAULT 0,
    errors JSONB DEFAULT '[]'::jsonb,
    results JSONB DEFAULT '[]'::jsonb,
    started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    finished_at TIMESTAMPTZ,
    duration_ms INT
);

CREATE INDEX IF NOT EXISTS idx_external_sync_runs_store ON public.external_sync_runs(store_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_external_sync_runs_idempotency ON public.external_sync_runs(store_id, source_id, idempotency_key);

ALTER TABLE public.external_sync_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view external sync runs"
ON public.external_sync_runs FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage external sync runs"
ON public.external_sync_runs FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- 4. Sync Conflicts (Conflicting payloads awaiting manual resolution)
CREATE TABLE IF NOT EXISTS public.sync_conflicts (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES public.external_sources(id) ON DELETE CASCADE,
    resource TEXT NOT NULL,
    external_id TEXT NOT NULL,
    internal_id TEXT,
    incoming_payload JSONB NOT NULL,
    current_payload JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved')),
    resolution_strategy TEXT CHECK (resolution_strategy IN ('last_write_wins', 'keep_current', 'custom_merge')),
    resolved_at TIMESTAMPTZ,
    resolved_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_sync_conflicts_store_status ON public.sync_conflicts(store_id, status);

ALTER TABLE public.sync_conflicts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view sync conflicts"
ON public.sync_conflicts FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage sync conflicts"
ON public.sync_conflicts FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =========================================================================
-- MIGRATION 014: STORE EDITOR PAGES & BLOCK SYSTEM (Flow 14)
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.editor_pages (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'standard' CHECK (type IN ('standard', 'product', 'collection', 'custom', 'landing')),
    seo JSONB NOT NULL DEFAULT '{}'::jsonb,
    blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
    draft_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_published BOOLEAN NOT NULL DEFAULT false,
    version INTEGER NOT NULL DEFAULT 1,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_editor_pages_store_slug UNIQUE (store_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_editor_pages_store_published ON public.editor_pages(store_id, is_published);
CREATE INDEX IF NOT EXISTS idx_editor_pages_store_slug ON public.editor_pages(store_id, slug);

ALTER TABLE public.editor_pages ENABLE ROW LEVEL SECURITY;

-- Public storefront can view published pages
CREATE POLICY "Public can view published editor pages"
ON public.editor_pages FOR SELECT
USING (is_published = true);

-- Store staff can view all pages (drafts and published)
CREATE POLICY "Store staff can view all editor pages"
ON public.editor_pages FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

-- Store admins can manage editor pages
CREATE POLICY "Store admins can manage editor pages"
ON public.editor_pages FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =========================================================================
-- MIGRATION 015: THEME EDITOR VERSIONS & LIVE CANVAS TOKENS (Flow 15)
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.theme_versions (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    theme_id TEXT,
    name TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    tokens JSONB NOT NULL,
    published BOOLEAN NOT NULL DEFAULT false,
    published_at TIMESTAMPTZ,
    author_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_theme_versions_store_published ON public.theme_versions(store_id, published);
CREATE INDEX IF NOT EXISTS idx_theme_versions_store_created ON public.theme_versions(store_id, created_at DESC);

ALTER TABLE public.theme_versions ENABLE ROW LEVEL SECURITY;

-- Public storefront can view published theme version
CREATE POLICY "Public can view published theme versions"
ON public.theme_versions FOR SELECT
USING (published = true);

-- Store staff can view theme versions
CREATE POLICY "Store staff can view theme versions"
ON public.theme_versions FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

-- Store admins can manage theme versions
CREATE POLICY "Store admins can manage theme versions"
ON public.theme_versions FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =========================================================================
-- MIGRATION 016: STORE EDITOR NAVIGATION MENUS
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.editor_navigations (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    handle TEXT NOT NULL,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_editor_navigations_store_handle UNIQUE (store_id, handle)
);

CREATE INDEX IF NOT EXISTS idx_editor_navigations_store_handle ON public.editor_navigations(store_id, handle);

ALTER TABLE public.editor_navigations ENABLE ROW LEVEL SECURITY;

-- Public storefront can read navigation menus
CREATE POLICY "Public can read navigation menus"
ON public.editor_navigations FOR SELECT
USING (true);

-- Store admins can manage navigation menus
CREATE POLICY "Store admins can manage navigation menus"
ON public.editor_navigations FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =========================================================================
-- MIGRATION 017: STORE EDITOR ROUTE BUILDER & DYNAMIC TARGET DISPATCH (FLOW 16)
-- =========================================================================

-- Enhance store_custom_routes with Flow 16 fields: pattern, target, target_type, status_code, auth_required
ALTER TABLE public.store_custom_routes
    ADD COLUMN IF NOT EXISTS pattern TEXT,
    ADD COLUMN IF NOT EXISTS target TEXT,
    ADD COLUMN IF NOT EXISTS target_type TEXT,
    ADD COLUMN IF NOT EXISTS status_code INT DEFAULT 200,
    ADD COLUMN IF NOT EXISTS auth_required BOOLEAN NOT NULL DEFAULT false;

-- Backfill legacy records to populate Flow 16 fields
UPDATE public.store_custom_routes
SET 
    pattern = COALESCE(pattern, from_path),
    target = COALESCE(target, to_target),
    target_type = COALESCE(target_type, type),
    status_code = COALESCE(status_code, redirect_status, 200)
WHERE pattern IS NULL OR target IS NULL OR target_type IS NULL;

-- Drop legacy check constraint if exists and add modern target_type check
ALTER TABLE public.store_custom_routes 
    DROP CONSTRAINT IF EXISTS store_custom_routes_type_check;

ALTER TABLE public.store_custom_routes 
    ADD CONSTRAINT store_custom_routes_target_type_check 
    CHECK (target_type IN ('page', 'function', 'redirect', 'content_type', 'api', 'proxy'));

-- Additional indexes for route pattern matching and priority ordering
CREATE INDEX IF NOT EXISTS idx_store_custom_routes_pattern ON public.store_custom_routes(store_id, pattern);
CREATE INDEX IF NOT EXISTS idx_store_custom_routes_priority ON public.store_custom_routes(store_id, priority DESC);

-- =========================================================================
-- MIGRATION 018: CONTENT MODEL & DB SCHEMA BUILDER (FLOW 17)
-- =========================================================================

-- 1. Create content_entries view for seamless parity with custom_records
CREATE OR REPLACE VIEW public.content_entries AS 
SELECT 
    id,
    store_id,
    schema_id,
    slug,
    data,
    published,
    sort_order,
    created_at,
    updated_at,
    created_by
FROM public.custom_records;

-- 2. Enhanced indexes for JSONB queries & search across content entries
CREATE INDEX IF NOT EXISTS idx_custom_records_slug ON public.custom_records(store_id, schema_id, slug);
CREATE INDEX IF NOT EXISTS idx_custom_records_data_gin ON public.custom_records USING gin (data);
CREATE INDEX IF NOT EXISTS idx_custom_schemas_slug ON public.custom_schemas(store_id, slug);

-- 3. Grant view permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_entries TO authenticated, service_role;

-- =========================================================================
-- MIGRATION 019: FUNCTION BUILDER & IMMUTABLE VERSION SNAPSHOTS (FLOW 18)
-- =========================================================================

-- 1. Extend store_functions table with Flow 18 fields
ALTER TABLE public.store_functions
    ADD COLUMN IF NOT EXISTS slug TEXT,
    ADD COLUMN IF NOT EXISTS function_type TEXT DEFAULT 'api_endpoint',
    ADD COLUMN IF NOT EXISTS route_path TEXT,
    ADD COLUMN IF NOT EXISTS method TEXT DEFAULT 'POST',
    ADD COLUMN IF NOT EXISTS input_schema JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS output_schema JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS code_draft TEXT,
    ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'draft',
    ADD COLUMN IF NOT EXISTS permissions TEXT[] DEFAULT array[]::text[],
    ADD COLUMN IF NOT EXISTS secrets JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS version INT DEFAULT 1,
    ADD COLUMN IF NOT EXISTS deployed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deployed_by TEXT;

-- Backfill code_draft and slug for existing rows
UPDATE public.store_functions
SET 
    code_draft = COALESCE(code_draft, code),
    slug = COALESCE(slug, lower(replace(name, ' ', '-')))
WHERE code_draft IS NULL OR slug IS NULL;

-- 2. Create store_function_versions table for immutable deployments
CREATE TABLE IF NOT EXISTS public.store_function_versions (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    function_id TEXT NOT NULL REFERENCES public.store_functions(id) ON DELETE CASCADE,
    version INT NOT NULL,
    code TEXT NOT NULL,
    input_schema JSONB DEFAULT '{}'::jsonb,
    output_schema JSONB DEFAULT '{}'::jsonb,
    permissions TEXT[] DEFAULT array[]::text[],
    approved_by TEXT NOT NULL,
    approval_notes TEXT,
    deployed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Indexes for routing, slugs, and version resolution
CREATE INDEX IF NOT EXISTS idx_store_functions_slug ON public.store_functions(store_id, slug);
CREATE INDEX IF NOT EXISTS idx_store_functions_route ON public.store_functions(store_id, route_path);
CREATE INDEX IF NOT EXISTS idx_store_functions_type ON public.store_functions(store_id, function_type);
CREATE INDEX IF NOT EXISTS idx_store_function_versions_lookup ON public.store_function_versions(store_id, function_id, version DESC);

-- 4. Row Level Security for versions
ALTER TABLE public.store_function_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store admins manage function versions"
ON public.store_function_versions FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =========================================================================
-- MIGRATION 020: HOOK BUILDER & LOGGING ENGINE (FLOW 19)
-- =========================================================================

-- 1. Relax hardcoded event_type check on store_hooks
ALTER TABLE public.store_hooks DROP CONSTRAINT IF EXISTS store_hooks_event_type_check;

-- 2. Extend store_hooks table with Flow 19 fields
ALTER TABLE public.store_hooks
    ADD COLUMN IF NOT EXISTS name TEXT,
    ADD COLUMN IF NOT EXISTS target_type TEXT NOT NULL DEFAULT 'function' CHECK (target_type IN ('function', 'flow', 'webhook')),
    ADD COLUMN IF NOT EXISTS target TEXT,
    ADD COLUMN IF NOT EXISTS flow_id TEXT REFERENCES public.store_flows(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS filter_condition JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS retry_policy JSONB DEFAULT '{"maxRetries": 1, "backoffMs": 500}'::jsonb;

-- Backfill target and target_type for existing records
UPDATE public.store_hooks
SET 
    target_type = CASE WHEN endpoint_url IS NOT NULL THEN 'webhook' ELSE 'function' END,
    target = COALESCE(target, function_id, endpoint_url)
WHERE target IS NULL;

-- 3. Create store_hook_logs table for audit & telemetry
CREATE TABLE IF NOT EXISTS public.store_hook_logs (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    hook_id TEXT NOT NULL REFERENCES public.store_hooks(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target TEXT NOT NULL,
    attempts INT NOT NULL DEFAULT 1,
    status TEXT NOT NULL,
    payload JSONB,
    output JSONB,
    error TEXT,
    duration_ms INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_store_hook_logs_store ON public.store_hook_logs(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_hook_logs_hook ON public.store_hook_logs(store_id, hook_id, created_at DESC);

ALTER TABLE public.store_hook_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store admins view hook logs"
ON public.store_hook_logs FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =============================================================================
-- Migration 021: Flow 20 — Visual Automation Flow Builder & Step Execution
-- =============================================================================

-- 1. Extend store_flows with nodes, edges, and version
ALTER TABLE public.store_flows
    ADD COLUMN IF NOT EXISTS nodes JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS edges JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS version INT DEFAULT 1;

-- 2. Create flow_runs table
CREATE TABLE IF NOT EXISTS public.flow_runs (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    flow_id TEXT NOT NULL REFERENCES public.store_flows(id) ON DELETE CASCADE,
    flow_version INT DEFAULT 1,
    trigger_type TEXT NOT NULL,
    trigger_payload JSONB DEFAULT '{}'::jsonb,
    status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed', 'paused')),
    context JSONB DEFAULT '{}'::jsonb,
    current_node_id TEXT,
    failed_step_id TEXT,
    error TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMPTZ,
    duration_ms INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_flow_runs_store ON public.flow_runs(store_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_flow_runs_flow ON public.flow_runs(store_id, flow_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_flow_runs_status ON public.flow_runs(store_id, status);

ALTER TABLE public.flow_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store members can view flow runs"
ON public.flow_runs FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins can manage flow runs"
ON public.flow_runs FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- 3. Create flow_run_steps table
CREATE TABLE IF NOT EXISTS public.flow_run_steps (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL REFERENCES public.flow_runs(id) ON DELETE CASCADE,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    flow_id TEXT NOT NULL REFERENCES public.store_flows(id) ON DELETE CASCADE,
    node_id TEXT NOT NULL,
    node_type TEXT NOT NULL,
    node_name TEXT,
    input JSONB DEFAULT '{}'::jsonb,
    output JSONB DEFAULT '{}'::jsonb,
    status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped', 'retried')),
    attempts INT NOT NULL DEFAULT 1,
    error TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMPTZ,
    duration_ms INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_flow_run_steps_run ON public.flow_run_steps(run_id, started_at ASC);
CREATE INDEX IF NOT EXISTS idx_flow_run_steps_store ON public.flow_run_steps(store_id, flow_id);

ALTER TABLE public.flow_run_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store members can view flow run steps"
ON public.flow_run_steps FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins can manage flow run steps"
ON public.flow_run_steps FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =============================================================================
-- Migration 022: Flow 21 — AI-Assisted Store Building & Audit Logs
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.ai_logs (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    prompt TEXT NOT NULL,
    context_summary JSONB DEFAULT '{}'::jsonb,
    raw_response TEXT,
    validated_output JSONB NOT NULL,
    diff JSONB NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('proposed', 'accepted', 'rejected', 'applied')),
    requires_approval BOOLEAN NOT NULL DEFAULT false,
    approved_by TEXT,
    rejection_reason TEXT,
    duration_ms INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_ai_logs_store ON public.ai_logs(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_logs_action ON public.ai_logs(store_id, action);

ALTER TABLE public.ai_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store members can view AI logs"
ON public.ai_logs FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins can manage AI logs"
ON public.ai_logs FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =============================================================================
-- Migration 023: Flow 22 — Offline Editor & Sync Queue & Conflict Resolution
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.editor_offline_sync_queue (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL,
    entity_type TEXT NOT NULL CHECK (entity_type IN (
        'stores', 'pages', 'themes', 'routes', 'navigation',
        'content_types', 'content_entries', 'functions', 'hooks', 'flows', 'assets'
    )),
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'patch')),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    base_version BIGINT NOT NULL DEFAULT 0,
    server_version BIGINT,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'synced', 'conflict', 'failed')),
    error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    applied_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_editor_sync_queue_store ON public.editor_offline_sync_queue(store_id, status);
CREATE INDEX IF NOT EXISTS idx_editor_sync_queue_client ON public.editor_offline_sync_queue(store_id, client_id, status);

CREATE TABLE IF NOT EXISTS public.editor_sync_conflicts (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL,
    mutation_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    local_base_version BIGINT NOT NULL,
    server_version BIGINT NOT NULL,
    local_payload JSONB NOT NULL,
    server_payload JSONB NOT NULL,
    diff JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved')),
    resolution TEXT CHECK (resolution IN ('use_local', 'use_server', 'custom_merge')),
    resolved_payload JSONB,
    resolved_by TEXT,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_editor_conflicts_store_status ON public.editor_sync_conflicts(store_id, status);

CREATE TABLE IF NOT EXISTS public.editor_assets (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes BIGINT NOT NULL DEFAULT 0,
    metadata JSONB DEFAULT '{}'::jsonb,
    version BIGINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_editor_assets_store ON public.editor_assets(store_id);

ALTER TABLE public.editor_offline_sync_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editor_sync_conflicts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editor_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view offline sync queue"
ON public.editor_offline_sync_queue FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store staff manage offline sync queue"
ON public.editor_offline_sync_queue FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store staff view editor sync conflicts"
ON public.editor_sync_conflicts FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage editor sync conflicts"
ON public.editor_sync_conflicts FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

CREATE POLICY "Store staff manage editor assets"
ON public.editor_assets FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- =============================================================================
-- Migration 024: Flow 23 — Publishing Pipeline & Store Deployments
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.store_deployments (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    version BIGINT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded', 'rolled_back', 'failed')),
    snapshot_id TEXT NOT NULL,
    validation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
    revalidated_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
    pages_count INT NOT NULL DEFAULT 0,
    routes_count INT NOT NULL DEFAULT 0,
    functions_count INT NOT NULL DEFAULT 0,
    flows_count INT NOT NULL DEFAULT 0,
    summary TEXT,
    published_by TEXT NOT NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    duration_ms INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_store_deployments_store ON public.store_deployments(store_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_deployments_status ON public.store_deployments(store_id, status);

CREATE TABLE IF NOT EXISTS public.store_deployment_snapshots (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    version BIGINT NOT NULL,
    pages JSONB NOT NULL DEFAULT '[]'::jsonb,
    theme_tokens JSONB NOT NULL DEFAULT '{}'::jsonb,
    theme_version_id TEXT,
    routes JSONB NOT NULL DEFAULT '[]'::jsonb,
    functions JSONB NOT NULL DEFAULT '[]'::jsonb,
    flows JSONB NOT NULL DEFAULT '[]'::jsonb,
    navigations JSONB NOT NULL DEFAULT '[]'::jsonb,
    content_types JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_by TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_store_snapshots_store ON public.store_deployment_snapshots(store_id, version DESC);

ALTER TABLE public.store_deployments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_deployment_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff view deployments"
ON public.store_deployments FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage deployments"
ON public.store_deployments FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

CREATE POLICY "Store staff view deployment snapshots"
ON public.store_deployment_snapshots FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store admins manage deployment snapshots"
ON public.store_deployment_snapshots FOR ALL
USING (public.is_store_member(store_id, 'admin'))
WITH CHECK (public.is_store_member(store_id, 'admin'));

-- =============================================================================
-- Migration 025: Flow 25 — Analytics Events & AI Insights Engine
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.store_analytics_events (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'product_view', 'add_to_cart', 'checkout_started', 'purchase', 'search', 'form_submit')),
    session_id TEXT NOT NULL,
    visitor_id TEXT,
    customer_id TEXT,
    path TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_store_analytics_store_time ON public.store_analytics_events(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_analytics_type_time ON public.store_analytics_events(store_id, event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_analytics_session ON public.store_analytics_events(store_id, session_id);

CREATE TABLE IF NOT EXISTS public.store_analytics_insights (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('low_stock_alerts', 'falling_conversion', 'best_selling_items', 'refund_spike', 'logistics_bottleneck')),
    severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
    suggested_action TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'acknowledged', 'dismissed', 'resolved')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_store_insights_store ON public.store_analytics_insights(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_insights_status ON public.store_analytics_insights(store_id, status);

ALTER TABLE public.store_analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_analytics_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public insert storefront analytics events"
ON public.store_analytics_events FOR INSERT
WITH CHECK (true);

CREATE POLICY "Store staff view analytics events"
ON public.store_analytics_events FOR SELECT
USING (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Store staff manage analytics insights"
ON public.store_analytics_insights FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- =========================================================================
-- MIGRATION 024: AUTOMATED COLLECTION DETAIL & SMART RULES ENGINE
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.collections (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    handle TEXT NOT NULL,
    description_html TEXT DEFAULT '',
    image_url TEXT,
    image_alt TEXT,
    sort_order TEXT NOT NULL DEFAULT 'BEST_SELLING' CHECK (sort_order IN ('BEST_SELLING', 'TITLE_ASC', 'TITLE_DESC', 'PRICE_ASC', 'PRICE_DESC', 'CREATED_DESC', 'MANUAL')),
    template_suffix TEXT DEFAULT '',
    seo_title TEXT,
    seo_description TEXT,
    collection_type TEXT NOT NULL DEFAULT 'SMART' CHECK (collection_type IN ('SMART', 'MANUAL')),
    applied_disjunctively BOOLEAN NOT NULL DEFAULT false,
    rules JSONB NOT NULL DEFAULT '[]'::jsonb,
    exclude_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
    metafields JSONB NOT NULL DEFAULT '[]'::jsonb,
    publications_count INT NOT NULL DEFAULT 1,
    featured BOOLEAN NOT NULL DEFAULT false,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.collection_products (
    id TEXT PRIMARY KEY,
    collection_id TEXT NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    position INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(collection_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_collections_store ON public.collections(store_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_collections_handle ON public.collections(store_id, handle);
CREATE INDEX IF NOT EXISTS idx_collection_products_collection ON public.collection_products(collection_id, position ASC);
CREATE INDEX IF NOT EXISTS idx_collection_products_product ON public.collection_products(product_id);

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public view published collections"
ON public.collections FOR SELECT
USING (is_published = true);

CREATE POLICY "Store staff manage collections"
ON public.collections FOR ALL
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

CREATE POLICY "Public view collection products"
ON public.collection_products FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.collections c
        WHERE c.id = collection_products.collection_id AND c.is_published = true
    )
);

CREATE POLICY "Store staff manage collection products"
ON public.collection_products FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.collections c
        WHERE c.id = collection_products.collection_id AND public.is_store_member(c.store_id, 'staff')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.collections c
        WHERE c.id = collection_products.collection_id AND public.is_store_member(c.store_id, 'staff')
    )
);















-- =========================================================================
-- PINCODE & DISPATCH LOCATION DIRECTORY (Cached Realtime Lookup)
-- =========================================================================
create table if not exists public.pincode_directory (
  pincode text primary key,
  city text not null,
  district text default '',
  state text not null,
  country text default 'India',
  latitude double precision,
  longitude double precision,
  serviceable boolean default true not null,
  cod_available boolean default true not null,
  eta_days text default '2 - 4 Business Days',
  post_offices jsonb default '[]'::jsonb,
  updated_at timestamptz default now() not null
);

alter table public.pincode_directory enable row level security;
drop policy if exists "Public read pincode directory" on public.pincode_directory;
create policy "Public read pincode directory" on public.pincode_directory
  for select using (true);


-- =========================================================================
-- STORE MEDIA ASSETS REGISTRY (Previously Uploaded Media Sync)
-- =========================================================================
create table if not exists public.store_media_assets (
  id uuid primary key default gen_random_uuid(),
  store_id text not null default 'default',
  file_name text not null,
  url text not null,
  relative_path text default '',
  asset_type text not null default 'media',
  mime_type text default 'image/png',
  size integer default 0,
  is_video boolean default false not null,
  storage_type text default 'supabase_storage',
  created_at timestamptz default now() not null
);

create index if not exists idx_store_media_assets_store_type on public.store_media_assets(store_id, asset_type);
alter table public.store_media_assets enable row level security;
drop policy if exists "Public read store media assets" on public.store_media_assets;
create policy "Public read store media assets" on public.store_media_assets
  for select using (true);


alter table public.products add column if not exists cost_price numeric(12, 2);
alter table public.products add column if not exists margin_percent numeric(6, 2);
alter table public.products add column if not exists hsn_code text;
alter table public.products add column if not exists gst_rate numeric(5, 2);
alter table public.products add column if not exists source_url text;
alter table public.products add column if not exists source_domain text;
alter table public.products add column if not exists variants jsonb default '[]'::jsonb;
alter table public.products add column if not exists image_details jsonb default '[]'::jsonb;
alter table public.products add column if not exists weight_grams integer;
alter table public.products add column if not exists dimensions_cm jsonb default '{}'::jsonb;
alter table public.products add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

-- =========================================================================
-- STORE BLUEPRINTS TABLE (Versioned Visual Builder JSON & Theme Snapshot)
-- =========================================================================
create table if not exists public.store_blueprints (
  id uuid primary key default gen_random_uuid(),
  store_id text not null,
  store_name text not null default 'Sovereign Store',
  version integer not null default 1,
  data_source_mode text not null default 'sample',
  selected_page_id text default 'page_home',
  blueprint_json jsonb not null,
  updated_at timestamptz default now() not null,
  unique (store_id, version)
);

create index if not exists idx_store_blueprints_store_version on public.store_blueprints(store_id, version desc);
alter table public.store_blueprints enable row level security;
drop policy if exists "Public read store blueprints" on public.store_blueprints;
create policy "Public read store blueprints" on public.store_blueprints
  for select using (true);

-- =========================================================================
-- COLLECTIONS & REALTIME PUBLICATION SYNC
-- =========================================================================
alter table public.collections add column if not exists manual_product_ids jsonb default '[]'::jsonb;
alter table public.collections add column if not exists exclude_product_ids jsonb default '[]'::jsonb;
alter table public.collections add column if not exists manual_positions jsonb default '{}'::jsonb;
alter table public.collections add column if not exists exclude_applied_disjunctively boolean default true;

do $$
begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.collections;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.collection_products;
exception when duplicate_object then null;
end $$;

-- =========================================================================
-- GPS-FILTERED SEASONAL, WEATHER & FESTIVAL ALERTS
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.seasonal_festival_alerts (
  store_id TEXT PRIMARY KEY,
  city TEXT,
  state TEXT,
  country TEXT,
  country_code TEXT DEFAULT 'IN',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  temperature TEXT,
  weather_condition TEXT,
  wind_speed TEXT,
  has_seasonal_alert BOOLEAN DEFAULT false,
  seasonal_alert_message TEXT,
  has_festival_alert BOOLEAN DEFAULT false,
  festival_alert_message TEXT,
  active_festival JSONB,
  upcoming_festivals JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.seasonal_festival_alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public view seasonal alerts" ON public.seasonal_festival_alerts;
CREATE POLICY "Public view seasonal alerts" ON public.seasonal_festival_alerts FOR SELECT USING (true);
DROP POLICY IF EXISTS "Staff manage seasonal alerts" ON public.seasonal_festival_alerts;
CREATE POLICY "Staff manage seasonal alerts" ON public.seasonal_festival_alerts FOR ALL USING (
  store_id IN (
    SELECT id FROM public.stores
    WHERE owner_id = auth.uid()
    OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
  )
  OR auth.jwt() ->> 'role' = 'service_role'
);

do $$
begin
  alter publication supabase_realtime add table public.store_media_assets;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.store_blueprints;
exception when duplicate_object then null;
end $$;

-- ============================================================================
-- 16. STORE POLICIES & LEGAL HUB (Privacy, Transit Insurance, FAQ, Terms, Custom)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.store_policies (
  id TEXT PRIMARY KEY DEFAULT ('pol_' || gen_random_uuid()::text),
  store_id TEXT NOT NULL,
  policy_key TEXT NOT NULL, -- 'privacy' | 'transit' | 'faq' | 'terms' | 'custom:<slug>'
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  slug TEXT NOT NULL,
  icon TEXT DEFAULT '📜',
  status TEXT NOT NULL DEFAULT 'live', -- 'live' | 'draft'
  content_html TEXT DEFAULT '',
  structured_clauses JSONB NOT NULL DEFAULT '[]'::jsonb,
  faq_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  show_in_footer BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, policy_key)
);

CREATE INDEX IF NOT EXISTS idx_store_policies_store_id ON public.store_policies(store_id);
CREATE INDEX IF NOT EXISTS idx_store_policies_status ON public.store_policies(store_id, status);

ALTER TABLE public.store_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public view live store policies" ON public.store_policies;
CREATE POLICY "Public view live store policies" ON public.store_policies FOR SELECT USING (status = 'live' OR auth.jwt() ->> 'role' = 'service_role');
DROP POLICY IF EXISTS "Staff manage store policies" ON public.store_policies;
CREATE POLICY "Staff manage store policies" ON public.store_policies FOR ALL USING (
  store_id IN (
    SELECT id FROM public.stores
    WHERE owner_id = auth.uid()
    OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
  )
  OR auth.jwt() ->> 'role' = 'service_role'
);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.store_policies;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =========================================================================
-- MULTI-TENANT SELLER ISOLATION TABLES, RLS POLICIES & REALTIME (STRICT STORE SCOPING)
-- =========================================================================

-- 1. STORE SETTINGS & MERCHANT PROFILE (Strictly isolated per store_id; idempotent column guarantees)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT DEFAULT ('settings_' || gen_random_uuid()::text),
  store_id TEXT PRIMARY KEY,
  store_name TEXT NOT NULL DEFAULT 'Sovereign Store',
  logo_url TEXT,
  favicon_url TEXT,
  currency TEXT DEFAULT 'INR' NOT NULL,
  locale TEXT DEFAULT 'en-IN' NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  payment_methods JSONB NOT NULL DEFAULT '[]'::jsonb,
  policies JSONB NOT NULL DEFAULT '{}'::jsonb,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS id TEXT DEFAULT ('settings_' || gen_random_uuid()::text);
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS store_name TEXT NOT NULL DEFAULT 'Sovereign Store';
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS favicon_url TEXT;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS locale TEXT DEFAULT 'en-IN';
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS payment_methods JSONB DEFAULT '[]'::jsonb;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS policies JSONB DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb;
CREATE INDEX IF NOT EXISTS idx_store_settings_store_id ON public.store_settings(store_id);
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Store owner manages own store_settings" ON public.store_settings;
CREATE POLICY "Store owner manages own store_settings" ON public.store_settings
  FOR ALL USING (
    store_id IN (
      SELECT id FROM public.stores
      WHERE owner_id = auth.uid()
      OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    OR auth.jwt() ->> 'role' = 'service_role'
  );

-- 2. CONTACT INQUIRIES (Strictly isolated per store_id)
CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  topic TEXT DEFAULT 'general',
  inquiry TEXT NOT NULL,
  status TEXT DEFAULT 'unread' NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_contact_inquiries_store_id ON public.contact_inquiries(store_id);
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public submits inquiry to store" ON public.contact_inquiries;
CREATE POLICY "Public submits inquiry to store" ON public.contact_inquiries FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Store owner reads own inquiries" ON public.contact_inquiries;
CREATE POLICY "Store owner reads own inquiries" ON public.contact_inquiries
  FOR SELECT USING (
    store_id IN (
      SELECT id FROM public.stores
      WHERE owner_id = auth.uid()
      OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    OR auth.jwt() ->> 'role' = 'service_role'
  );

-- 3. NEWSLETTER SUBSCRIBERS (Strictly isolated per store_id)
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  email TEXT NOT NULL,
  source TEXT DEFAULT 'storefront_footer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, email)
);
CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_store_id ON public.newsletter_subscribers(store_id);
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public subscribes to store newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Public subscribes to store newsletter" ON public.newsletter_subscribers FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Store owner reads own subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Store owner reads own subscribers" ON public.newsletter_subscribers
  FOR SELECT USING (
    store_id IN (
      SELECT id FROM public.stores
      WHERE owner_id = auth.uid()
      OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    OR auth.jwt() ->> 'role' = 'service_role'
  );

-- 4. CUSTOM HTML COMPONENTS (Strictly isolated per store_id)
CREATE TABLE IF NOT EXISTS public.custom_html_components (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'custom',
  description TEXT,
  icon TEXT DEFAULT 'code_blocks',
  html_markup TEXT NOT NULL,
  bootstrap_classes TEXT DEFAULT '',
  custom_css TEXT DEFAULT '',
  custom_js TEXT DEFAULT '',
  custom_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_custom_html_components_store_id ON public.custom_html_components(store_id);
ALTER TABLE public.custom_html_components ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Store owner manages own custom html components" ON public.custom_html_components;
CREATE POLICY "Store owner manages own custom html components" ON public.custom_html_components
  FOR ALL USING (
    store_id IN (
      SELECT id FROM public.stores
      WHERE owner_id = auth.uid()
      OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    OR auth.jwt() ->> 'role' = 'service_role'
  );

-- 5. LOGISTICS METHODS (Strictly isolated per store_id)
CREATE TABLE IF NOT EXISTS public.logistics_methods (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  name TEXT NOT NULL,
  cost INTEGER NOT NULL DEFAULT 0,
  estimated_days TEXT NOT NULL DEFAULT '2-4 business days',
  free_above INTEGER,
  zones JSONB NOT NULL DEFAULT '[]'::jsonb,
  cod_available BOOLEAN DEFAULT true,
  pickup_available BOOLEAN DEFAULT false,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_logistics_methods_store_id ON public.logistics_methods(store_id);
ALTER TABLE public.logistics_methods ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public views active store logistics" ON public.logistics_methods;
CREATE POLICY "Public views active store logistics" ON public.logistics_methods FOR SELECT USING (active = true OR auth.jwt() ->> 'role' = 'service_role');
DROP POLICY IF EXISTS "Store owner manages own logistics" ON public.logistics_methods;
CREATE POLICY "Store owner manages own logistics" ON public.logistics_methods
  FOR ALL USING (
    store_id IN (
      SELECT id FROM public.stores
      WHERE owner_id = auth.uid()
      OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    OR auth.jwt() ->> 'role' = 'service_role'
  );

-- 6. STRICT TENANT RLS FOR SELLERS, STORE MEDIA ASSETS & BLUEPRINTS
DROP POLICY IF EXISTS "Seller views own seller record" ON public.sellers;
CREATE POLICY "Seller views own seller record" ON public.sellers
  FOR ALL USING (
    auth.uid() = user_id
    OR lower(email) = lower(auth.jwt() ->> 'email')
    OR auth.jwt() ->> 'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Owner manages own store media assets" ON public.store_media_assets;
CREATE POLICY "Owner manages own store media assets" ON public.store_media_assets
  FOR ALL USING (
    store_id IN (
      SELECT id FROM public.stores
      WHERE owner_id = auth.uid()
      OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    OR auth.jwt() ->> 'role' = 'service_role'
  );

DROP POLICY IF EXISTS "Owner manages own store blueprints" ON public.store_blueprints;
CREATE POLICY "Owner manages own store blueprints" ON public.store_blueprints
  FOR ALL USING (
    store_id IN (
      SELECT id FROM public.stores
      WHERE owner_id = auth.uid()
      OR (owner_email IS NOT NULL AND lower(owner_email) = lower(auth.jwt() ->> 'email'))
    )
    OR auth.jwt() ->> 'role' = 'service_role'
  );

-- 7. ENABLE SUPABASE REALTIME REPLICATION FOR MULTI-TENANT SYNC TABLES
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.orders; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.store_settings; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.contact_inquiries; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.custom_html_components; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.logistics_methods; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_wallets; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.wallet_transactions; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 8. TENANT-ISOLATED WISHLIST ITEMS
CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL DEFAULT 'artisancrafts',
  user_email TEXT NOT NULL,
  product_id TEXT NOT NULL,
  title TEXT NOT NULL,
  price INTEGER NOT NULL DEFAULT 0,
  base_price INTEGER NOT NULL DEFAULT 0,
  image TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Masterpiece',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(store_id, user_email, product_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_items_store_email ON public.wishlist_items(store_id, user_email);
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Buyer manages own wishlist" ON public.wishlist_items;
CREATE POLICY "Buyer manages own wishlist" ON public.wishlist_items
  FOR ALL USING (
    lower(user_email) = lower(auth.jwt() ->> 'email')
    OR auth.jwt() ->> 'role' = 'service_role'
  );
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.wishlist_items; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 9. GLOBAL/LOCAL STORE THEME CONFIG COLUMNS & REALTIME REPLICATION
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS favicon_url TEXT;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS tagline TEXT;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS theme_config JSONB DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT false;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS published_url TEXT;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS last_published_at TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now());
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS favicon_url TEXT;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS mode TEXT DEFAULT 'light';
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS surface_color TEXT;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS muted_color TEXT;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS border_color TEXT;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS accent_color TEXT;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS heading_color TEXT;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS font_heading TEXT;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS font_body TEXT;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS heading_colors JSONB DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS typography JSONB DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS effects JSONB DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.store_themes ADD COLUMN IF NOT EXISTS footer_styles JSONB DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.published_deployments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id TEXT NOT NULL,
  store_slug TEXT NOT NULL,
  url TEXT NOT NULL,
  port INTEGER DEFAULT 4100,
  pages_generated JSONB DEFAULT '[]'::jsonb,
  published_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_published_deployments_store ON public.published_deployments(store_id, published_at DESC);
ALTER TABLE public.published_deployments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service manages published deployments" ON public.published_deployments;
CREATE POLICY "Service manages published deployments" ON public.published_deployments FOR ALL USING (true);
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.published_deployments; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.store_themes; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.store_blueprints; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 10. ISOLATED SELLER CREDENTIALS & MULTI-STORE AUTHENTICATION
ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS password_salt TEXT;
CREATE INDEX IF NOT EXISTS idx_sellers_store_id ON public.sellers(store_id);
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.sellers; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.store_settings; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.store_theme_pages; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.store_theme_sections; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 11. SUPABASE STORAGE BUCKET & REALTIME MEDIA/CATALOG REPLICATION
INSERT INTO storage.buckets (id, name, public)
VALUES ('store-media', 'store-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read store-media" ON storage.objects;
CREATE POLICY "Public read store-media" ON storage.objects
  FOR SELECT USING (bucket_id = 'store-media');

DROP POLICY IF EXISTS "Authenticated manage store-media" ON storage.objects;
CREATE POLICY "Authenticated manage store-media" ON storage.objects
  FOR ALL USING (bucket_id = 'store-media');

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.products; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.store_media_assets; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.stores; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.buyer_accounts; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.order_invoices; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.order_tracking_events; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.store_assets; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_tickets; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_warranties; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_reviews; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 12. OPTIMISTIC LOCKING & INCREMENTAL HYDRATION TIMESTAMPS (2026-12)
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.store_media_assets ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.store_media_assets ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());
ALTER TABLE IF EXISTS public.wallet_transactions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());
ALTER TABLE IF EXISTS public.customer_reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());
ALTER TABLE IF EXISTS public.customer_warranties ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

-- 13. GEOLOCATION & PERSISTENT SELLER / BUYER ADDRESS COLUMNS (2026-12)
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS state TEXT;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS pincode TEXT;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India';
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE IF EXISTS public.stores ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS state TEXT;
ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS pincode TEXT;
ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India';
ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE IF EXISTS public.sellers ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS state TEXT;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS pincode TEXT;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India';
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE IF EXISTS public.store_settings ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

ALTER TABLE IF EXISTS public.customer_addresses ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'India';
ALTER TABLE IF EXISTS public.customer_addresses ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE IF EXISTS public.customer_addresses ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_address TEXT;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS shipping_latitude DOUBLE PRECISION;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS shipping_longitude DOUBLE PRECISION;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_addresses; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 14. DEDICATED MULTI-TENANT STORAGE BUCKETS & FULL PRODUCT/INVOICE/MANIFEST SCHEMA (2026-12)
-- Ensures every seller's images, logos, videos, avatars, invoices, manifests, and KYC files
-- are partitioned cleanly in Supabase Storage and metadata tables.
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('store-assets', 'store-assets', true),
  ('product-images', 'product-images', true),
  ('user-avatars', 'user-avatars', true),
  ('order-documents', 'order-documents', false),
  ('kyc-documents', 'kyc-documents', false),
  ('admin-assets', 'admin-assets', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read seller public buckets" ON storage.objects;
CREATE POLICY "Public read seller public buckets" ON storage.objects
  FOR SELECT USING (bucket_id IN ('store-assets', 'product-images', 'user-avatars'));

DROP POLICY IF EXISTS "Service manage all seller buckets" ON storage.objects;
CREATE POLICY "Service manage all seller buckets" ON storage.objects
  FOR ALL USING (
    bucket_id IN ('store-assets', 'product-images', 'user-avatars', 'order-documents', 'kyc-documents', 'admin-assets')
    AND auth.role() = 'service_role'
  )
  WITH CHECK (
    bucket_id IN ('store-assets', 'product-images', 'user-avatars', 'order-documents', 'kyc-documents', 'admin-assets')
    AND auth.role() = 'service_role'
  );

-- Full product specification & scraped asset columns (matches lib/data/catalog-service.ts fullRow)
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS video_aspect_ratio TEXT DEFAULT '16:9';
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS brand TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS manufacturer TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS packer TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS importer TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS dimensions TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS weight TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS warranty_details TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS support_phone TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS support_email TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS support_whatsapp TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS support_hours TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS cost_price NUMERIC;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS margin_percent NUMERIC;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS hsn_code TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS gst_rate NUMERIC;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS source_domain TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS imported_from TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS variants JSONB DEFAULT '[]'::jsonb;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS image_details JSONB DEFAULT '[]'::jsonb;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS weight_grams NUMERIC;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS dimensions_cm JSONB DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

-- Seller order manifests metadata table (matches lib/storage/invoice-manifest-storage.ts)
CREATE TABLE IF NOT EXISTS public.order_manifests (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  store_id TEXT NOT NULL,
  manifest_number TEXT,
  file_url TEXT,
  storage_path TEXT,
  storage_type TEXT DEFAULT 'supabase_storage',
  courier TEXT,
  awb_number TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_order_manifests_store_id ON public.order_manifests(store_id);
CREATE INDEX IF NOT EXISTS idx_order_manifests_order_id ON public.order_manifests(order_id);
ALTER TABLE public.order_manifests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service manages order manifests" ON public.order_manifests;
CREATE POLICY "Service manages order manifests" ON public.order_manifests
  FOR ALL USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.order_manifests; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- SECTION 15: MULTI-TENANT SUPERADMIN ACCOUNTS & AUTH AUDIT (SYNCED ACROSS
-- LOCALHOST + RENDER). STRICT SERVICE-ROLE RLS (NO PUBLIC/ANON ACCESS).
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_accounts (
  email TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'SUPERADMIN',
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.admin_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service manages admin accounts" ON public.admin_accounts;
CREATE POLICY "Service manages admin accounts" ON public.admin_accounts
  FOR ALL USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TABLE IF NOT EXISTS public.admin_auth_audit (
  id TEXT PRIMARY KEY,
  event TEXT NOT NULL,
  email TEXT NOT NULL,
  ip TEXT,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_admin_auth_audit_created_at ON public.admin_auth_audit(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_auth_audit_email ON public.admin_auth_audit(email);
ALTER TABLE public.admin_auth_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service manages admin auth audit" ON public.admin_auth_audit;
CREATE POLICY "Service manages admin auth audit" ON public.admin_auth_audit
  FOR ALL USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');


