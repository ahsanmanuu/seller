-- 027_testimonials_realtime_bridge_and_seed.sql
-- Idempotent migration ensuring:
--  1. public.testimonials table, indexes, RLS, trigger, and testimonial-avatars bucket exist
--  2. supabase_realtime publication includes both public.testimonials and public.customer_reviews
--  3. Existing real APPROVED buyer reviews from public.customer_reviews backfill into public.testimonials
--  4. Optional editable starter showcase rows (3 SELLER + 3 BUYER with portrait photos, ON CONFLICT DO NOTHING)
--     so the parent landing page displays both separate Seller & Buyer sections immediately.
--     SuperAdmin can edit, hide, or delete any of these rows from /admin/testimonials at any time.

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

create index if not exists idx_testimonials_public_landing
  on public.testimonials (author_type, featured_landing desc, rating desc, created_at desc)
  where status = 'PUBLISHED' and deleted_at is null;

create index if not exists idx_testimonials_store_buyer
  on public.testimonials (store_id, featured_storefront desc, rating desc, created_at desc)
  where author_type = 'BUYER' and status = 'PUBLISHED' and deleted_at is null;

create index if not exists idx_testimonials_admin_filter
  on public.testimonials (author_type, sentiment, status, created_at desc)
  where deleted_at is null;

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

alter table public.testimonials enable row level security;

drop policy if exists testimonials_public_read on public.testimonials;
create policy testimonials_public_read
  on public.testimonials
  for select
  using (status = 'PUBLISHED' and deleted_at is null);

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

drop policy if exists testimonial_avatars_public_read on storage.objects;
create policy testimonial_avatars_public_read
  on storage.objects
  for select
  using (bucket_id = 'testimonial-avatars');

-- Realtime publication for both testimonials and customer_reviews
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'testimonials'
    ) then
      alter publication supabase_realtime add table public.testimonials;
    end if;
    if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'customer_reviews') then
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'customer_reviews'
      ) then
        alter publication supabase_realtime add table public.customer_reviews;
      end if;
    end if;
  end if;
end $$;

-- Backfill real non-test APPROVED buyer reviews from public.customer_reviews into public.testimonials
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'customer_reviews') then
    insert into public.testimonials (
      id, store_id, store_name, author_type, author_name, author_email,
      author_location, author_role, product_id, rating, sentiment, title,
      statement, verified, status, featured_landing, featured_storefront, source, created_at, updated_at
    )
    select
      'tst_rev_' || r.id,
      coalesce(nullif(r.store_id, ''), 'artisancrafts'),
      coalesce(nullif(r.store_id, ''), 'Verified Store'),
      'BUYER',
      coalesce(nullif(r.customer_name, ''), 'Verified Buyer'),
      r.customer_email,
      'India',
      'Verified Buyer',
      r.product_id,
      greatest(1, least(5, coalesce(r.overall_rating, 5))),
      case when coalesce(r.overall_rating, 5) >= 4 then 'POSITIVE' when coalesce(r.overall_rating, 5) = 3 then 'NEUTRAL' else 'NEGATIVE' end,
      coalesce(r.title, ''),
      coalesce(nullif(r.comment, ''), coalesce(r.title, 'Great purchase experience!')),
      coalesce(r.verified_purchase, true),
      'PUBLISHED',
      (coalesce(r.overall_rating, 5) >= 4),
      (coalesce(r.overall_rating, 5) >= 4),
      'CUSTOMER_REVIEWS',
      coalesce(r.created_at, now()),
      coalesce(r.created_at, now())
    from public.customer_reviews r
    where upper(coalesce(r.status, 'APPROVED')) in ('APPROVED', 'PUBLISHED')
      and coalesce(r.store_id, '') !~* '^(fb_iso|fb_rem|fb_exp|test_|vitest|ord_test|support_exp)'
      and coalesce(r.customer_name, '') !~* '^=CMD'
      and length(trim(coalesce(r.comment, r.title, ''))) >= 8
    on conflict (id) do nothing;
  end if;
end $$;

-- Editable starter showcase rows (3 SELLER + 3 BUYER with portrait photos)
insert into public.testimonials (
  id, store_id, store_name, author_type, author_name, author_location, author_role,
  author_avatar_url, rating, sentiment, title, statement, verified, status,
  featured_landing, featured_storefront, source
)
values
  (
    'tst_showcase_seller_01',
    'platform',
    'Jaipur Heritage Looms',
    'SELLER',
    'Priya Sharma',
    'Jaipur, Rajasthan',
    'Founder & Master Weaver',
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=240&q=80',
    5,
    'POSITIVE',
    '0% commission doubled our take-home margin',
    'Moving our handloom sarees to SellerHub let us publish a custom storefront in minutes, automate GST invoices, and keep 100% of our profit on every order.',
    true, 'PUBLISHED', true, false, 'PLATFORM_SHOWCASE'
  ),
  (
    'tst_showcase_seller_02',
    'platform',
    'Moradabad Brass Atelier',
    'SELLER',
    'Arjun Verma',
    'Moradabad, Uttar Pradesh',
    'Store Owner',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
    5,
    'POSITIVE',
    'Direct WhatsApp & courier routing cut RTO by half',
    'Our fragile brass idols now ship with COD verification and live Shiprocket/Delhivery rate comparison. Repeat festive orders jumped 3x this season.',
    true, 'PUBLISHED', true, false, 'PLATFORM_SHOWCASE'
  ),
  (
    'tst_showcase_seller_03',
    'platform',
    'Kochi Spice & Craft Co.',
    'SELLER',
    'Meera Nair',
    'Kochi, Kerala',
    'Co-Founder',
    'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=240&q=80',
    5,
    'POSITIVE',
    'Live builder & instant UPI payouts feel effortless',
    'I edit banners and import products straight from my phone, and everything syncs silently to our live store with zero developer dependency.',
    true, 'PUBLISHED', true, false, 'PLATFORM_SHOWCASE'
  ),
  (
    'tst_showcase_buyer_01',
    'artisancrafts',
    'ArtisanCrafts by Priya',
    'BUYER',
    'Rohan Mehta',
    'Pune, Maharashtra',
    'Verified Buyer',
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80',
    5,
    'POSITIVE',
    'Authentic finish and insured 48-hour delivery',
    'Ordered a pure brass urli and festive diya set directly from the maker. Packaging was bulletproof, invoice came instantly, and the quality exceeded photos.',
    true, 'PUBLISHED', true, true, 'PLATFORM_SHOWCASE'
  ),
  (
    'tst_showcase_buyer_02',
    'artisancrafts',
    'Varanasi Weavers Guild',
    'BUYER',
    'Ananya Iyer',
    'Bengaluru, Karnataka',
    'Verified Buyer',
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80',
    5,
    'POSITIVE',
    'Transparent pricing straight from real artisans',
    'Knowing my Banarasi silk saree came directly from the weaving guild with GI verification and hassle-free checkout made the entire experience memorable.',
    true, 'PUBLISHED', true, true, 'PLATFORM_SHOWCASE'
  ),
  (
    'tst_showcase_buyer_03',
    'artisancrafts',
    'Jaipur Pottery Studio',
    'BUYER',
    'Kabir Malhotra',
    'New Delhi, Delhi',
    'Verified Buyer',
    'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=240&q=80',
    5,
    'POSITIVE',
    'Fast tracking updates & responsive merchant support',
    'Received live WhatsApp order tracking and a personal care guide from the seller. Zero middleman markup and spotless ceramics delivered on time.',
    true, 'PUBLISHED', true, true, 'PLATFORM_SHOWCASE'
  )
on conflict (id) do nothing;
