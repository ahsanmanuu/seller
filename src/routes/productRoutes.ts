import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/database.js';
import { Product } from '../db/schema.js';
import { emit } from '../hooks/registry.js';

export const productRoutes = Router();

/* -------------------- schemas -------------------- */
const variantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().optional(),
  name: z.string().optional(),
  price: z.number().nonnegative().optional(),
  stockQuantity: z.number().int().nonnegative().optional(),
  options: z.record(z.string(), z.string()).optional(),
});

const productSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, 'Title is required'),
  handle: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  collections: z.array(z.string()).optional(),
  media: z.array(z.string()).optional(),
  pricing: z.object({
    basePrice: z.number().nonnegative().optional(),
    salePrice: z.number().nonnegative().optional(),
  }).optional(),
  variants: z.array(variantSchema).optional(),
  inventory: z.number().int().nonnegative().optional(),
  seo: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
  }).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
});

/* -------------------- helpers -------------------- */
function slugify(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function uniqueHandle(db: any, handle: string): string {
  let final = handle;
  let i = 1;
  while (db.products.find((p: any) => p.handle === final)) {
    final = `${handle}-${i++}`;
  }
  return final;
}

function generateVariants(options: any = {}): any[] {
  const keys = Object.keys(options);
  if (!keys.length) return [];
  const values = keys.map((k) => options[k]);
  const combinations: any[] = [];
  function recurse(idx: number, current: any) {
    if (idx === keys.length) {
      combinations.push({ ...current, sku: `SKU-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` });
      return;
    }
    const key = keys[idx];
    for (const v of values[idx]) {
      recurse(idx + 1, { ...current, [key]: v });
    }
  }
  recurse(0, {});
  return combinations;
}

/* -------------------- Flow 4 routes -------------------- */

/**
 * GET /api/products
 * List products for active store (or all in dev).
 */
productRoutes.get('/api/products', (_req: Request, res: Response) => {
  res.json({ success: true, items: db.products || [], total: (db.products || []).length });
});

/**
 * POST /api/products
 * Create product with validation, slug/handle generation, SEO auto-gen, variants.
 */
productRoutes.post('/api/products', async (req: Request, res: Response) => {
  const { ok, error } = validateObject(productSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });

  const { title, handle: rawHandle, description, category, collections, media, pricing, variants, inventory, seo, status } = req.body;
  const handle = uniqueHandle(db, rawHandle || slugify(title));
  const seoTitle = seo?.title || title;
  const seoDesc = seo?.description || (description || '').slice(0, 160);

  const product = {
    id: `prod_${Date.now().toString(36)}`,
    handle,
    title,
    description,
    category,
    collections: collections || [],
    media: media || [],
    pricing: pricing || { basePrice: 0, salePrice: null },
    variants: variants?.length ? variants : generateVariants({}),
    inventory: inventory ?? 0,
    seo: { title: seoTitle, description: seoDesc },
    status: status || 'DRAFT',
    orderCount: 0,
    totalRevenueInr: 0,
    createdAt: new Date().toISOString(),
  };
  db.products.push(product as unknown as Product);
  db.save();

  await emit('product.created', { productId: product.id, handle, title });
  if (product.status === 'ACTIVE') await emit('product.published', { productId: product.id, handle });

  res.status(201).json({ success: true, product });
});

/**
 * GET /api/products/:productId
 */
productRoutes.get('/api/products/:productId', (req: Request, res: Response) => {
  const product = db.products.find((p: any) => p.id === req.params.productId || p.handle === req.params.productId);
  if (!product) return res.status(404).json({ success: false, error: 'Product not found' });
  res.json({ success: true, product });
});

/**
 * PATCH /api/products/:productId
 * Update product, regenerate handle if title changed (optional), emit hooks.
 */
productRoutes.patch('/api/products/:productId', async (req: Request, res: Response) => {
  const product = db.products.find((p: any) => p.id === req.params.productId);
  if (!product) return res.status(404).json({ success: false, error: 'Product not found' });

  const { ok, error } = validateObject(productSchema.partial(), req.body);
  if (!ok) return res.status(400).json({ success: false, error });

  if (req.body.title && req.body.title !== product.title) {
    (product as any).handle = uniqueHandle(db, slugify(req.body.title));
  }
  Object.assign(product, req.body);
  product.updatedAt = new Date().toISOString();
  db.save();

  await emit('product.updated', { productId: product.id, handle: (product as any).handle });
  if (req.body.status === 'ACTIVE' && product.status !== 'ACTIVE') {
    await emit('product.published', { productId: product.id, handle: (product as any).handle });
  }

  res.json({ success: true, product });
});

function validateObject(schema: z.ZodTypeAny, obj: any): { ok: boolean; error?: string } {
  try {
    schema.parse(obj);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.errors?.map((err: any) => err.message).join(', ') };
  }
}

export {};