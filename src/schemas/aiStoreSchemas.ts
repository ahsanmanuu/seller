/**
 * Flow 21: AI-Assisted Store Building Schemas
 *
 * Strict Zod validation schemas for all 11 AI generation actions:
 *   1. generate_page_layout
 *   2. generate_section
 *   3. rewrite_copy
 *   4. generate_theme
 *   5. generate_seo
 *   6. generate_product_description
 *   7. generate_content_type
 *   8. generate_flow
 *   9. generate_hook
 *  10. generate_function_draft
 *  11. generate_insights
 */

import { z } from 'zod';

export const aiStoreActionSchema = z.enum([
  'generate_page_layout',
  'generate_section',
  'rewrite_copy',
  'generate_theme',
  'generate_seo',
  'generate_product_description',
  'generate_content_type',
  'generate_flow',
  'generate_hook',
  'generate_function_draft',
  'generate_insights',
]);

// 1. generate_page_layout
export const pageLayoutOutputSchema = z.object({
  pageTitle: z.string().min(1),
  slug: z.string().min(1),
  seo: z.object({
    title: z.string(),
    description: z.string(),
  }).optional(),
  blocks: z.array(
    z.object({
      id: z.string().min(1),
      type: z.string().min(1),
      props: z.record(z.string(), z.any()).default({}),
      styles: z.record(z.string(), z.any()).optional(),
      children: z.array(z.any()).optional(),
    })
  ).min(1, 'Page layout must contain at least 1 block'),
});

// 2. generate_section
export const sectionOutputSchema = z.object({
  sectionType: z.string().min(1),
  title: z.string().min(1),
  props: z.record(z.string(), z.any()).default({}),
  styles: z.record(z.string(), z.any()).default({}),
  children: z.array(z.any()).optional(),
});

// 3. rewrite_copy
export const rewriteCopyOutputSchema = z.object({
  original: z.string(),
  revised: z.string().min(1),
  tone: z.string().min(1),
  headlineOptions: z.array(z.string()).min(1),
  bodyCopy: z.string(),
});

// 4. generate_theme
export const themeOutputSchema = z.object({
  themeName: z.string().min(1),
  tokens: z.object({
    primaryColor: z.string(),
    secondaryColor: z.string().optional(),
    accentColor: z.string().optional(),
    backgroundColor: z.string().optional(),
    textColor: z.string().optional(),
    fontFamily: z.string().optional(),
    borderRadius: z.string().optional(),
    buttonStyle: z.string().optional(),
  }),
});

// 5. generate_seo
export const seoOutputSchema = z.object({
  metaTitle: z.string().min(1).max(100),
  metaDescription: z.string().min(1).max(300),
  keywords: z.array(z.string()).min(1),
  canonicalUrl: z.string().optional(),
  ogImage: z.string().optional(),
});

// 6. generate_product_description
export const productDescriptionOutputSchema = z.object({
  title: z.string().min(1),
  shortDescription: z.string().min(1),
  fullDescription: z.string().min(1),
  highlights: z.array(z.string()).min(1),
  careInstructions: z.string().optional(),
  suggestedTags: z.array(z.string()).default([]),
});

// 7. generate_content_type
export const contentTypeOutputSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional(),
  fields: z.array(
    z.object({
      name: z.string().min(1),
      type: z.enum(['text', 'number', 'date', 'boolean', 'image', 'reference', 'enum', 'json']),
      required: z.boolean().default(false),
      options: z.array(z.string()).optional(),
      referenceTarget: z.string().optional(),
      description: z.string().optional(),
    })
  ).min(1, 'Content type must have at least one field'),
});

// 8. generate_flow
export const flowOutputSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  triggerType: z.string().min(1),
  nodes: z.array(
    z.object({
      id: z.string().min(1),
      type: z.string().min(1),
      name: z.string().optional(),
      config: z.record(z.string(), z.any()).default({}),
      next: z.string().optional(),
      branches: z.record(z.string(), z.string()).optional(),
    })
  ).min(1),
  edges: z.array(z.any()).optional(),
});

// 9. generate_hook
export const hookOutputSchema = z.object({
  name: z.string().min(1),
  eventType: z.string().min(1),
  targetType: z.enum(['function', 'flow', 'webhook']),
  target: z.string().min(1),
  filterCondition: z.any().optional(),
  retryPolicy: z.object({
    maxRetries: z.number().int().min(1).max(10).default(1),
    backoffMs: z.number().int().min(10).default(500),
  }).optional(),
});

// 10. generate_function_draft
export const functionDraftOutputSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  functionType: z.enum(['api_endpoint', 'webhook_handler', 'background_action', 'loader', 'hook_action']),
  code: z.string().min(10, 'Function code must contain valid logic'),
  inputSchema: z.record(z.string(), z.any()).optional(),
  outputSchema: z.record(z.string(), z.any()).optional(),
});

// 11. generate_insights
export const insightsOutputSchema = z.object({
  summary: z.string().min(1),
  observations: z.array(z.string()).min(1),
  recommendations: z.array(
    z.object({
      action: z.string().min(1),
      impact: z.enum(['high', 'medium', 'low']),
      rationale: z.string().min(1),
    })
  ).min(1),
  metrics: z.record(z.string(), z.any()).optional(),
});

// Request Schemas
export const createAIProposalSchema = z.object({
  action: aiStoreActionSchema,
  prompt: z.string().trim().min(3, 'Prompt is required'),
  targetId: z.string().optional(),
  options: z.record(z.string(), z.any()).optional(),
});

export const acceptAIProposalSchema = z.object({
  reviewerId: z.string().min(1, 'Reviewer identity is required'),
  approvalNotes: z.string().optional(),
});

export const rejectAIProposalSchema = z.object({
  reviewerId: z.string().min(1, 'Reviewer identity is required'),
  reason: z.string().min(1, 'Rejection reason is required'),
});

