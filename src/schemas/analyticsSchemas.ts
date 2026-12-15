/**
 * Flow 25: Analytics & AI Insights Zod Schemas
 *
 * Strict validation for:
 *   - Event tracking: page_view, product_view, add_to_cart, checkout_started, purchase, search, form_submit
 *   - Batch event ingestion
 *   - Analytics query parameters (periods, dates, limits)
 *   - AI insight status updates
 */

import { z } from 'zod';

export const analyticsEventTypeSchema = z.enum([
  'page_view',
  'product_view',
  'add_to_cart',
  'checkout_started',
  'purchase',
  'search',
  'form_submit',
]);

export const trackAnalyticsEventSchema = z.object({
  eventType: analyticsEventTypeSchema,
  sessionId: z.string().min(1, 'sessionId is required'),
  visitorId: z.string().optional(),
  customerId: z.string().optional(),
  path: z.string().optional(),
  metadata: z.record(z.string(), z.any()).default({}),
  createdAt: z.string().optional(),
});

export const trackBatchAnalyticsEventsSchema = z.object({
  events: z.array(trackAnalyticsEventSchema).min(1).max(100),
});

export const analyticsPeriodSchema = z.enum([
  'today',
  'yesterday',
  'last_7_days',
  'last_30_days',
  'last_90_days',
  'all_time',
  'custom',
]);

export const analyticsQuerySchema = z.object({
  period: analyticsPeriodSchema.default('last_7_days'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  eventType: analyticsEventTypeSchema.optional(),
  limit: z.coerce.number().min(1).max(1000).default(100),
  offset: z.coerce.number().min(0).default(0),
});

export const aiInsightTypeSchema = z.enum([
  'low_stock_alerts',
  'falling_conversion',
  'best_selling_items',
  'refund_spike',
  'logistics_bottleneck',
]);

export const updateInsightStatusSchema = z.object({
  status: z.enum(['acknowledged', 'dismissed', 'resolved', 'active']),
});
