-- 006_buyer_addresses_and_order_shipping.sql
-- Migration for Buyer Delivery Address Book persistence and Order Shipping Destination enforcement

-- =========================================================
-- 1. Buyer Addresses Table
-- =========================================================
create table if not exists public.buyer_addresses (
  id text primary key,
  buyer_id uuid references public.buyer_accounts(id) on delete set null,
  customer_email text not null,
  store_id text default 'artisancrafts',
  label text default 'Home',
  recipient_name text not null,
  phone text not null,
  address_line1 text not null,
  address_line2 text default '',
  landmark text default '',
  city text not null,
  state text not null,
  postal_code text not null,
  country text default 'India',
  latitude double precision,
  longitude double precision,
  is_default boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_buyer_addresses_email on public.buyer_addresses(customer_email);
create index if not exists idx_buyer_addresses_store on public.buyer_addresses(store_id);
create index if not exists idx_buyer_addresses_default on public.buyer_addresses(customer_email, is_default);

alter table public.buyer_addresses enable row level security;

drop policy if exists "buyer addresses readable by owner or service" on public.buyer_addresses;
create policy "buyer addresses readable by owner or service" on public.buyer_addresses
  for select using (
    auth.role() = 'service_role'
    or lower(customer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "buyer addresses writable by owner or service" on public.buyer_addresses;
create policy "buyer addresses writable by owner or service" on public.buyer_addresses
  for all using (
    auth.role() = 'service_role'
    or lower(customer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- =========================================================
-- 2. Extend Orders Table with Shipping Address & Contact
-- =========================================================
alter table public.orders add column if not exists customer_name text;
alter table public.orders add column if not exists customer_email text;
alter table public.orders add column if not exists customer_phone text;
alter table public.orders add column if not exists awb text;
alter table public.orders add column if not exists shipping_address jsonb default '{}';
alter table public.orders add column if not exists billing_address jsonb default '{}';
alter table public.orders add column if not exists source text default 'storefront';

create index if not exists idx_orders_customer_email on public.orders(customer_email);

