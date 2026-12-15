import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';

export const catalogRoutes = Router();

/* -------------------- schemas -------------------- */
const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  icon: z.string().default('🛍️'),
  description: z.string().optional(),
});

const collectionSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  type: z.enum(['manual', 'automated']).default('manual'),
  rules: z.array(
    z.object({
      field: z.enum(['price', 'tag', 'stock']),
      operator: z.enum(['>', '<', '=', 'contains', 'not_contains']),
      value: z.string(),
    })
  ).optional(),
  productIds: z.array(z.string()).optional(),
  featured: z.boolean().default(false),
});

/* -------------------- helpers -------------------- */
function evaluateRule(product: any, rule: any): boolean {
  const fieldValue: any =
    rule.field === 'price' ? Number(product.price || product.basePrice || 0) :
    rule.field === 'stock' ? Number(product.stockQuantity || product.stock || 0) :
    (product.tags || []).join(',');

  switch (rule.operator) {
    case '>': return Number(fieldValue) > Number(rule.value);
    case '<': return Number(fieldValue) < Number(rule.value);
    case '=': return String(fieldValue) === rule.value;
    case 'contains': return String(fieldValue).toLowerCase().includes(rule.value.toLowerCase());
    case 'not_contains': return !String(fieldValue).toLowerCase().includes(rule.value.toLowerCase());
    default: return false;
  }
}

/* -------------------- Flow 5 routes -------------------- */

/**
 * GET /api/catalog/categories
 */
catalogRoutes.get('/api/catalog/categories', (_req: Request, res: Response) => {
  res.json({ success: true, items: db.categories || [], total: (db.categories || []).length });
});

/**
 * POST /api/catalog/categories
 */
catalogRoutes.post('/api/catalog/categories', (req: Request, res: Response) => {
  const { ok, error } = validateObject(categorySchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });
  const category = { ...req.body, id: `cat_${Date.now().toString(36)}`, createdAt: new Date().toISOString() };
  if (!db.categories) db.categories = [];
  db.categories.push(category);
  db.save();
  res.status(201).json({ success: true, category });
});

/**
 * GET /api/catalog/collections
 */
catalogRoutes.get('/api/catalog/collections', (_req: Request, res: Response) => {
  res.json({ success: true, items: db.collections || [], total: (db.collections || []).length });
});

/**
 * POST /api/catalog/collections
 * Creates manual or automated collection. Automated collections run rule evaluator.
 */
catalogRoutes.post('/api/catalog/collections', async (req: Request, res: Response) => {
  const { ok, error } = validateObject(collectionSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });

  const { type, rules, productIds, featured } = req.body;
  const collection = {
    id: `col_${Date.now().toString(36)}`,
    name: req.body.name,
    slug: req.body.slug,
    type,
    rules: rules || [],
    productIds: type === 'manual' ? (productIds || []) : [],
    featured: featured || false,
    createdAt: new Date().toISOString(),
  };

  if (type === 'automated' && rules?.length) {
    const matched = (db.products || []).filter((p: any) => rules.every((r: any) => evaluateRule(p, r)));
    collection.productIds = matched.map((p: any) => p.id);
  }

  if (!db.collections) db.collections = [];
  db.collections.push(collection);
  db.save();

  await emit('collection.updated', { collectionId: collection.id, type, productCount: collection.productIds.length });

  res.status(201).json({ success: true, collection });
});

/**
 * PATCH /api/catalog/collections/:collectionId
 * Update collection, re-evaluate rules if automated.
 */
catalogRoutes.patch('/api/catalog/collections/:collectionId', async (req: Request, res: Response) => {
  const collection = db.collections.find((c: any) => c.id === req.params.collectionId);
  if (!collection) return res.status(404).json({ success: false, error: 'Collection not found' });

  const { ok, error } = validateObject(collectionSchema.partial(), req.body);
  if (!ok) return res.status(400).json({ success: false, error });

  Object.assign(collection, req.body);
  collection.updatedAt = new Date().toISOString();

  if (collection.type === 'automated' && collection.rules?.length) {
    const matched = (db.products || []).filter((p: any) => collection.rules!.every((r: any) => evaluateRule(p, r)));
    collection.productIds = matched.map((p: any) => p.id);
  }

  db.save();
  await emit('collection.updated', { collectionId: collection.id, type: collection.type, productCount: collection.productIds.length });
  res.json({ success: true, collection });
});

/**
 * POST /api/catalog/collections/:collectionId/featured
 * Toggle featured status for a collection.
 */
catalogRoutes.post('/api/catalog/collections/:collectionId/featured', (req: Request, res: Response) => {
  const collection = db.collections.find((c: any) => c.id === req.params.collectionId);
  if (!collection) return res.status(404).json({ success: false, error: 'Collection not found' });
  collection.featured = req.body.featured !== false;
  db.save();
  res.json({ success: true, collection });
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