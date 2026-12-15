/**
 * External Data Sync & Ingestion API Routes (Flow 13)
 *
 * Endpoints:
 * - POST /api/v1/sync/push               - Push sync for any of the 8 supported resources
 * - POST /api/v1/sync/pull               - Trigger pull sync from remote external API
 * - POST /api/v1/sync/import             - Upload and sync CSV/JSON content
 * - POST /api/v1/sync/run                - Unified sync runner
 * - GET  /api/v1/sync/history            - Sync run history and execution telemetry
 * - GET  /api/v1/sync/conflicts          - List pending & resolved data conflicts
 * - POST /api/v1/sync/conflicts/:id/resolve - Resolve conflict (LWW / keep / merge)
 * - GET  /api/v1/sync/sources            - List configured external sources
 * - POST /api/v1/sync/sources            - Register/update external source
 * - GET  /api/v1/sync/mappings           - List external ID mappings
 *
 * Dedicated REST Ingestion Endpoints:
 * - POST /api/v1/ingest/store-details
 * - POST /api/v1/ingest/products
 * - POST /api/v1/ingest/categories
 * - POST /api/v1/ingest/collections
 * - POST /api/v1/ingest/customers
 * - POST /api/v1/ingest/orders
 * - POST /api/v1/ingest/transactions
 * - POST /api/v1/ingest/shipments
 */

import { Router, Request, Response } from 'express';
import { ExternalSyncService } from '../services/externalSyncService.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/auth.js';
import { tenantContextMiddleware, requireStoreRole } from '../middleware/tenantContext.js';
import {
  syncPushRequestSchema,
  syncPullRequestSchema,
  syncFileImportRequestSchema,
  resolveConflictRequestSchema,
  createExternalSourceRequestSchema,
} from '../schemas/externalSyncSchemas.js';
import { ExternalResource } from '../db/schema.js';

export const externalSyncRoutes = Router();

// =========================================================================
// 1. PUSH SYNC & WEBHOOK INGESTION
// =========================================================================

/**
 * POST /api/v1/sync/push
 * Push sync for any of the 8 supported resources.
 * Supports HMAC verification via x-hmac-signature header.
 */
externalSyncRoutes.post(
  '/v1/sync/push',
  tenantContextMiddleware,
  validateRequest({ body: syncPushRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const hmacSignature = req.headers['x-hmac-signature'] as string | undefined;
      const idempotencyKey =
        (req.headers['x-idempotency-key'] as string | undefined) || req.body.idempotencyKey;
      const rawBody = JSON.stringify(req.body);

      const result = await ExternalSyncService.syncPush({
        storeId,
        sourceName: req.body.source,
        resource: req.body.resource,
        records: req.body.records,
        idempotencyKey,
        conflictStrategy: req.body.conflictStrategy,
        hmacSignature,
        rawBody,
      });

      return res.status(result.status === 'failed' ? 400 : 200).json({
        success: result.status !== 'failed',
        ...result,
      });
    } catch (err: any) {
      const status = /hmac/i.test(err.message) ? 401 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 2. PULL SYNC (SCHEDULED / ON-DEMAND)
// =========================================================================

/**
 * POST /api/v1/sync/pull
 * Platform fetches external API for a configured source.
 */
externalSyncRoutes.post(
  '/v1/sync/pull',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  validateRequest({ body: syncPullRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = await ExternalSyncService.syncPull({
        storeId,
        sourceId: req.body.sourceId,
        resource: req.body.resource,
        overrideUrl: req.body.overrideUrl,
      });

      return res.json({ success: result.status !== 'failed', ...result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 3. FILE IMPORT (CSV / JSON UPLOAD)
// =========================================================================

/**
 * POST /api/v1/sync/import
 * Ingest data from CSV or JSON text/file.
 */
externalSyncRoutes.post(
  '/v1/sync/import',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  validateRequest({ body: syncFileImportRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = await ExternalSyncService.syncFileImport({
        storeId,
        sourceName: req.body.source,
        resource: req.body.resource,
        fileContent: req.body.fileContent,
        fileFormat: req.body.fileFormat,
        idempotencyKey: req.body.idempotencyKey,
        conflictStrategy: req.body.conflictStrategy,
      });

      return res.json({ success: result.status !== 'failed', ...result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 4. UNIFIED RUNNER & TELEMETRY HISTORY
// =========================================================================

/**
 * POST /api/v1/sync/run
 * Unified runner for mutations or batch ingestion.
 */
externalSyncRoutes.post(
  '/v1/sync/run',
  tenantContextMiddleware,
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const { source, resource, records, mutations, idempotencyKey } = req.body || {};

      const itemsToSync = records || (mutations || []).map((m: any) => ({ ...m.payload, external_id: m.id || m.payload?.id }));
      const targetResource: ExternalResource = resource || 'products';

      const result = await ExternalSyncService.syncPush({
        storeId,
        sourceName: source || 'sync_runner',
        resource: targetResource,
        records: itemsToSync,
        idempotencyKey,
      });

      return res.json({
        applied: result.imported + result.updated,
        skipped: result.skipped,
        conflicts: result.conflicts,
        errors: result.errors,
        results: result.results,
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/v1/sync/history
 * List sync run history for the store.
 */
externalSyncRoutes.get(
  '/v1/sync/history',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const history = ExternalSyncService.listSyncRuns(storeId, limit);
      return res.json({ success: true, history, count: history.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 5. CONFLICT RESOLUTION
// =========================================================================

/**
 * GET /api/v1/sync/conflicts
 * List pending conflicts for manual review.
 */
externalSyncRoutes.get(
  '/v1/sync/conflicts',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const status = req.query.status as any;
      const resource = req.query.resource as any;
      const conflicts = ExternalSyncService.listConflicts(storeId, { status, resource });
      return res.json({ success: true, conflicts, count: conflicts.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/v1/sync/conflicts/:conflictId/resolve
 * Resolve a conflict with last-write-wins, keep-current, or custom merged payload.
 */
externalSyncRoutes.post(
  '/v1/sync/conflicts/:conflictId/resolve',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('admin'),
  validateRequest({ body: resolveConflictRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const conflictId = String(req.params.conflictId);
      const { resolution, mergedPayload } = req.body;

      const resolved = await ExternalSyncService.resolveConflict({
        conflictId,
        storeId,
        resolution,
        mergedPayload,
        resolvedBy: (req as any).auth?.userId || (req as any).user?.id || 'admin',
      });

      return res.json({ success: true, resolved });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 6. SOURCES & MAPPINGS MANAGEMENT
// =========================================================================

/**
 * GET /api/v1/sync/sources
 */
externalSyncRoutes.get(
  '/v1/sync/sources',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const sources = ExternalSyncService.listSources(storeId);
      return res.json({ success: true, sources, count: sources.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/v1/sync/sources
 */
externalSyncRoutes.post(
  '/v1/sync/sources',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('admin'),
  validateRequest({ body: createExternalSourceRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const source = await ExternalSyncService.resolveExternalSource(storeId, req.body.name, req.body);
      return res.status(201).json({ success: true, source });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/v1/sync/mappings
 */
externalSyncRoutes.get(
  '/v1/sync/mappings',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const resource = req.query.resource as ExternalResource | undefined;
      const mappings = ExternalSyncService.listMappings(storeId, resource);
      return res.json({ success: true, mappings, count: mappings.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 7. DEDICATED REST INGESTION ENDPOINTS (ALL 8 RESOURCES)
// =========================================================================

const makeIngestHandler = (resource: ExternalResource) => {
  return async (req: Request, res: Response) => {
    try {
      const storeId = (req.headers['x-store-id'] as string) || req.tenant?.storeId;
      if (!storeId) {
        return res.status(400).json({ success: false, error: 'Store context required (x-store-id header)' });
      }

      const sourceName = (req.headers['x-external-source'] as string) || req.body.source || 'external_ingest';
      const rawRecords = Array.isArray(req.body)
        ? req.body
        : Array.isArray(req.body.records)
        ? req.body.records
        : Array.isArray(req.body.items)
        ? req.body.items
        : Array.isArray(req.body.data)
        ? req.body.data
        : [req.body];

      // Auto-assign external_id if missing from top-level id
      const normalizedRecords = rawRecords.map((r: any) => ({
        ...r,
        external_id: r.external_id || r.id || `ext_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      }));

      const hmacSignature = req.headers['x-hmac-signature'] as string | undefined;
      const idempotencyKey = (req.headers['x-idempotency-key'] as string | undefined) || req.body.idempotencyKey;
      const rawBody = JSON.stringify(req.body);

      const result = await ExternalSyncService.syncPush({
        storeId,
        sourceName,
        resource,
        records: normalizedRecords,
        idempotencyKey,
        hmacSignature,
        rawBody,
      });

      return res.status(result.status === 'failed' ? 400 : 200).json({
        success: result.status !== 'failed',
        inserted: result.imported,
        updated: result.updated,
        skipped: result.skipped,
        conflicts: result.conflicts,
        errors: result.errors,
        runId: result.id,
      });
    } catch (err: any) {
      const status = /hmac/i.test(err.message) ? 401 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  };
};

externalSyncRoutes.post('/v1/ingest/store-details', tenantContextMiddleware, makeIngestHandler('store-details'));
externalSyncRoutes.post('/v1/ingest/products', tenantContextMiddleware, makeIngestHandler('products'));
externalSyncRoutes.post('/v1/ingest/categories', tenantContextMiddleware, makeIngestHandler('categories'));
externalSyncRoutes.post('/v1/ingest/collections', tenantContextMiddleware, makeIngestHandler('collections'));
externalSyncRoutes.post('/v1/ingest/customers', tenantContextMiddleware, makeIngestHandler('customers'));
externalSyncRoutes.post('/v1/ingest/orders', tenantContextMiddleware, makeIngestHandler('orders'));
externalSyncRoutes.post('/v1/ingest/transactions', tenantContextMiddleware, makeIngestHandler('transactions'));
externalSyncRoutes.post('/v1/ingest/shipments', tenantContextMiddleware, makeIngestHandler('shipments'));
