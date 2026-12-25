-- 025: Multi-Tenant Realtime Testimonials Schema & Storage Bucket
-- Supports:
--  1. Parent Landing Page: top realtime SELLER + BUYER testimonials
--  2. Published & Future-Published Stores + Store Builder: BUYER-only testimonials scoped by store_id
--  3. Seller Dashboard & SuperAdmin Console: dynamic total, positive, negative, neutral, buyer, seller KPIs
--  4. Avatar/photo storage bucket with safe public read access
-- Note: store_id intentionally avoids an FK to stores(id) so slug-keyed multi-tenant writes always succeed.

create extension if not exists pgcrypto;

create table if not exists public.testimonials (
  id text primary key default ('tst_' || replace(gen_random_uuid()::text, '-', '')),
  store_id text not null default 'platform',
  store_name text,
  author_type text not null check (author_type in ('BUYER', 'SELLER')),
  author_name text not null,
  author_email text,
  author_phone text,
  author_location text,
  author_role text,
  author_avatar_url text,
  product_id text,
  product_title text,
  order_number text,
  rating integer not null default 5 check (rating between 1 and 5),
  sentiment text not null default 'POSITIVE' check (sentiment in ('POSITIVE', 'NEUTRAL', 'NEGATIVE')),
  title text,
  statement text not null,
  media_urls jsonb not null default '[]'::jsonb,
  verified boolean not null default false,
  status text not null default 'PUBLISHED' check (status in ('PUBLISHED', 'PENDING', 'HIDDEN', 'REJECTED')),
  featured_landing boolean not null default false,
  featured_storefront boolean not null default false,
  seller_reply text,
  seller_replied_at timestamptz,
  admin_note text,
  helpful_count integer not null default 0,
  source text not null default 'WEB',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- High-throughput multi-tenant & landing indexes
create index if not exists idx_testimonials_public_landing
  on public.testimonials (featured_landing desc, rating desc, created_at desc)
  where status = 'PUBLISHED' and deleted_at is null;

create index if not exists idx_testimonials_store_buyer
  on public.testimonials (store_id, featured_storefront desc, rating desc, created_at desc)
  where author_type = 'BUYER' and status = 'PUBLISHED' and deleted_at is null;

create index if not exists idx_testimonials_admin_filter
  on public.testimonials (author_type, sentiment, status, created_at desc)
  where deleted_at is null;

create index if not exists idx_testimonials_store_all
  on public.testimonials (store_id, created_at desc)
  where deleted_at is null;

-- Auto-update updated_at trigger
create or replace function public.set_testimonials_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_testimonials_updated_at on public.testimonials;
create trigger trg_testimonials_updated_at
  before update on public.testimonials
  for each row execute function public.set_testimonials_updated_at();

-- Row Level Security (service role bypasses; public reads only published non-deleted rows)
alter table public.testimonials enable row level security;

drop policy if exists testimonials_public_read on public.testimonials;
create policy testimonials_public_read
  on public.testimonials
  for select
  using (status = 'PUBLISHED' and deleted_at is null);

-- Supabase Storage bucket for testimonial avatars & photos (public read, 2MB image limit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'testimonial-avatars',
  'testimonial-avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage public read policy
drop policy if exists testimonial_avatars_public_read on storage.objects;
create policy testimonial_avatars_public_read
  on storage.objects
  for select
  using (bucket_id = 'testimonial-avatars');

-- Enable realtime publication if available
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.testimonials;
    exception when duplicate_object then
      null;
    end;
  end if;
end $$;
