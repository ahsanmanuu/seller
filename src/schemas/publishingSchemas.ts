/**
 * Flow 23: Publishing Pipeline Schemas
 *
 * Strict Zod validation schemas for:
 *   - Pre-deployment validation checks
 *   - Snapshot creation & live storefront publishing
 *   - Rollback to previous deployment snapshots
 */

import { z } from 'zod';

export const validatePipelineSchema = z.object({
  options: z.record(z.string(), z.any()).optional(),
});

export const publishPipelineSchema = z.object({
  releaseName: z.string().optional(),
  summary: z.string().optional(),
  force: z.boolean().default(false),
});

export const rollbackPipelineSchema = z.object({
  targetId: z.string().min(1, 'Target deploymentId or snapshotId is required for rollback'),
});

