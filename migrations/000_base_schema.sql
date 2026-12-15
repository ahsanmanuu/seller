-- =========================================================================
-- MIGRATION 000: BASE TABLES & INDEXES
-- Extracted from the canonical Supabase schema. Contains no RLS policies or seed data.
-- Apply before migrations 001-006. All statements are idempotent.
-- =========================================================================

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
alter table public.stores add column if not exists settings jsonb default '{}'::jsonb;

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
  video_url text,
  status text default 'ACTIVE',
  rto_count integer default 0,
  units_sold integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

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
alter table public.orders add column if not exists currency text default 'INR' not null;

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
alter table public.order_items add column if not exists sku text;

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
  store_id text primary key references public.stores(id) on delete cascade,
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
