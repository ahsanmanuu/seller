-- 017_create_lead_generation_tables.sql
-- Creates dedicated Supabase tables for AI Lead Generation & Competitor Intelligence:
-- lead_generation_leads, lead_generation_competitors,
-- lead_generation_messages, lead_generation_questions,
-- lead_generation_attachments
-- Idempotent: uses CREATE TABLE IF NOT EXISTS.

-- =========================================================
-- lead_generation_leads
-- =========================================================
create table if not exists public.lead_generation_leads (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  lead_id text not null,
  name text not null default '',
  phone text not null default '',
  email text not null default '',
  source text not null default 'STOREFRONT_FORM' check (source in ('WHATSAPP','INSTAGRAM','FACEBOOK','GOOGLE_BUSINESS','STOREFRONT_FORM','AI_AGENT')),
  status text not null default 'NEW' check (status in ('NEW','CONTACTED','QUALIFIED','PROPOSAL_SENT','CONVERTED','LOST')),
  potential_score integer not null default 0,
  estimated_value_inr integer not null default 0,
  product_interest text not null default '',
  scheduled_date text not null default '',
  scheduled_time text not null default '',
  reminder_at timestamptz,
  reminder_note text,
  last_message text not null default '',
  assigned_agent text not null default '',
  last_contacted_at timestamptz,
  notes text,
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, lead_id)
);

create index if not exists idx_lead_generation_leads_store_id on public.lead_generation_leads(store_id);
create index if not exists idx_lead_generation_leads_status on public.lead_generation_leads(status);
create index if not exists idx_lead_generation_leads_source on public.lead_generation_leads(source);
create index if not exists idx_lead_generation_leads_potential_score on public.lead_generation_leads(potential_score);
create index if not exists idx_lead_generation_leads_reminder_at on public.lead_generation_leads(reminder_at);

alter table public.lead_generation_leads enable row level security;
drop policy if exists "lead_generation_leads scoped to store" on public.lead_generation_leads;
create policy "lead_generation_leads scoped to store" on public.lead_generation_leads
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- lead_generation_competitors
-- =========================================================
create table if not exists public.lead_generation_competitors (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  competitor_id text not null,
  name text not null default '',
  website_or_handle text not null default '',
  category text not null default '',
  avg_price_diff_percent integer not null default 0,
  top_product text not null default '',
  strengths text not null default '',
  weaknesses text not null default '',
  opportunity_score integer not null default 0,
  last_checked_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, competitor_id)
);

create index if not exists idx_lead_generation_competitors_store_id on public.lead_generation_competitors(store_id);

alter table public.lead_generation_competitors enable row level security;
drop policy if exists "lead_generation_competitors scoped to store" on public.lead_generation_competitors;
create policy "lead_generation_competitors scoped to store" on public.lead_generation_competitors
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- lead_generation_messages
-- =========================================================
create table if not exists public.lead_generation_messages (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  lead_id text not null,
  message_id text not null,
  sender text not null check (sender in ('CUSTOMER','SELLER','AI_LEAD_AGENT')),
  text text not null default '',
  timestamp timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, message_id)
);

create index if not exists idx_lead_generation_messages_store_id on public.lead_generation_messages(store_id);
create index if not exists idx_lead_generation_messages_lead_id on public.lead_generation_messages(lead_id);

alter table public.lead_generation_messages enable row level security;
drop policy if exists "lead_generation_messages scoped to store" on public.lead_generation_messages;
create policy "lead_generation_messages scoped to store" on public.lead_generation_messages
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- lead_generation_questions
-- =========================================================
create table if not exists public.lead_generation_questions (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  lead_id text not null,
  question_id text not null,
  question text not null default '',
  answer text,
  answered_by text check (answered_by in ('SELLER','AI_LEAD_AGENT')),
  created_at timestamptz not null default timezone('utc'::text, now()),
  answered_at timestamptz,
  unique (store_id, question_id)
);

create index if not exists idx_lead_generation_questions_store_id on public.lead_generation_questions(store_id);
create index if not exists idx_lead_generation_questions_lead_id on public.lead_generation_questions(lead_id);

alter table public.lead_generation_questions enable row level security;
drop policy if exists "lead_generation_questions scoped to store" on public.lead_generation_questions;
create policy "lead_generation_questions scoped to store" on public.lead_generation_questions
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- lead_generation_attachments
-- =========================================================
create table if not exists public.lead_generation_attachments (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  lead_id text not null,
  attachment_id text not null,
  name text not null default '',
  url text not null,
  mime_type text,
  uploaded_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, attachment_id)
);

create index if not exists idx_lead_generation_attachments_store_id on public.lead_generation_attachments(store_id);
create index if not exists idx_lead_generation_attachments_lead_id on public.lead_generation_attachments(lead_id);

alter table public.lead_generation_attachments enable row level security;
drop policy if exists "lead_generation_attachments scoped to store" on public.lead_generation_attachments;
create policy "lead_generation_attachments scoped to store" on public.lead_generation_attachments
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- =========================================================
-- lead_generation_settings (per-store AI lead config)
-- =========================================================
create table if not exists public.lead_generation_settings (
  store_id text primary key,
  config jsonb not null default '{}'::jsonb,
  synced_published_slugs jsonb not null default '[]'::jsonb,
  revision integer not null default 0,
  updated_at timestamptz not null default timezone('utc'::text, now())
);
alter table public.lead_generation_settings enable row level security;
drop policy if exists "Service manages lead_generation_settings" on public.lead_generation_settings;
create policy "Service manages lead_generation_settings" on public.lead_generation_settings
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- Service-role full-access policies + Realtime publication (idempotent)
drop policy if exists "Service manages lead_generation_leads" on public.lead_generation_leads;
create policy "Service manages lead_generation_leads" on public.lead_generation_leads
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages lead_generation_competitors" on public.lead_generation_competitors;
create policy "Service manages lead_generation_competitors" on public.lead_generation_competitors
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages lead_generation_messages" on public.lead_generation_messages;
create policy "Service manages lead_generation_messages" on public.lead_generation_messages
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages lead_generation_questions" on public.lead_generation_questions;
create policy "Service manages lead_generation_questions" on public.lead_generation_questions
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages lead_generation_attachments" on public.lead_generation_attachments;
create policy "Service manages lead_generation_attachments" on public.lead_generation_attachments
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

do $$ begin alter publication supabase_realtime add table public.lead_generation_leads; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.lead_generation_competitors; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.lead_generation_messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.lead_generation_questions; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.lead_generation_attachments; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.lead_generation_settings; exception when duplicate_object then null; end $$;