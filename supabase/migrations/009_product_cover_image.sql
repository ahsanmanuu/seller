-- 009_product_cover_image.sql
-- Adds cover_image_url and index to public.products table
-- Enables seller to set a default primary cover photo that displays as the default showcase card image in published stores.

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cover_image_url text;
CREATE INDEX IF NOT EXISTS idx_products_cover_image ON public.products(cover_image_url);

