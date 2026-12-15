-- 003_order_lifecycle.sql
-- Tables and columns for Flow 7: Order Lifecycle
-- Order states: pending, paid, partially_fulfilled, fulfilled, partially_refunded, refunded, cancelled

-- =========================================================
-- Order financial and fulfillment columns (add to orders)
-- =========================================================
alter table public.orders add column if not exists subtotal numeric(12,2) default 0;
alter table public.orders add column if not exists tax numeric(12,2) default 0;
alter table public.orders add column if not exists shipping numeric(12,2) default 0;
alter table public.orders add column if not exists discount numeric(12,2) default 0;
alter table public.orders add column if not exists payment_status text default 'pending'; -- pending, paid, partially_paid, refunded, failed
alter table public.orders add column if not exists fulfillment_status text default 'pending'; -- pending, partially_fulfilled, fulfilled
alter table public.orders add column if not exists cancelled_at timestamptz;
alter table public.orders add column if not exists cancelled_reason text;

-- =========================================================
-- Order items (line items with fulfillment tracking)
-- =========================================================
create table if not exists public.order_items (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade,
  product_id uuid references public.products(id),
  variant_id uuid references public.product_variants(id),
  title text not null,
  sku text,
  quantity integer not null default 1,
  unit_price numeric(12,2) default 0,
  total_price numeric(12,2) default 0,
  quantity_fulfilled integer default 0,
  quantity_refunded integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- =========================================================
-- Refunds
-- =========================================================
create table if not exists public.refunds (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade,
  transaction_id uuid references public.transactions(id),
  amount numeric(12,2) not null,
  reason text,
  restock boolean default false,
  status text default 'pending', -- pending, approved, rejected, completed
  created_at timestamptz default now(),
  processed_at timestamptz
);

-- =========================================================
-- Notifications (customer notifications for fulfillment/refund)
-- =========================================================
create table if not exists public.notifications (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade,
  customer_email text,
  type text not null, -- order_paid, order_fulfilled, order_refunded, order_cancelled, shipment_tracking
  subject text,
  message text,
  status text default 'pending', -- pending, sent, failed
  created_at timestamptz default now(),
  sent_at timestamptz
);

-- =========================================================
-- indexes
-- =========================================================
create index if not exists idx_orders_payment_status on public.orders(payment_status);
create index if not exists idx_orders_fulfillment_status on public.orders(fulfillment_status);
create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_refunds_order on public.refunds(order_id);
create index if not exists idx_notifications_store on public.notifications(store_id);

-- =========================================================
-- row-level security
-- =========================================================
alter table public.order_items enable row level security;
alter table public.refunds enable row level security;
alter table public.notifications enable row level security;

create policy "order items scoped to store" on public.order_items
  for all using (
    order_id in (select id from public.orders where store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    ))
  );

create policy "refunds scoped to store" on public.refunds
  for all using (
    order_id in (select id from public.orders where store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    ))
  );

create policy "notifications scoped to store" on public.notifications
  for all using (
    store_id in (
      select id from public.stores where owner_id = auth.uid()
      union
      select store_id from public.store_members where user_id = auth.uid() and is_active
    )
  );
