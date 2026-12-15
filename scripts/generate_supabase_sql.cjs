const fs = require('fs');

async function generate() {
  const { db } = await import('../dist/db/database.js');

  let sql = `-- =========================================================================
-- SELLERHUB SUPABASE PRODUCTION SCHEMA & SEED DATA
-- Project ID: mypbvymvbtbzqwjlytcn
-- Paste this entire file into: https://supabase.com/dashboard/project/mypbvymvbtbzqwjlytcn/sql/new
-- Click "RUN" to initialize tables, indexes, and seed records!
-- =========================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. STORES TABLE
create table if not exists public.stores (
  id text primary key,
  name text not null,
  slug text unique not null,
  owner_id uuid references auth.users(id) on delete set null,
  owner_email text,
  phone text,
  gst_number text,
  category text,
  theme_config jsonb default '{}'::jsonb,
  preferences jsonb default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. PRODUCTS TABLE
create table if not exists public.products (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  title text not null,
  sku text not null,
  base_price numeric(12, 2) not null,
  base_mrp numeric(12, 2),
  stock_quantity integer default 0 not null,
  low_stock_threshold integer default 5,
  category text,
  tags text[] default array[]::text[],
  images text[] default array[]::text[],
  video_url text,
  status text default 'ACTIVE',
  rto_count integer default 0,
  units_sold integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. ORDERS TABLE
create table if not exists public.orders (
  id text primary key,
  order_number text unique not null,
  store_id text references public.stores(id) on delete cascade not null,
  total_amount numeric(12, 2) not null,
  status text default 'PENDING' not null,
  payment_method text default 'UPI',
  payment_status text default 'PAID',
  customer_name text,
  customer_email text,
  customer_phone text,
  customer_city text,
  customer_state text,
  customer_pincode text,
  carrier text,
  awb_number text,
  sla_adherence text default 'ON_SCHEDULE',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. ORDER LINE ITEMS TABLE
create table if not exists public.order_items (
  id uuid primary key default uuid_generate_v4(),
  order_id text references public.orders(id) on delete cascade not null,
  product_id text,
  title text not null,
  quantity integer default 1 not null,
  unit_price numeric(12, 2) not null,
  total_price numeric(12, 2) not null
);

-- 5. CUSTOMERS TABLE
create table if not exists public.customers (
  id text primary key,
  store_id text references public.stores(id) on delete cascade not null,
  name text not null,
  email text,
  phone text,
  city text,
  total_spent numeric(12, 2) default 0,
  orders_count integer default 0,
  loyalty_tier text default 'BRONZE',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. INDEXES
create index if not exists idx_orders_store on public.orders(store_id);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_created on public.orders(created_at desc);
create index if not exists idx_products_store on public.products(store_id);
create index if not exists idx_products_stock on public.products(stock_quantity);

-- 7. RLS POLICIES (Allow Public Reading & Authenticated Management)
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.customers enable row level security;

create policy "Allow all read stores" on public.stores for select using (true);
create policy "Allow all write stores" on public.stores for all using (true);

create policy "Allow all read products" on public.products for select using (true);
create policy "Allow all write products" on public.products for all using (true);

create policy "Allow all read orders" on public.orders for select using (true);
create policy "Allow all write orders" on public.orders for all using (true);

create policy "Allow all read order_items" on public.order_items for select using (true);
create policy "Allow all write order_items" on public.order_items for all using (true);

create policy "Allow all read customers" on public.customers for select using (true);
create policy "Allow all write customers" on public.customers for all using (true);

-- =========================================================================
-- SEED DATA (Stores, Products, Orders, Customers)
-- =========================================================================
`;

  // Stores
  for (const s of db.stores) {
    const jsonTheme = JSON.stringify(s.themeConfig || {}).replace(/'/g, "''");
    const jsonPrefs = JSON.stringify(s.preferences || {}).replace(/'/g, "''");
    sql += `insert into public.stores (id, name, slug, owner_email, phone, gst_number, category, theme_config, preferences)
values ('${s.id}', '${s.name.replace(/'/g, "''")}', '${s.slug}', '${s.ownerEmail || 'support@' + s.slug + '.in'}', '${s.phone || ''}', '${s.gstNumber || ''}', '${s.category || ''}', '${jsonTheme}'::jsonb, '${jsonPrefs}'::jsonb)
on conflict (id) do nothing;\n`;
  }

  // Products
  for (const p of db.products) {
    const imagesArr = (p.images || []).map(img => `'${img.replace(/'/g, "''")}'`).join(',');
    const tagsArr = (p.tags || []).map(t => `'${t.replace(/'/g, "''")}'`).join(',');
    sql += `insert into public.products (id, store_id, title, sku, base_price, base_mrp, stock_quantity, low_stock_threshold, category, tags, images, video_url, status, rto_count, units_sold)
values ('${p.id}', '${p.storeId}', '${p.title.replace(/'/g, "''")}', '${p.sku}', ${p.basePrice || 0}, ${p.baseMrp || p.basePrice || 0}, ${p.stockQuantity || 0}, ${p.lowStockThreshold || 5}, '${(p.category || '').replace(/'/g, "''")}', array[${tagsArr}]::text[], array[${imagesArr}]::text[], '${p.videoUrl || ''}', '${p.status || 'ACTIVE'}', ${p.rtoCount || 0}, ${p.orderCount || 0})
on conflict (id) do nothing;\n`;
  }

  // Orders & Items
  for (const o of db.orders) {
    const cust = o.customer || {};
    const log = o.logistics || {};
    sql += `insert into public.orders (id, order_number, store_id, total_amount, status, payment_method, payment_status, customer_name, customer_email, customer_phone, customer_city, customer_state, customer_pincode, carrier, awb_number, sla_adherence, created_at)
values ('${o.id}', '${o.orderNumber}', '${o.storeId}', ${o.totalAmount || 0}, '${o.orderStatus || 'CONFIRMED'}', '${o.paymentMethod || 'UPI'}', '${o.paymentStatus || 'PAID'}', '${(cust.name || '').replace(/'/g, "''")}', '${cust.email || ''}', '${cust.phone || ''}', '${(cust.city || '').replace(/'/g, "''")}', '${(cust.state || '').replace(/'/g, "''")}', '${cust.pincode || ''}', '${log.carrier || ''}', '${log.awbNumber || ''}', '${log.slaAdherence || 'ON_SCHEDULE'}', '${o.createdAt}')
on conflict (id) do nothing;\n`;

    if (o.items && Array.isArray(o.items)) {
      for (const it of o.items) {
        sql += `insert into public.order_items (order_id, product_id, title, quantity, unit_price, total_price)
values ('${o.id}', '${it.productId || ''}', '${(it.title || '').replace(/'/g, "''")}', ${it.quantity || 1}, ${it.unitPrice || 0}, ${it.totalPrice || it.unitPrice || 0});\n`;
      }
    }
  }

  // Customers
  if (db.customers && Array.isArray(db.customers)) {
    for (const c of db.customers) {
      sql += `insert into public.customers (id, store_id, name, email, phone, city, total_spent, orders_count, loyalty_tier)
values ('${c.id}', '${c.storeId || 'store_artisan_01'}', '${(c.name || '').replace(/'/g, "''")}', '${c.email || ''}', '${c.phone || ''}', '${(c.city || '').replace(/'/g, "''")}', ${c.totalSpent || 0}, ${c.ordersCount || 0}, '${c.loyaltyTier || 'BRONZE'}')
on conflict (id) do nothing;\n`;
    }
  }

  fs.writeFileSync('scripts/supabase_schema.sql', sql);
  console.log(`Generated complete scripts/supabase_schema.sql (${sql.length} bytes)`);
}

generate().catch(console.error);

