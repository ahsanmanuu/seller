-- 026_ensure_products_storefront_sync.sql
-- Idempotent migration ensuring public.products supports full multi-tenant storefront card rendering,
-- case-insensitive active-product public reads, fast store_id lookup indexes, and Supabase Realtime sync.

ALTER TABLE IF EXISTS public.products
  ADD COLUMN IF NOT EXISTS cover_image_url text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS video_aspect_ratio text DEFAULT '16:9',
  ADD COLUMN IF NOT EXISTS brand text,
  ADD COLUMN IF NOT EXISTS material text,
  ADD COLUMN IF NOT EXISTS dimensions text,
  ADD COLUMN IF NOT EXISTS weight text,
  ADD COLUMN IF NOT EXISTS origin text,
  ADD COLUMN IF NOT EXISTS warranty text,
  ADD COLUMN IF NOT EXISTS warranty_details text,
  ADD COLUMN IF NOT EXISTS return_policy text,
  ADD COLUMN IF NOT EXISTS dispatch_time text,
  ADD COLUMN IF NOT EXISTS delivery_time text,
  ADD COLUMN IF NOT EXISTS store_assured_tag text,
  ADD COLUMN IF NOT EXISTS is_cod_available boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS specifications jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS image_details jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS source_domain text,
  ADD COLUMN IF NOT EXISTS imported_from text,
  ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT timezone('utc'::text, now());

-- Fast lookup index for storefront /api/data/products?storeId=<slug>
CREATE INDEX IF NOT EXISTS idx_products_store_status_updated
  ON public.products (store_id, status, updated_at DESC);

-- Ensure public storefronts can read all active/published products (case-insensitive)
ALTER TABLE IF EXISTS public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "products_public_read_active" ON public.products;
CREATE POLICY "products_public_read_active" ON public.products
  FOR SELECT
  USING (
    UPPER(COALESCE(status, 'ACTIVE')) IN ('ACTIVE', 'PUBLISHED', 'IN_STOCK')
    OR public.is_store_member(store_id, 'viewer')
  );

-- Enable Supabase Realtime events for instant storefront product card updates
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'products'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
    END IF;
  END IF;
END $$;
