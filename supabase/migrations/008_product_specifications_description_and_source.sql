-- 008_product_specifications_description_and_source.sql
-- Enriches public.products with descriptions, specifications, photos gallery, pricing, source URL/domain, and attributes.

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS specifications jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cost_price numeric(12, 2);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS margin_percent numeric(5, 2);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS hsn_code text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS gst_rate numeric(5, 2);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS source_domain text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS variants jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS image_details jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS weight_grams numeric(10, 2);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS dimensions_cm jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT timezone('utc'::text, now());

-- Create GIN index on specifications and tags for fast attribute and search filtering
CREATE INDEX IF NOT EXISTS idx_products_specifications ON public.products USING gin(specifications);
CREATE INDEX IF NOT EXISTS idx_products_source_domain ON public.products(source_domain);
CREATE INDEX IF NOT EXISTS idx_products_hsn ON public.products(hsn_code);

