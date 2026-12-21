-- 020_create_offer_settings_tables.sql
-- Creates dedicated Supabase tables for seller Offer Settings & Promo Campaigns.
-- Idempotent: uses CREATE TABLE IF NOT EXISTS.

-- offer_settings
create table if not exists public.offer_settings (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  festive_flash_sale_countdown boolean not null default true,
  festive_banner_text text not null default '',
  cart_recovery_discount_percent integer not null default 10 check (cart_recovery_discount_percent between 0 and 90),
  auto_apply_bogo boolean not null default false,
  default_bonus_points integer not null default 50 check (default_bonus_points >= 0),
  auto_remind_expiring_hours integer not null default 24 check (auto_remind_expiring_hours >= 1),
  channels jsonb not null default '{}'::jsonb,
  smtp jsonb not null default '{}'::jsonb,
  api_mcp jsonb not null default '{}'::jsonb,
  auto_sync_published boolean not null default true,
  synced_published_slugs jsonb not null default '[]'::jsonb,
  stats jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id)
);

create index if not exists idx_offer_settings_store_id on public.offer_settings(store_id);

alter table public.offer_settings enable row level security;
drop policy if exists "offer_settings scoped to store" on public.offer_settings;
create policy "offer_settings scoped to store" on public.offer_settings
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- offer_templates
create table if not exists public.offer_templates (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  event_id text not null,
  label text not null default '',
  enabled boolean not null default true,
  whatsapp_format text not null default 'TEXT' check (whatsapp_format in ('TEXT','INTERACTIVE_BUTTONS','MEDIA_HEADER')),
  whatsapp_template text not null default '',
  email_format text not null default 'HTML_BRANDED' check (email_format in ('HTML_BRANDED','COUPON_CARD','PLAIN_TEXT')),
  email_subject text not null default '',
  email_body text not null default '',
  sms_template text not null default '',
  header_image_url text,
  is_custom boolean not null default true,
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, event_id)
);

create index if not exists idx_offer_templates_store_id on public.offer_templates(store_id);
create index if not exists idx_offer_templates_event_id on public.offer_templates(event_id);

alter table public.offer_templates enable row level security;
drop policy if exists "offer_templates scoped to store" on public.offer_templates;
create policy "offer_templates scoped to store" on public.offer_templates
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- offer_promo_codes (admin platform promo codes, read-only for sellers)
create table if not exists public.offer_promo_codes (
  id uuid primary key default uuid_generate_v4(),
  code text not null unique,
  label text not null default '',
  discount_percent integer not null default 0 check (discount_percent between 0 and 100),
  min_order_inr integer not null default 0,
  expires_at timestamptz,
  usage_count integer not null default 0,
  is_active boolean not null default true,
  channel text not null default 'buyer_checkout' check (channel in ('buyer_checkout','seller_apply','both')),
  created_by text not null default 'superadmin',
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

-- Service-role full-access policies + Realtime publication (idempotent)
alter table public.offer_promo_codes enable row level security;

drop policy if exists "Service manages offer_settings" on public.offer_settings;
create policy "Service manages offer_settings" on public.offer_settings
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages offer_templates" on public.offer_templates;
create policy "Service manages offer_templates" on public.offer_templates
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages offer_promo_codes" on public.offer_promo_codes;
create policy "Service manages offer_promo_codes" on public.offer_promo_codes
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

do $$ begin alter publication supabase_realtime add table public.offer_settings; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.offer_templates; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.offer_promo_codes; exception when duplicate_object then null; end $$;