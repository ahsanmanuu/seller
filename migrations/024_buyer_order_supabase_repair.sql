-- 024: Buyer/order Supabase persistence repair
-- Fixes buyers/orders failing to save to their respective seller store:
--  1. buyer_accounts had no store_id column, so PostgREST rejected the
--     entire upsert row (buyer only survived via the customers mirror).
--  2. orders lacked fulfillment_status/updated_at columns written by the
--     order update path, silently no-opping remote status changes.
--  3. store_id FKs to stores(id) reject slug-keyed writes for every store
--     whose public.stores.id is not the slug (app code keys most tables by
--     slug). Tenant isolation is enforced in app code by store_id scoping,
--     so drop those FKs for the buyer/order-facing tables.

alter table if exists public.buyer_accounts add column if not exists store_id text;
alter table if exists public.buyer_accounts add column if not exists language text;
alter table if exists public.buyer_accounts add column if not exists gstin text;
create index if not exists idx_buyer_accounts_store on public.buyer_accounts(store_id);

alter table if exists public.orders add column if not exists fulfillment_status text;
alter table if exists public.orders add column if not exists updated_at timestamptz not null default now();

do $$
declare r record;
begin
  for r in
    select con.conname as conname, rel.relname as tbl
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_class frel on frel.oid = con.confrelid
    where con.contype = 'f'
      and frel.relname = 'stores'
      and rel.relname in ('orders', 'customers', 'customer_addresses', 'customer_wallets')
  loop
    execute format('alter table public.%I drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;
