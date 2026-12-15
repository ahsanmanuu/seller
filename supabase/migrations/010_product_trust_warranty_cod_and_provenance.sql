-- 010_product_trust_warranty_cod_and_provenance.sql
-- Enriches public.products with trust badges, return policies, warranty, COD, dispatch/delivery estimates,
-- store assured status, and materials & craft provenance metadata.

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_cod_available boolean DEFAULT true;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS warranty text DEFAULT '1-Year Artisan Craftsmanship Warranty';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS return_policy text DEFAULT '7-Day Hassle-Free Returns & Replacements';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS dispatch_time text DEFAULT 'Dispatches in 24–48 hrs';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS delivery_time text DEFAULT 'Free Express Delivery in 3–5 Business Days';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS store_assured_tag text DEFAULT 'Artisan Assured • 100% Authentic Handcrafted';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS material text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS craft_technique text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS origin text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS gi_tag_status text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS artisan_guild text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS care_instructions text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS material_icon text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS certified_purity text;

CREATE INDEX IF NOT EXISTS idx_products_cod ON public.products(is_cod_available);
CREATE INDEX IF NOT EXISTS idx_products_material ON public.products(material);

