/**
 * Flow 25: Analytics & AI Insights API Routes
 *
 * Public Storefront Endpoints:
 *   - POST /api/storefront/:identifier/events
 *   - POST /api/storefront/:identifier/events/batch
 *
 * Seller Portal Endpoints (Authenticated):
 *   - GET /api/seller/analytics/:storeId/dashboard
 *   - GET /api/seller/analytics/:storeId/events
 *   - GET /api/seller/analytics/:storeId/insights
 *   - POST /api/seller/analytics/:storeId/insights/generate
 *   - PATCH /api/seller/analytics/:storeId/insights/:insightId
 */

import { Router, Request, Response } from 'express';
import { AnalyticsService } from '../services/analyticsService.js';
import { StorefrontRenderingService } from '../services/storefrontRenderingService.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/auth.js';
import { tenantContextMiddleware, requireStoreRole } from '../middleware/tenantContext.js';
import {
  trackAnalyticsEventSchema,
  trackBatchAnalyticsEventsSchema,
  analyticsQuerySchema,
  updateInsightStatusSchema,
} from '../schemas/analyticsSchemas.js';

export const analyticsRouter = Router();

// =========================================================================
// 1. PUBLIC STOREFRONT EVENT INGESTION
// =========================================================================

/**
 * POST /api/storefront/:identifier/events
 * Ingest a single storefront interaction event.
 */
analyticsRouter.post(
  '/storefront/:identifier/events',
  validateRequest({ body: trackAnalyticsEventSchema }),
  async (req: Request, res: Response) => {
    try {
      const identifier = String(req.params.identifier);
      const store = StorefrontRenderingService.resolveStore(identifier);
      if (!store) {
        return res.status(404).json({ success: false, error: `Store "${identifier}" not found.` });
      }

      const event = AnalyticsService.trackEvent(store.id, req.body);
      return res.status(201).json({ success: true, event });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/storefront/:identifier/events/batch
 * Ingest a batch of events (up to 100).
 */
analyticsRouter.post(
  '/storefront/:identifier/events/batch',
  validateRequest({ body: trackBatchAnalyticsEventsSchema }),
  async (req: Request, res: Response) => {
    try {
      const identifier = String(req.params.identifier);
      const store = StorefrontRenderingService.resolveStore(identifier);
      if (!store) {
        return res.status(404).json({ success: false, error: `Store "${identifier}" not found.` });
      }

      const events = AnalyticsService.trackEventsBatch(store.id, req.body.events);
      return res.status(201).json({ success: true, count: events.length, events });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 2. SELLER ANALYTICS & AI INSIGHTS
// =========================================================================

/**
 * GET /api/seller/analytics/:storeId/dashboard
 * Computes dashboard telemetry metrics: revenue, conversion rate, AOV, top products, etc.
 */
analyticsRouter.get(
  '/seller/analytics/:storeId/dashboard',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const parseQuery = analyticsQuerySchema.safeParse(req.query);
      const queryOptions = parseQuery.success ? parseQuery.data : {};

      const metrics = AnalyticsService.getDashboardMetrics(storeId, queryOptions);
      return res.json({ success: true, metrics });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/seller/analytics/:storeId/events
 * Streams recent tracked events for observability.
 */
analyticsRouter.get(
  '/seller/analytics/:storeId/events',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const parseQuery = analyticsQuerySchema.safeParse(req.query);
      const queryOptions = parseQuery.success ? parseQuery.data : {};

      const result = AnalyticsService.getRecentEvents(storeId, queryOptions);
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/seller/analytics/:storeId/insights
 * Lists proactive AI insights.
 */
analyticsRouter.get(
  '/seller/analytics/:storeId/insights',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const insights = AnalyticsService.listInsights(storeId, status);
      return res.json({ success: true, count: insights.length, insights });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/seller/analytics/:storeId/insights/generate
 * Proactively regenerates AI insights across all 5 operational categories.
 */
analyticsRouter.post(
  '/seller/analytics/:storeId/insights/generate',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const insights = AnalyticsService.generateAiInsights(storeId);
      return res.status(201).json({ success: true, count: insights.length, insights });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * PATCH /api/seller/analytics/:storeId/insights/:insightId
 * Acknowledge, dismiss, or resolve an AI insight.
 */
analyticsRouter.patch(
  '/seller/analytics/:storeId/insights/:insightId',
  requireAuth,
  tenantContextMiddleware,
  requireStoreRole('staff'),
  validateRequest({ body: updateInsightStatusSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const insight = AnalyticsService.updateInsightStatus(
        storeId,
        String(req.params.insightId),
        req.body.status
      );
      return res.json({ success: true, insight });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

