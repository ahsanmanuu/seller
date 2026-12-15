/**
 * Flow 22: Offline Editor + Sync Schemas
 *
 * Strict Zod validation schemas for:
 *   - Offline mutations recording (sync_queue)
 *   - All 11 supported local entities:
 *       stores, pages, themes, routes, navigation,
 *       content_types, content_entries, functions, hooks, flows, assets
 *   - Push sync requests & version comparisons
 *   - Conflict resolution (use_local, use_server, custom_merge)
 *   - Network status management
 */

import { z } from 'zod';

export const offlineEntityTypeSchema = z.enum([
  'stores',
  'pages',
  'themes',
  'routes',
  'navigation',
  'content_types',
  'content_entries',
  'functions',
  'hooks',
  'flows',
  'assets',
]);

export const syncMutationActionSchema = z.enum([
  'create',
  'update',
  'delete',
  'patch',
]);

export const recordMutationSchema = z.object({
  id: z.string().optional(),
  clientId: z.string().default('client_default'),
  entityType: offlineEntityTypeSchema,
  entityId: z.string().min(1, 'entityId is required'),
  action: syncMutationActionSchema,
  payload: z.record(z.string(), z.any()).default({}),
  baseVersion: z.number().int().min(0).default(0),
  timestamp: z.string().optional(),
});

export const pushSyncQueueSchema = z.object({
  clientId: z.string().optional(),
  batchLimit: z.number().int().min(1).max(500).default(100),
});

export const resolveConflictSchema = z.object({
  resolution: z.enum(['use_local', 'use_server', 'custom_merge']),
  customPayload: z.record(z.string(), z.any()).optional(),
  resolvedBy: z.string().optional(),
});

export const networkStatusSchema = z.object({
  isOnline: z.boolean(),
});

