-- 018_create_logistics_aggregator_tables.sql
-- Creates dedicated Supabase tables for logistics aggregator management.
-- Idempotent: uses CREATE TABLE IF NOT EXISTS.

-- logistics_aggregators
create table if not exists public.logistics_aggregators (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  aggregator_id text not null,
  name text not null default '',
  short_code text not null default '',
  category text not null default 'AGGREGATOR' check (category in ('AGGREGATOR','COURIER','HYPERLOCAL','INTERNATIONAL')),
  protocol text not null default 'HYBRID_MCP_API' check (protocol in ('HYBRID_MCP_API','REST_API','MCP_SERVER')),
  enabled boolean not null default false,
  priority_rank integer not null default 0,
  avg_sla_days double precision not null default 2.0,
  rto_rate_percent integer not null default 0,
  base_rate_inr integer not null default 0,
  serviceable_pincodes_label text not null default '',
  api_base_url text not null default '',
  mcp_endpoint text not null default '',
  webhook_url text not null default '',
  home_url text not null default '',
  signup_url text not null default '',
  account_email text,
  api_key_masked text,
  api_secret_masked text,
  connection_status text not null default 'DISCONNECTED' check (connection_status in ('CONNECTED','SANDBOX','DISCONNECTED')),
  last_tested_at timestamptz,
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, aggregator_id)
);

create index if not exists idx_logistics_aggregators_store_id on public.logistics_aggregators(store_id);
create index if not exists idx_logistics_aggregators_category on public.logistics_aggregators(category);
create index if not exists idx_logistics_aggregators_enabled on public.logistics_aggregators(enabled);

alter table public.logistics_aggregators enable row level security;
drop policy if exists "logistics_aggregators scoped to store" on public.logistics_aggregators;
create policy "logistics_aggregators scoped to store" on public.logistics_aggregators
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- logistics_routing
create table if not exists public.logistics_routing (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null unique,
  sla_allocation text not null default 'auto_least_cost',
  require_cod_otp boolean not null default true,
  block_high_rto_pincodes boolean not null default true,
  auto_pre_shipment_verify boolean not null default true,
  free_shipping_threshold integer not null default 999,
  default_shipping_fee integer not null default 70,
  mcp_auto_dispatch_enabled boolean not null default true,
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_logistics_routing_store_id on public.logistics_routing(store_id);

alter table public.logistics_routing enable row level security;
drop policy if exists "logistics_routing scoped to store" on public.logistics_routing;
create policy "logistics_routing scoped to store" on public.logistics_routing
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- logistics_shipments
create table if not exists public.logistics_shipments (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  shipment_id text not null,
  order_id text not null,
  tracking_number text,
  carrier_name text not null default '',
  carrier_short_code text,
  status text not null default 'created' check (status in ('created','label_generated','in_transit','out_for_delivery','delivered','exception','returned')),
  origin_pincode text,
  dest_pincode text,
  weight_grams integer,
  cod boolean not null default false,
  shipping_fee_inr integer not null default 0,
  estimated_eta_days integer,
  awb_number text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, shipment_id)
);

create index if not exists idx_logistics_shipments_store_id on public.logistics_shipments(store_id);
create index if not exists idx_logistics_shipments_status on public.logistics_shipments(status);
create index if not exists idx_logistics_shipments_carrier on public.logistics_shipments(carrier_short_code);
create index if not exists idx_logistics_shipments_order_id on public.logistics_shipments(order_id);

alter table public.logistics_shipments enable row level security;
drop policy if exists "logistics_shipments scoped to store" on public.logistics_shipments;
create policy "logistics_shipments scoped to store" on public.logistics_shipments
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- logistics_shipping_zones
create table if not exists public.logistics_shipping_zones (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  zone_id text not null,
  zone_name text not null default '',
  pincode_start text not null default '',
  pincode_end text not null default '',
  rate_inr integer not null default 0,
  delivery_days integer not null default 3,
  is_active boolean not null default true,
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (store_id, zone_id)
);

create index if not exists idx_logistics_shipping_zones_store_id on public.logistics_shipping_zones(store_id);
create index if not exists idx_logistics_shipping_zones_pincode on public.logistics_shipping_zones(pincode_start, pincode_end);

alter table public.logistics_shipping_zones enable row level security;
drop policy if exists "logistics_shipping_zones scoped to store" on public.logistics_shipping_zones;
create policy "logistics_shipping_zones scoped to store" on public.logistics_shipping_zones
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- logistics_fulfillment_exceptions
create table if not exists public.logistics_fulfillment_exceptions (
  id uuid primary key default uuid_generate_v4(),
  store_id text not null,
  exception_id text not null,
  shipment_id text not null,
  order_id text not null,
  exception_type text not null default '',
  reason text not null default '',
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default timezone('utc'::text, now()),
  resolved_at timestamptz,
  unique (store_id, exception_id)
);

create index if not exists idx_logistics_fulfillment_exceptions_store_id on public.logistics_fulfillment_exceptions(store_id);
create index if not exists idx_logistics_fulfillment_exceptions_status on public.logistics_fulfillment_exceptions(status);

alter table public.logistics_fulfillment_exceptions enable row level security;
drop policy if exists "logistics_fulfillment_exceptions scoped to store" on public.logistics_fulfillment_exceptions;
create policy "logistics_fulfillment_exceptions scoped to store" on public.logistics_fulfillment_exceptions
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

-- Service-role full-access policies + Realtime publication (idempotent)
drop policy if exists "Service manages logistics_aggregators" on public.logistics_aggregators;
create policy "Service manages logistics_aggregators" on public.logistics_aggregators
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages logistics_routing" on public.logistics_routing;
create policy "Service manages logistics_routing" on public.logistics_routing
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages logistics_shipments" on public.logistics_shipments;
create policy "Service manages logistics_shipments" on public.logistics_shipments
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages logistics_shipping_zones" on public.logistics_shipping_zones;
create policy "Service manages logistics_shipping_zones" on public.logistics_shipping_zones
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "Service manages logistics_fulfillment_exceptions" on public.logistics_fulfillment_exceptions;
create policy "Service manages logistics_fulfillment_exceptions" on public.logistics_fulfillment_exceptions
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

do $$ begin alter publication supabase_realtime add table public.logistics_aggregators; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.logistics_routing; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.logistics_shipments; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.logistics_shipping_zones; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.logistics_fulfillment_exceptions; exception when duplicate_object then null; end $$;