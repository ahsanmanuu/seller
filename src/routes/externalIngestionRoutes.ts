import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/database.js';
import { ingestExternalProducts, resolveExternalSource, validateHmac } from '../services/externalIngestion.js';

export const externalIngestionRoutes = Router();

/* -------------------- schemas -------------------- */
const ingestRequestSchema = z.object({
  source: z.string().min(1, 'source is required'),
  products: z.array(z.any()).min(1, 'at least one product required'),
});

/* -------------------- Flow 6: External Product Ingestion -------------------- */

/**
 * POST /api/v1/ingest/external-products
 * Ingest products from an external source (Shopify, Amazon, CSV, etc.).
 *
 * Headers:
 *   x-store-id        - target store id
 *   x-external-source - source name (shopify, amazon, csv, ...)
 *   x-hmac-signature  - HMAC-SHA256 hex digest of raw body using source secret
 *   x-idempotency-key - unique key for idempotent replay
 *
 * Body:
 *   { source: "shopify", products: [ { external_id, title, ... } ] }
 */
externalIngestionRoutes.post('/api/v1/ingest/external-products', async (req: Request, res: Response) => {
  const storeId = req.headers['x-store-id'] as string;
  const sourceName = req.headers['x-external-source'] as string;
  const hmacSignature = req.headers['x-hmac-signature'] as string | undefined;
  const idempotencyKey = req.headers['x-idempotency-key'] as string | undefined;

  if (!storeId) return res.status(400).json({ success: false, error: 'x-store-id header required' });
  if (!sourceName) return res.status(400).json({ success: false, error: 'x-external-source header required' });
  if (!idempotencyKey) return res.status(400).json({ success: false, error: 'x-idempotency-key header required' });

  // Validate request body
  const { ok, error } = validateObject(ingestRequestSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });

  const { source, products } = req.body as { source: string; products: any[] };

  // Resolve (or create) the external source
  const sourceId = await resolveExternalSource(storeId, sourceName);

  // HMAC validation (skip when no secret configured and no signature sent)
  const sourceRecord = db.externalSources.find((s: any) => s.id === sourceId);
  const secret = sourceRecord?.hmacSecret || '';
  const rawBody = JSON.stringify(req.body);
  if (secret || hmacSignature) {
    if (!validateHmac(secret, rawBody, hmacSignature)) {
      return res.status(401).json({ success: false, error: 'Invalid HMAC signature' });
    }
  }

  // Ingest products
  const result = await ingestExternalProducts({
    storeId,
    sourceId,
    sourceName: source,
    products,
    idempotencyKey,
  });

  const status = result.success ? 200 : 400;
  res.status(status).json({
    success: result.success,
    source: source,
    sourceId,
    idempotencyKey: result.idempotencyKey,
    imported: result.imported,
    updated: result.updated,
    skipped: result.skipped,
    errors: result.errors,
    products: result.products,
  });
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