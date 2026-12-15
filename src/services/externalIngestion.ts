import { z } from 'zod';
import crypto from 'crypto';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';

/* =========================================================
 * Zod schemas for external product ingestion
 * ========================================================= */

const externalVariantSchema = z.object({
  external_id: z.string().optional(),
  sku: z.string().optional(),
  name: z.string().optional(),
  price: z.number().nonnegative().optional(),
  stock_quantity: z.number().int().nonnegative().optional(),
  options: z.record(z.string(), z.string()).optional(),
});

const externalImageSchema = z.object({
  external_id: z.string().optional(),
  url: z.string().url(),
  alt: z.string().optional(),
  position: z.number().int().nonnegative().default(0),
});

const externalProductSchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  title: z.string().min(1, 'title is required'),
  handle: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  collections: z.array(z.string()).optional(),
  pricing: z.object({
    base_price: z.number().nonnegative().optional(),
    sale_price: z.number().nonnegative().optional(),
  }).optional(),
  variants: z.array(externalVariantSchema).optional(),
  images: z.array(externalImageSchema).optional(),
  inventory: z.number().int().nonnegative().optional(),
  seo: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
  }).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
  updated_at: z.string().optional(),
});

export type ExternalProductInput = z.infer<typeof externalProductSchema>;

/* =========================================================
 * Helpers
 * ========================================================= */

function slugify(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function computeChecksum(payload: any): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function computeHmac(secret: string, body: string): string {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

/* =========================================================
 * External ingestion service
 * ========================================================= */

export interface IngestResult {
  success: boolean;
  sourceId: string;
  idempotencyKey: string;
  imported: number;
  updated: number;
  skipped: number;
  errors: string[];
  products: Array<{ externalId: string; internalId: string; action: 'imported' | 'updated' | 'skipped' }>;
}

/**
 * Validate HMAC signature from the raw request body.
 * Header: x-hmac-signature (hex digest of HMAC-SHA256(secret, body))
 */
export function validateHmac(secret: string, body: string, signature: string | undefined): boolean {
  if (!secret || !signature) return false;
  const expected = computeHmac(secret, body);
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
}

/**
 * Process a batch of external products for a given source.
 * Handles idempotency (x-idempotency-key), change detection (checksum),
 * upsert of products/variants/images, mapping records, and sync run summary.
 */
export async function ingestExternalProducts(params: {
  storeId: string;
  sourceId: string;
  sourceName: string;
  products: ExternalProductInput[];
  idempotencyKey: string;
}): Promise<IngestResult> {
  const { storeId, sourceId, sourceName, products, idempotencyKey } = params;
  const errors: string[] = [];
  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const results: IngestResult['products'] = [];

  // Idempotency: check if this sync run already completed
  const existingRun = db.externalSyncRuns.find(
    (r: any) => r.sourceId === sourceId && r.idempotencyKey === idempotencyKey && r.status === 'completed'
  );
  if (existingRun) {
    return {
      success: true,
      sourceId,
      idempotencyKey,
      imported: existingRun.productsImported,
      updated: existingRun.productsUpdated,
      skipped: existingRun.productsSkipped,
      errors: [],
      products: existingRun.results || [],
    };
  }

  // Mark run as running
  const runId = `run_${Date.now().toString(36)}`;
  const syncRun: any = {
    id: runId,
    storeId,
    sourceId,
    idempotencyKey,
    status: 'running',
    productsImported: 0,
    productsUpdated: 0,
    productsSkipped: 0,
    errors: [],
    startedAt: new Date().toISOString(),
  };
  db.externalSyncRuns.push(syncRun);

  for (const ext of products) {
    try {
      // Validate payload
      externalProductSchema.parse(ext);

      // Resolve external source mapping
      const mapping = db.externalRecords.find(
        (m: any) => m.sourceId === sourceId && m.externalId === ext.external_id
      );

      const checksum = computeChecksum(ext);

      // Change detection: skip if unchanged
      if (mapping && mapping.externalChecksum === checksum) {
        skipped++;
        results.push({ externalId: ext.external_id, internalId: mapping.internalProductId, action: 'skipped' });
        continue;
      }

      // Build internal product
      const handle = ext.handle || slugify(ext.title);
      const now = new Date().toISOString();

      if (mapping) {
        // Update existing product
        const product = db.products.find((p: any) => p.id === mapping.internalProductId) as any;
        if (!product) throw new Error(`Mapped product ${mapping.internalProductId} not found`);

        Object.assign(product, {
          title: ext.title,
          handle,
          description: ext.description,
          category: ext.category,
          collections: ext.collections || product.collections,
          media: ext.images ? ext.images.map((img: any) => img.url) : product.media,
          pricing: ext.pricing ? { basePrice: ext.pricing.base_price ?? product.pricing?.basePrice, salePrice: ext.pricing.sale_price ?? product.pricing?.salePrice } : product.pricing,
          inventory: ext.inventory ?? product.inventory,
          seo: ext.seo ?? product.seo,
          status: ext.status ?? product.status,
          updatedAt: now,
        });

        // Upsert variants
        if (ext.variants) {
          const variants: any[] = product.variants || [];
          for (const v of ext.variants) {
            const existingVariant = variants.find((nv: any) => nv.sku === v.sku || nv.externalId === v.external_id);
            if (existingVariant) {
              Object.assign(existingVariant, {
                name: v.name,
                price: v.price ?? existingVariant.price,
                stockQuantity: v.stock_quantity ?? existingVariant.stockQuantity,
                options: v.options ?? existingVariant.options,
              });
            } else {
              variants.push({
                id: `var_${Date.now().toString(36)}`,
                externalId: v.external_id,
                sku: v.sku,
                name: v.name,
                price: v.price ?? 0,
                stockQuantity: v.stock_quantity ?? 0,
                options: v.options ?? {},
              });
            }
          }
          product.variants = variants;
        }

        // Upsert images
        if (ext.images) {
          for (const img of ext.images) {
            const existingImg = (product.media || []).find((m: any) => m === img.url);
            if (!existingImg) {
              (product.media || []).push(img.url);
            }
          }
        }

        product.updatedAt = now;
        db.save();

        // Update mapping checksum
        mapping.externalChecksum = checksum;
        mapping.lastSyncedAt = now;
        db.save();

        updated++;
        await emit('product.updated', { productId: product.id, handle, source: sourceName, externalId: ext.external_id });
        results.push({ externalId: ext.external_id, internalId: product.id, action: 'updated' });
      } else {
        // Create new product
        const productId = `prod_${Date.now().toString(36)}`;
        const product: any = {
          id: productId,
          storeId,
          handle,
          title: ext.title,
          description: ext.description,
          category: ext.category,
          collections: ext.collections || [],
          media: ext.images ? ext.images.map((img: any) => img.url) : [],
          pricing: ext.pricing ? { basePrice: ext.pricing.base_price ?? 0, salePrice: ext.pricing.sale_price ?? null } : { basePrice: 0, salePrice: null },
          variants: ext.variants?.map((v, i) => ({
            id: `var_${Date.now().toString(36)}_${i}`,
            externalId: v.external_id,
            sku: v.sku || `SKU-${productId}-${i}`,
            name: v.name,
            price: v.price ?? 0,
            stockQuantity: v.stock_quantity ?? 0,
            options: v.options ?? {},
          })) || [],
          inventory: ext.inventory ?? 0,
          seo: ext.seo || { title: ext.title, description: ext.description?.slice(0, 160) },
          status: ext.status || 'DRAFT',
          orderCount: 0,
          totalRevenueInr: 0,
          createdAt: now,
          updatedAt: now,
        };
        db.products.push(product as any);
        db.save();

        // Create mapping
        db.externalRecords.push({
          id: `ext_rec_${Date.now().toString(36)}`,
          storeId,
          sourceId,
          externalSourceId: sourceName,
          externalId: ext.external_id,
          internalProductId: productId,
          externalChecksum: checksum,
          lastSyncedAt: now,
          createdAt: now,
          updatedAt: now,
        });
        db.save();

        imported++;
        await emit('product.imported', { productId, handle, source: sourceName, externalId: ext.external_id });
        results.push({ externalId: ext.external_id, internalId: productId, action: 'imported' });
      }
    } catch (err: any) {
      errors.push(`external_id ${ext.external_id}: ${err.message}`);
    }
  }

  // Finalize sync run
  syncRun.status = errors.length > 0 && imported === 0 && updated === 0 ? 'failed' : 'completed';
  syncRun.productsImported = imported;
  syncRun.productsUpdated = updated;
  syncRun.productsSkipped = skipped;
  syncRun.errors = errors;
  syncRun.finishedAt = new Date().toISOString();
  syncRun.results = results;
  db.save();

  return {
    success: errors.length === 0,
    sourceId,
    idempotencyKey,
    imported,
    updated,
    skipped,
    errors,
    products: results,
  };
}

/**
 * Resolve (or create) an external source for a store.
 */
export async function resolveExternalSource(storeId: string, sourceName: string, hmacSecret?: string): Promise<string> {
  let source = db.externalSources.find(
    (s: any) => s.storeId === storeId && s.name === sourceName
  );
  if (!source) {
    const sourceId = `src_${Date.now().toString(36)}`;
    source = {
      id: sourceId,
      storeId,
      name: sourceName,
      type: 'api',
      hmacSecret: hmacSecret || '',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.externalSources.push(source as any);
    db.save();
  }
  return source.id;
}

export {};