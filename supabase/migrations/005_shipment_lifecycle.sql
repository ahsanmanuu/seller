-- 005_shipment_lifecycle.sql
-- Tables for Flow 9: Logistics / Shipment Lifecycle
-- Shipment states: created, label_generated, in_transit, out_for_delivery, delivered, exception, returned

-- =========================================================
-- Carriers
-- =========================================================
create table if not exists public.carriers (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  name text not null,                 -- e.g. 'Shiprocket', 'Delhivery', 'FedEx', 'Blue Dart'
  service_name text,                  -- e.g. 'Standard', 'Express', 'Same Day'
  api_key text,                       -- carrier API key
  api_secret text,                    -- carrier API secret
  webhook_url text,                   -- carrier webhook callback URL
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- Shipments
-- =========================================================
create table if not exists public.shipments (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  carrier_id uuid references public.carriers(id),
  tracking_number text unique,
  status text default 'created',      -- created, label_generated, in_transit, out_for_delivery, delivered, exception, returned
  label_url text,                     -- shipping label URL
  label_data jsonb default '{}',      -- label metadata (barcode, qr, etc)
  shipping_address jsonb default '{}',
  shipping_cost numeric(12,2) default 0,
  estimated_delivery timestamptz,
  delivered_at timestamptz,
  exception_reason text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- Shipment Items (one shipment can have multiple items)
-- =========================================================
create table if not exists public.shipment_items (
  id uuid primary key default uuid_generate_v4(),
  shipment_id uuid references public.shipments(id) on delete cascade,
  order_item_id uuid references public.order_items(id),
  product_id uuid references public.products(id),
  variant_id uuid references public.product_variants(id),
  title text not null,
  sku text,
  quantity integer not null default 1,
  created_at timestamptz default now()
);

-- =========================================================
-- Shipment Tracking Events (carrier webhook history)
-- =========================================================
create table if not exists public.shipment_tracking_events (
  id uuid primary key default uuid_generate_v4(),
  shipment_id uuid references public.shipments(id) on delete cascade,
  status text not null,               -- same status enum as shipments
  location text,
  description text,
  event_time timestamptz default now(),
  raw_payload jsonb default '{}',
  created_at timestamptz default now()
);

-- =========================================================
-- indexes
-- =========================================================
create index if not exists idx_carriers_store on public.carriers(store_id);
create index if not exists idx_shipments_store on public.shipments(store_id);
create index if not exists idx_shipments_order on public.shipments(order_id);
create index if not exists idx_shipments_status on public.shipments(status);
create index if not exists idx_shipments_tracking on public.shipments(tracking_number);
create index if not exists idx_shipment_items_shipment on public.shipment_items(shipment_id);
create index if not exists idx_shipment_tracking_events_shipment on public.shipment_tracking_events(shipment_id);

-- =========================================================
-- row-level security
-- =========================================================
alter table public.carriers enable row level security;
alter table public.shipments enable row level security;
alter table public.shipment_items enable row level security;
alter table public.shipment_tracking_events enable row level security;

create policy "carriers scoped to store" on public.carriers
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "shipments scoped to store" on public.shipments
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "shipment items scoped to store" on public.shipment_items
  for all using (
    shipment_id in (select id from public.shipments where store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    ))
  );

create policy "shipment tracking events scoped to store" on public.shipment_tracking_events
  for all using (
    shipment_id in (select id from public.shipments where store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    ))
  );
