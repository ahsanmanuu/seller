import { z } from 'zod';

/* =========================================================================
 * 1. BLOCK SCHEMAS (Recursive Block Tree)
 * ========================================================================= */

export const visibilityRuleSchema = z.object({
  device: z.enum(['all', 'desktop', 'tablet', 'mobile']).optional().default('all'),
  userRole: z.enum(['all', 'customer', 'guest']).optional().default('all'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  customCondition: z.string().optional(),
});

export const dataBindingSchema = z.object({
  type: z.enum(['product', 'collection', 'content_entry', 'form']),
  targetId: z.string().optional(),
  fieldMap: z.record(z.string(), z.string()).optional(),
  query: z
    .object({
      limit: z.number().int().positive().optional(),
      sort: z.string().optional(),
      filter: z.record(z.string(), z.any()).optional(),
    })
    .optional(),
});

export const blockStylesSchema = z.record(z.string(), z.any()).optional().default({});

// Base block schema for lazy recursive typing
export const baseBlockNodeSchema = z.object({
  id: z.string().min(1, 'Block ID is required'),
  type: z.string().min(1, 'Block type is required'),
  props: z.record(z.string(), z.any()).optional().default({}),
  styles: blockStylesSchema,
  visibilityRules: z.array(visibilityRuleSchema).optional(),
  dataBindings: z.array(dataBindingSchema).optional(),
});

export type BlockNodeType = z.infer<typeof baseBlockNodeSchema> & {
  children?: BlockNodeType[];
};

export const blockNodeSchema: z.ZodType<BlockNodeType> = baseBlockNodeSchema.extend({
  children: z.lazy(() => z.array(blockNodeSchema)).optional(),
});

/* =========================================================================
 * 2. PAGE SCHEMAS
 * ========================================================================= */

export const createEditorPageSchema = z.object({
  title: z.string().min(1, 'Page title is required'),
  slug: z.string().min(1, 'Page slug is required'),
  path: z.string().min(1, 'Page route path is required'),
  pageKind: z.string().default('page'),
  blocks: z.array(blockNodeSchema).optional().default([]),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
      ogImage: z.string().url().optional(),
    })
    .optional(),
});

export const updateEditorPageSchema = z.object({
  title: z.string().optional(),
  path: z.string().optional(),
  blocks: z.array(blockNodeSchema).optional(),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
      ogImage: z.string().url().optional(),
    })
    .optional(),
  isPublished: z.boolean().optional(),
});

/* =========================================================================
 * 3. THEME TOKENS & VERSION SCHEMAS
 * ========================================================================= */

export const themeColorsSchema = z.object({
  primary: z.string().min(1, 'Primary color is required'),
  secondary: z.string().min(1, 'Secondary color is required'),
  accent: z.string().min(1, 'Accent color is required'),
  surfaceFloor: z.string().min(1, 'Surface floor color is required'),
  surfaceCard: z.string().min(1, 'Surface card color is required'),
  textPrimary: z.string().min(1, 'Text primary color is required'),
  textSecondary: z.string().min(1, 'Text secondary color is required'),
  border: z.string().min(1, 'Border color is required'),
  muted: z.string().optional(),
});

export const themeFontsSchema = z.object({
  headlineFont: z.string().min(1, 'Headline font is required'),
  bodyFont: z.string().min(1, 'Body font is required'),
  monoFont: z.string().optional(),
  fontSizeBase: z.string().optional().default('16px'),
  fontScale: z.string().optional().default('1.25'),
});

export const themeSpacingSchema = z.object({
  base: z.string().default('4px'),
  scale: z.string().optional(),
  sectionPadding: z.string().optional().default('4rem 2rem'),
  containerMaxWidth: z.string().optional().default('1280px'),
});

export const themeBorderRadiusSchema = z.object({
  none: z.string().default('0px'),
  small: z.string().default('4px'),
  medium: z.string().default('8px'),
  large: z.string().default('16px'),
  pill: z.string().default('9999px'),
});

export const themeShadowsSchema = z.object({
  none: z.string().default('none'),
  small: z.string().default('0 1px 2px 0 rgba(0, 0, 0, 0.05)'),
  medium: z.string().default('0 4px 6px -1px rgba(0, 0, 0, 0.1)'),
  large: z.string().default('0 10px 15px -3px rgba(0, 0, 0, 0.1)'),
});

export const themeButtonStylesSchema = z.object({
  borderRadius: z.string().default('8px'),
  shadow: z.string().default('none'),
  padding: z.string().default('0.75rem 1.5rem'),
  fontWeight: z.string().default('600'),
  hoverTransition: z.string().optional().default('all 0.2s ease-in-out'),
});

export const themeTokensSchema = z.object({
  colors: themeColorsSchema,
  fonts: themeFontsSchema,
  spacing: themeSpacingSchema,
  borderRadius: themeBorderRadiusSchema,
  shadows: themeShadowsSchema,
  buttonStyles: themeButtonStylesSchema,
  customCss: z.string().optional(),
});

export const updateThemeDraftSchema = z.object({
  themeId: z.string().optional(),
  tokens: themeTokensSchema.partial().optional(),
  overrides: z.record(z.string(), z.any()).optional(),
  name: z.string().optional(),
});

export const createThemeVersionSchema = z.object({
  name: z.string().min(1, 'Version name is required'),
  tokens: themeTokensSchema,
  themeId: z.string().optional(),
});

/* =========================================================================
 * 4. NAVIGATION SCHEMAS
 * ========================================================================= */

export const navigationItemSchema: z.ZodType<any> = z.lazy(() =>
  z.object({
    id: z.string().min(1, 'Item ID is required'),
    label: z.string().min(1, 'Label is required'),
    url: z.string().min(1, 'URL is required'),
    target: z.enum(['_self', '_blank']).optional().default('_self'),
    children: z.array(navigationItemSchema).optional(),
  })
);

export const saveNavigationSchema = z.object({
  name: z.string().min(1, 'Navigation menu name is required'),
  handle: z.string().min(1, 'Navigation handle is required'),
  items: z.array(navigationItemSchema).default([]),
});

