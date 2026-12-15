-- 007_buyer_accounts_avatar_and_password_sync.sql
-- Ensures buyer_accounts supports Supabase-backed avatar URLs, password hashes, and public avatar storage

create table if not exists public.buyer_accounts (
  id text primary key,
  email text unique not null,
  phone text,
  full_name text not null,
  password_hash text not null,
  avatar_url text,
  default_address_id text,
  is_verified boolean default true not null,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.buyer_accounts add column if not exists avatar_url text;
alter table public.buyer_accounts add column if not exists password_hash text;
alter table public.buyer_accounts add column if not exists phone text;
alter table public.buyer_accounts add column if not exists is_verified boolean default true;
alter table public.buyer_accounts add column if not exists updated_at timestamptz default timezone('utc'::text, now());

create index if not exists idx_buyer_accounts_email on public.buyer_accounts(email);

alter table public.buyer_accounts enable row level security;

drop policy if exists "buyer accounts readable by owner or service" on public.buyer_accounts;
create policy "buyer accounts readable by owner or service" on public.buyer_accounts
  for select using (
    auth.role() = 'service_role'
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "buyer accounts writable by owner or service" on public.buyer_accounts;
create policy "buyer accounts writable by owner or service" on public.buyer_accounts
  for all using (
    auth.role() = 'service_role'
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- Ensure public storage bucket 'store-assets' exists for buyer avatars & store assets
insert into storage.buckets (id, name, public)
values ('store-assets', 'store-assets', true)
on conflict (id) do update set public = true;

