import { z } from 'zod';

export const createProductSchema = z.object({
  title: z.string().trim().min(2, 'Product title is required'),
  sku: z.string().trim().min(2, 'Product SKU is required'),
  basePrice: z.coerce.number().positive('Base price must be a positive number'),
  baseMrp: z.coerce.number().positive().optional(),
  stockQuantity: z.coerce.number().int().nonnegative().default(0),
  lowStockThreshold: z.coerce.number().int().nonnegative().default(5),
  category: z.string().default('General'),
  tags: z.array(z.string()).default([]),
  images: z.array(z.string()).min(1, 'At least one product image is required'),
  videoUrl: z.string().url().optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED', 'OUT_OF_STOCK']).default('ACTIVE'),
  description: z.string().optional()
});

export const updateStockSchema = z.object({
  productId: z.string().optional(),
  sku: z.string().optional(),
  stockDelta: z.coerce.number().int().optional(),
  newQuantity: z.coerce.number().int().nonnegative().optional(),
  reason: z.string().default('Manual stock adjustment')
}).refine(data => data.productId || data.sku, {
  message: 'Either productId or sku must be provided'
});

export const bulkProductImportSchema = z.object({
  products: z.array(createProductSchema).min(1, 'At least one product required for bulk import')
});

