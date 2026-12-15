import { z } from 'zod';

export const sectionNodeSchema = z.object({
  id: z.string().min(1, 'Section ID is required'),
  component: z.string().min(1, 'Component name is required'),
  componentVersion: z.number().default(1),
  title: z.string().optional(),
  props: z.record(z.string(), z.any()).default({}),
  styles: z.record(z.string(), z.any()).default({}),
  metadata: z.record(z.string(), z.any()).default({}),
  bindings: z.record(z.string(), z.any()).default({}),
  responsive: z.record(z.string(), z.any()).default({})
});

export const pageDocumentSchema = z.object({
  schemaVersion: z.number().default(1),
  page: z.object({
    kind: z.string().default('page'),
    slug: z.string().min(1, 'Slug is required'),
    title: z.string().min(1, 'Page title is required')
  }),
  seo: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    socialImageAssetId: z.string().nullable().optional()
  }).optional(),
  sections: z.array(sectionNodeSchema).default([])
});

export const siteDocumentSchema = z.object({
  schemaVersion: z.number().default(1),
  storeId: z.string().min(1, 'Store ID is required'),
  siteName: z.string().min(1, 'Site name is required'),
  themeTokens: z.record(z.string(), z.any()).default({}),
  navigation: z.array(z.any()).default([]),
  pages: z.array(pageDocumentSchema).min(1, 'Site must contain at least one page')
});

export const aiBuilderPromptSchema = z.object({
  prompt: z.string().trim().min(2, 'Prompt must be at least 2 characters'),
  selectedNodeId: z.string().optional(),
  pageId: z.string().optional(),
  conversationHistory: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string()
  })).default([])
});

export const applyPatchProposalSchema = z.object({
  proposal: z.object({
    id: z.string().optional(),
    title: z.string().optional(),
    explanation: z.string().optional(),
    operations: z.array(z.object({
      op: z.enum(['add', 'replace', 'remove', 'move']),
      path: z.string(),
      value: z.any().optional(),
      from: z.string().optional()
    })).min(1, 'At least one patch operation is required')
  })
});

export const publishReleaseSchema = z.object({
  summary: z.string().default('Production storefront release'),
  author: z.string().default('seller')
});

export const offlineSyncMutationSchema = z.object({
  id: z.string().trim().min(1).max(160),
  entity: z.enum(['site', 'page', 'settings']),
  action: z.enum(['create', 'update', 'delete']),
  baseVersion: z.coerce.number().int().nonnegative().default(0),
  clientId: z.string().trim().min(1).max(160),
  clientTimestamp: z.string().trim().max(60).optional(),
  payload: z.any().optional()
});

export const offlineSyncRequestSchema = z.object({
  clientId: z.string().trim().min(1).max(160),
  baseVersion: z.coerce.number().int().nonnegative().default(0),
  mutations: z.array(offlineSyncMutationSchema).min(1, 'At least one mutation is required').max(200)
});
