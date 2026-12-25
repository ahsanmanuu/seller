-- =============================================================================
-- Reusable Data-Only Reset Script (Preserves ALL schemas, tables, indexes,
-- RLS policies, functions, realtime publications, storage buckets & SuperAdmin)
-- Deletes: all stores, sellers, seller_credentials_vault, buyers, products,
--          orders, invoices, manifests, logistics, assets, plans, promos,
--          memberships, reviews, testimonials, tickets, warranties, wallets,
--          leads, notifications, offers, social media, blueprints, etc.
-- NOTE: Run Supabase Storage object deletion via the Storage API / Dashboard
--       (never raw DELETE FROM storage.objects).
-- =============================================================================

DO $$
DECLARE
  tbl text;
  skip_tables text[] := ARRAY[
    'admin_accounts',
    'admin_auth_audit',
    'schema_migrations',
    '_prisma_migrations',
    'spatial_ref_sys'
  ];
  target_tables text[] := ARRAY[]::text[];
BEGIN
  FOR tbl IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND NOT (tablename = ANY(skip_tables))
    ORDER BY tablename
  LOOP
    target_tables := array_append(target_tables, format('public.%I', tbl));
  END LOOP;

  IF array_length(target_tables, 1) > 0 THEN
    EXECUTE 'TRUNCATE TABLE ' || array_to_string(target_tables, ', ') || ' RESTART IDENTITY CASCADE';
    RAISE NOTICE 'Truncated % tables in public schema (preserved admin_accounts & admin_auth_audit).', array_length(target_tables, 1);
  END IF;
END $$;
