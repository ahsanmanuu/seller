-- 016_create_social_media_tables.sql
-- Creates dedicated Supabase tables for social media studio data:
-- social_media_accounts, social_media_posts, social_media_messages,
-- social_media_assets, social_media_post_comments
-- Idempotent: uses CREATE TABLE IF NOT EXISTS.

-- =========================================================
-- social_media_accounts
-- =========================================================
create table if not exists public.social_media_accounts (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  platform text not null check (platform in ('whatsapp','facebook','instagram','youtube','google_business')),
  name text not null default '',
  mode text not null default 'INDIVIDUAL' check (mode in ('INDIVIDUAL','API_MCP')),
  connected boolean not null default false,
  handle_or_url text not null default '',
  account_id text not null default '',
  access_token_masked text,
  has_token boolean not null default false,
  mcp_endpoint text not null default '',
  follower_count integer not null default 0,
  home_url text not null default '',
  signup_url text not null default '',
  docs_url text not null default '',
  last_synced_at timestamptz,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  unique (store_id, platform)
);

create index if not exists idx_social_media_accounts_store_id on public.social_media_accounts(store_id);
create index if not exists idx_social_media_accounts_platform on public.social_media_accounts(platform);

alter table public.social_media_accounts enable row level security;
drop policy if exists "social_media_accounts scoped to store" on public.social_media_accounts;
create policy "social_media_accounts scoped to store" on public.social_media_accounts
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- social_media_posts
-- =========================================================
create table if not exists public.social_media_posts (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  post_id text not null,
  platform text not null check (platform in ('whatsapp','facebook','instagram','youtube','google_business')),
  media_type text check (media_type in ('PHOTO','VIDEO','TEXT','PRODUCT')),
  title text not null default '',
  caption text not null default '',
  media_url text,
  scheduled_for timestamptz,
  product_id text,
  product_title text,
  product_price_inr integer,
  purchase_link text,
  demand_score integer not null default 0,
  conversions_count integer not null default 0,
  revenue_inr integer not null default 0,
  ai_generated boolean not null default false,
  status text not null default 'PUBLISHED' check (status in ('PUBLISHED','SCHEDULED','DRAFT')),
  published_at timestamptz not null default timezone('utc'::text, now()),
  likes integer not null default 0,
  dislikes integer not null default 0,
  comments_count integer not null default 0,
  shares integer not null default 0,
  reach integer not null default 0,
  clicks integer not null default 0,
  engagement_rate_percent double precision not null default 0,
  trend_direction text not null default 'STEADY' check (trend_direction in ('RISING','STEADY','DECLINING')),
  viral_probability_score integer not null default 0,
  conversion_probability_score integer not null default 0,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  unique (store_id, post_id)
);

create index if not exists idx_social_media_posts_store_id on public.social_media_posts(store_id);
create index if not exists idx_social_media_posts_platform on public.social_media_posts(platform);
create index if not exists idx_social_media_posts_status on public.social_media_posts(status);
create index if not exists idx_social_media_posts_published_at on public.social_media_posts(published_at);

alter table public.social_media_posts enable row level security;
drop policy if exists "social_media_posts scoped to store" on public.social_media_posts;
create policy "social_media_posts scoped to store" on public.social_media_posts
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- social_media_messages
-- =========================================================
create table if not exists public.social_media_messages (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  message_id text not null,
  platform text not null check (platform in ('whatsapp','facebook','instagram','youtube','google_business')),
  sender_name text not null default '',
  sender_handle text not null default '',
  text text not null default '',
  reply_text text,
  status text not null default 'UNREAD' check (status in ('UNREAD','REPLIED')),
  received_at timestamptz not null default timezone('utc'::text, now()),
  read_at timestamptz,
  replied_at timestamptz,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  unique (store_id, message_id)
);

create index if not exists idx_social_media_messages_store_id on public.social_media_messages(store_id);
create index if not exists idx_social_media_messages_platform on public.social_media_messages(platform);
create index if not exists idx_social_media_messages_status on public.social_media_messages(status);
create index if not exists idx_social_media_messages_received_at on public.social_media_messages(received_at);

alter table public.social_media_messages enable row level security;
drop policy if exists "social_media_messages scoped to store" on public.social_media_messages;
create policy "social_media_messages scoped to store" on public.social_media_messages
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- social_media_assets
-- =========================================================
create table if not exists public.social_media_assets (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  asset_id text not null,
  url text not null,
  kind text not null default 'OTHER' check (kind in ('IMAGE','VIDEO','OTHER')),
  file_name text,
  mime_type text,
  uploaded_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, asset_id)
);

create index if not exists idx_social_media_assets_store_id on public.social_media_assets(store_id);

alter table public.social_media_assets enable row level security;
drop policy if exists "social_media_assets scoped to store" on public.social_media_assets;
create policy "social_media_assets scoped to store" on public.social_media_assets
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- social_media_post_comments
-- =========================================================
create table if not exists public.social_media_post_comments (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  post_id text not null,
  comment_id text not null,
  author text not null default '',
  text text not null default '',
  sentiment text not null default 'NEUTRAL' check (sentiment in ('POSITIVE','NEUTRAL','QUESTION')),
  reply_text text,
  replied_at timestamptz,
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, comment_id)
);

create index if not exists idx_social_media_post_comments_store_id on public.social_media_post_comments(store_id);
create index if not exists idx_social_media_post_comments_post_id on public.social_media_post_comments(post_id);

alter table public.social_media_post_comments enable row level security;
drop policy if exists "social_media_post_comments scoped to store" on public.social_media_post_comments;
create policy "social_media_post_comments scoped to store" on public.social_media_post_comments
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- Service-role full-access policies + Realtime publication (idempotent)
drop policy if exists "Service manages social_media_accounts" on public.social_media_accounts;
create policy "Service manages social_media_accounts" on public.social_media_accounts
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages social_media_posts" on public.social_media_posts;
create policy "Service manages social_media_posts" on public.social_media_posts
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages social_media_messages" on public.social_media_messages;
create policy "Service manages social_media_messages" on public.social_media_messages
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages social_media_assets" on public.social_media_assets;
create policy "Service manages social_media_assets" on public.social_media_assets
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages social_media_post_comments" on public.social_media_post_comments;
create policy "Service manages social_media_post_comments" on public.social_media_post_comments
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

do $$ begin alter publication supabase_realtime add table public.social_media_accounts; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.social_media_posts; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.social_media_messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.social_media_assets; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.social_media_post_comments; exception when duplicate_object then null; end $$;