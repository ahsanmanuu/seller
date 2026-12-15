-- =========================================================================
-- SellerHub RLS launch gate (read-only)
-- Usage: psql "$DATABASE_URL" -f scripts/verify_rls.sql
-- Requires migrations/006_hardening_and_launch_readiness.sql.
-- Empty issue result = PASS. Any row = treat as a launch blocker.
-- =========================================================================

BEGIN;
SET LOCAL statement_timeout = '30s';

\echo '== Critical tables: RLS / policy issues =='
SELECT table_name, issue, details
FROM public.verify_rls_hardening();

\echo '== Storage buckets (images/assets public, order-documents private) =='
SELECT bucket_id, public
FROM storage.buckets
WHERE bucket_id IN ('product-images', 'store-assets', 'order-documents')
ORDER BY bucket_id;

\echo '== Storage object policies =='
SELECT policyname, cmd
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND (
    policyname ILIKE '%product-images%'
    OR policyname ILIKE '%store-assets%'
    OR policyname ILIKE '%order-documents%'
  )
ORDER BY policyname;

\echo '== Tables missing RLS entirely (must be empty) =='
SELECT schemaname, tablename
FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity IS FALSE
ORDER BY tablename;

ROLLBACK;
