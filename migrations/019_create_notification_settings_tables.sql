-- 019_create_notification_settings_tables.sql
-- Creates dedicated Supabase tables for notification settings management.
-- Idempotent: uses CREATE TABLE IF NOT EXISTS.

-- notification_settings
create table if not exists public.notification_settings (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  channels jsonb not null default '{}'::jsonb,
  events jsonb not null default '{}'::jsonb,
  smtp jsonb not null default '{}'::jsonb,
  api_mcp jsonb not null default '{}'::jsonb,
  auto_sync_published boolean not null default true,
  synced_published_slugs jsonb not null default '[]'::jsonb,
  stats jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id)
);

create index if not exists idx_notification_settings_store_id on public.notification_settings(store_id);

alter table public.notification_settings enable row level security;
drop policy if exists "notification_settings scoped to store" on public.notification_settings;
create policy "notification_settings scoped to store" on public.notification_settings
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- notification_templates
create table if not exists public.notification_templates (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  event_id text not null,
  label text not null default '',
  enabled boolean not null default true,
  whatsapp_format text not null default 'TEXT' check (whatsapp_format in ('TEXT','INTERACTIVE_BUTTONS','MEDIA_HEADER')),
  whatsapp_template text not null default '',
  email_format text not null default 'HTML_BRANDED' check (email_format in ('HTML_BRANDED','PLAIN_TEXT','INVOICE_CARD')),
  email_subject text not null default '',
  email_body text not null default '',
  sms_template text not null default '',
  header_image_url text,
  is_custom boolean not null default true,
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, event_id)
);

create index if not exists idx_notification_templates_store_id on public.notification_templates(store_id);
create index if not exists idx_notification_templates_event_id on public.notification_templates(event_id);

alter table public.notification_templates enable row level security;
drop policy if exists "notification_templates scoped to store" on public.notification_templates;
create policy "notification_templates scoped to store" on public.notification_templates
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- notification_alerts
create table if not exists public.notification_alerts (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  alert_id text not null,
  source text not null default 'SYSTEM' check (source in ('ORDER','BUYER','BUILDER','ADMIN','SYSTEM')),
  severity text not null default 'INFO' check (severity in ('INFO','SUCCESS','WARN','CRITICAL')),
  title text not null default '',
  message text not null default '',
  read boolean not null default false,
  action_url text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, alert_id)
);

-- Service-role full-access policies + Realtime publication (idempotent)
drop policy if exists "Service manages notification_settings" on public.notification_settings;
create policy "Service manages notification_settings" on public.notification_settings
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages notification_templates" on public.notification_templates;
create policy "Service manages notification_templates" on public.notification_templates
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages notification_alerts" on public.notification_alerts;
create policy "Service manages notification_alerts" on public.notification_alerts
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- Admin & system order notification log table (matches /api/admin/orders/notify)
create table if not exists public.store_notifications (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  source text not null default 'ADMIN_ORDER_REMINDER',
  severity text not null default 'INFO',
  title text not null default '',
  message text not null default '',
  created_at timestamptz not null default timezone('utc'::text, now())
);
create index if not exists idx_store_notifications_store_id on public.store_notifications(store_id);
alter table public.store_notifications enable row level security;
drop policy if exists "Service manages store_notifications" on public.store_notifications;
create policy "Service manages store_notifications" on public.store_notifications
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

do $$ begin alter publication supabase_realtime add table public.notification_settings; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.notification_templates; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.notification_alerts; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.store_notifications; exception when duplicate_object then null; end $$;

create index if not exists idx_notification_alerts_store_id on public.notification_alerts(store_id);
create index if not exists idx_notification_alerts_read on public.notification_alerts(read);
create index if not exists idx_notification_alerts_created_at on public.notification_alerts(created_at);

alter table public.notification_alerts enable row level security;
drop policy if exists "notification_alerts scoped to store" on public.notification_alerts;
create policy "notification_alerts scoped to store" on public.notification_alerts
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );