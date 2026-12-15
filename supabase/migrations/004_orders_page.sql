-- 004_orders_page.sql
-- Tables for Flow 8: Existing Orders Page Integration
-- Order notes, timeline events, and enhanced order detail queries

-- =========================================================
-- Order notes (seller-added notes on orders)
-- =========================================================
create table if not exists public.order_notes (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade,
  store_id uuid references public.stores(id) on delete cascade,
  author_id uuid references auth.users(id),
  author_name text not null,
  note text not null,
  is_internal boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- Order timeline events (auto-generated audit trail)
-- =========================================================
create table if not exists public.order_timeline_events (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade,
  store_id uuid references public.stores(id) on delete cascade,
  event text not null, -- order.created, order.paid, order.fulfilled, order.refunded, order.cancelled, note.added, shipment.created, etc.
  actor text,          -- who triggered the event
  metadata jsonb default '{}',
  created_at timestamptz default now()
);

-- =========================================================
-- indexes
-- =========================================================
create index if not exists idx_order_notes_order on public.order_notes(order_id);
create index if not exists idx_order_notes_store on public.order_notes(store_id);
create index if not exists idx_order_timeline_order on public.order_timeline_events(order_id);
create index if not exists idx_order_timeline_store on public.order_timeline_events(store_id);

-- =========================================================
-- row-level security
-- =========================================================
alter table public.order_notes enable row level security;
alter table public.order_timeline_events enable row level security;

create policy "order notes scoped to store" on public.order_notes
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );

create policy "order timeline scoped to store" on public.order_timeline_events
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );
