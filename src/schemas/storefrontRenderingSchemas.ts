/**
 * Flow 24: Storefront Rendering Schemas
 *
 * Strict Zod validation schemas for:
 *   - Storefront render requests (path, device, cache control)
 *   - On-demand ISR revalidation requests
 */

import { z } from 'zod';

export const renderStorefrontRequestSchema = z.object({
  path: z.string().default('/'),
  device: z.enum(['desktop', 'tablet', 'mobile']).default('desktop'),
  bypassCache: z.boolean().default(false),
});

export const revalidateStorefrontRequestSchema = z.object({
  paths: z.array(z.string()).optional(),
});

