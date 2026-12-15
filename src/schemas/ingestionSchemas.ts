import { z } from 'zod';

export const whatsappInboundSchema = z.object({
  storeId: z.string().default('store_artisan_01'),
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  query: z.string().optional(),
  entry: z.array(z.any()).optional()
});

export const metaAdsLeadSchema = z.object({
  storeId: z.string().default('store_artisan_01'),
  customerName: z.string().default('Meta Prospect'),
  customerPhone: z.string().optional(),
  customerEmail: z.string().email().optional(),
  formId: z.string().optional(),
  query: z.string().optional()
});

export const shopifySyncRequestSchema = z.object({
  shopDomain: z.string().trim().min(3, 'Shop domain is required'),
  accessToken: z.string().optional(),
  syncInventory: z.boolean().default(true),
  syncOrders: z.boolean().default(true)
});

export const razorpayWebhookSchema = z.object({
  event: z.string(),
  payload: z.record(z.string(), z.any()),
  created_at: z.number().optional()
});
