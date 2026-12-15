import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email("A valid email address is required").max(254);
const storeIdSchema = z.string().trim().min(1, "storeId is required").max(120);

export const consentUpdateSchema = z.object({
  storeId: storeIdSchema,
  email: emailSchema,
  marketingConsent: z.boolean(),
  analyticsConsent: z.boolean().default(false),
  necessaryConsent: z.boolean().default(true),
  source: z.string().trim().max(120).default("storefront"),
  policyVersion: z.string().trim().max(40).default("2026-11"),
});

export const dataExportRequestSchema = z.object({
  storeId: storeIdSchema,
  email: emailSchema,
});

export const dataDeletionRequestSchema = z.object({
  storeId: storeIdSchema,
  email: emailSchema,
  reason: z.string().trim().max(500).optional(),
  confirm: z.literal(true, { message: "Deletion must be explicitly confirmed with confirm: true" }),
});

export const dataDeletionConfirmSchema = z.object({
  token: z.string().trim().min(20, "A valid deletion token is required").max(4_000),
});

export const cookieConsentQuerySchema = z.object({
  storeId: z.string().trim().max(120).optional(),
  returnTo: z.string().trim().max(500).optional(),
});

export type ConsentUpdateInput = z.infer<typeof consentUpdateSchema>;
export type DataExportRequestInput = z.infer<typeof dataExportRequestSchema>;
export type DataDeletionRequestInput = z.infer<typeof dataDeletionRequestSchema>;
