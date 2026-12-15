import { z } from "zod";

export const linkedinLeadSchema = z
  .object({
    storeId: z.string().trim().max(120).default("store_artisan_01"),
    customerName: z.string().trim().max(160).optional(),
    customerHandle: z.string().trim().max(160).optional(),
    customerEmail: z.string().trim().email().max(254).optional(),
    customerPhone: z.string().trim().max(30).optional(),
    query: z.string().trim().max(2_000).optional(),
    leadId: z.string().trim().max(160).optional(),
  })
  .passthrough();

export const shiprocketWebhookSchema = z
  .object({
    storeId: z.string().trim().max(120).optional(),
    awb: z.string().trim().max(120).optional(),
    order_id: z.union([z.string(), z.number()]).optional(),
    current_status: z.string().trim().max(120).optional(),
    status: z.string().trim().max(120).optional(),
    event_id: z.string().trim().max(160).optional(),
  })
  .passthrough();

export const shopifyWebhookSchema = z
  .object({
    storeId: z.string().trim().max(120).optional(),
    id: z.union([z.string(), z.number()]).optional(),
    order_number: z.union([z.string(), z.number()]).optional(),
    email: z.string().trim().max(254).optional(),
    total_price: z.union([z.string(), z.number()]).optional(),
    financial_status: z.string().trim().max(60).optional(),
    line_items: z.array(z.record(z.string(), z.any())).max(500).optional(),
  })
  .passthrough();

export const razorpayWebhookEventSchema = z
  .object({
    event: z.string().trim().min(1).max(120),
    payload: z.record(z.string(), z.any()),
    created_at: z.number().optional(),
    storeId: z.string().trim().max(120).optional(),
  })
  .passthrough();
