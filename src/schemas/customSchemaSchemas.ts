import { z } from 'zod';

export const contentFieldTypeSchema = z.enum([
  'text',
  'number',
  'date',
  'boolean',
  'image',
  'reference',
  'enum',
  'json',
  'richtext',
  'image_url',
  'JSON',
]);

export const customFieldDefinitionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Field name is required')
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, 'Field name must start with a letter or underscore and contain only alphanumeric characters'),
  type: contentFieldTypeSchema,
  label: z.string().optional(),
  required: z.boolean().default(false),
  defaultValue: z.any().optional(),
  options: z.array(z.string()).optional(),
  referenceTarget: z.string().optional(),
  validation: z
    .object({
      min: z.number().optional(),
      max: z.number().optional(),
      pattern: z.string().optional(),
    })
    .optional(),
  placeholder: z.string().optional(),
  helpText: z.string().optional(),
  isFilterable: z.boolean().optional(),
  isListVisible: z.boolean().optional(),
});

export const createCustomSchemaSchema = z.object({
  name: z.string().trim().min(2, 'Schema name is required'),
  slug: z
    .string()
    .trim()
    .min(2, 'Schema slug is required')
    .regex(/^[a-z0-9_-]+$/, 'Schema slug must be lowercase alphanumeric with hyphens or underscores'),
  description: z.string().optional(),
  icon: z.string().default('database'),
  fields: z
    .array(customFieldDefinitionSchema)
    .min(1, 'At least one field definition is required')
    .refine(
      (fields) => {
        const names = fields.map((f) => f.name.toLowerCase());
        return new Set(names).size === names.length;
      },
      { message: 'Field names within a schema must be unique' }
    ),
});

export const updateCustomSchemaSchema = z.object({
  name: z.string().trim().min(2).optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  fields: z
    .array(customFieldDefinitionSchema)
    .min(1)
    .refine(
      (fields) => {
        const names = fields.map((f) => f.name.toLowerCase());
        return new Set(names).size === names.length;
      },
      { message: 'Field names within a schema must be unique' }
    )
    .optional(),
});

export const createCustomRecordSchema = z.object({
  schemaId: z.string().min(1, 'Schema ID is required'),
  slug: z.string().optional(),
  data: z.record(z.string(), z.any()),
  published: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0)
});

export const flowTriggerTypeSchema = z.union([
  z.enum([
    'event',
    'schedule',
    'webhook',
    'form_submission',
    'manual',
    'order_created',
    'order_dispatched',
    'order_delivered',
    'stock_low',
    'abandoned_cart',
    'customer_signup',
    'review_received',
    'cron_schedule',
  ]),
  z.string(),
]);

export const flowNodeTypeSchema = z.enum([
  'trigger',
  'if_condition',
  'switch',
  'delay',
  'loop',
  'database_action',
  'send_email',
  'send_sms',
  'call_webhook',
  'call_function',
  'generate_ai',
  'update_inventory',
  'create_shipment',
  'create_refund',
]);

export const flowNodeSchema = z.object({
  id: z.string().min(1, 'Node ID is required'),
  type: flowNodeTypeSchema,
  name: z.string().optional(),
  config: z.record(z.string(), z.any()).default({}),
  position: z.object({ x: z.number(), y: z.number() }).optional(),
  next: z.string().optional(),
  branches: z.record(z.string(), z.string()).optional(),
});

export const flowEdgeSchema = z.object({
  id: z.string().min(1, 'Edge ID is required'),
  source: z.string().min(1, 'Source node ID is required'),
  target: z.string().min(1, 'Target node ID is required'),
  sourceHandle: z.string().optional(),
});

export const baseStoreFlowSchema = z.object({
  name: z.string().trim().min(2, 'Flow name is required'),
  description: z.string().optional(),
  triggerType: flowTriggerTypeSchema,
  triggerConfig: z.record(z.string(), z.any()).default({}),
  conditions: z.array(z.any()).default([]),
  actions: z.array(z.object({
    type: z.enum(['send_email', 'send_whatsapp', 'apply_discount', 'call_webhook', 'create_notification']),
    config: z.record(z.string(), z.any())
  })).optional(),
  nodes: z.array(flowNodeSchema).optional(),
  edges: z.array(flowEdgeSchema).optional(),
  version: z.number().int().optional(),
  isActive: z.boolean().default(true)
});

export const createStoreFlowSchema = baseStoreFlowSchema.refine(
  data => (data.nodes && data.nodes.length > 0) || (data.actions && data.actions.length > 0),
  { message: 'A flow must have either visual nodes or legacy actions defined.' }
);

export const functionTypeSchema = z.enum([
  'api_endpoint',
  'webhook_handler',
  'background_action',
  'loader',
  'hook_action',
  'API endpoint',
  'webhook handler',
  'background action',
  'loader',
  'hook action',
]);

export const functionMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ALL']);

export const createStoreFunctionSchema = z
  .object({
    name: z.string().trim().min(2, 'Function name is required'),
    slug: z.string().trim().min(2).optional(),
    description: z.string().optional(),
    functionType: functionTypeSchema.default('api_endpoint'),
    routePath: z.string().optional(),
    method: functionMethodSchema.default('POST'),
    inputSchema: z.record(z.string(), z.any()).optional(),
    outputSchema: z.record(z.string(), z.any()).optional(),
    code: z.string().optional(),
    codeDraft: z.string().optional(),
    permissions: z.array(z.string()).default([]),
    secrets: z.record(z.string(), z.string()).default({}),
    runtime: z.enum(['javascript', 'typescript']).default('javascript'),
    isActive: z.boolean().default(true),
    timeoutMs: z.coerce.number().int().positive().default(3000),
  })
  .refine((d) => d.code || d.codeDraft, { message: 'Function code is required' });

export const updateStoreFunctionSchema = z.object({
  name: z.string().trim().min(2).optional(),
  slug: z.string().trim().min(2).optional(),
  description: z.string().optional(),
  functionType: functionTypeSchema.optional(),
  routePath: z.string().optional(),
  method: functionMethodSchema.optional(),
  inputSchema: z.record(z.string(), z.any()).optional(),
  outputSchema: z.record(z.string(), z.any()).optional(),
  code: z.string().optional(),
  codeDraft: z.string().optional(),
  permissions: z.array(z.string()).optional(),
  secrets: z.record(z.string(), z.string()).optional(),
  runtime: z.enum(['javascript', 'typescript']).optional(),
  isActive: z.boolean().optional(),
  timeoutMs: z.coerce.number().int().positive().optional(),
});

export const deployFunctionSchema = z.object({
  approvedBy: z.string().min(1, 'Approver identity is required'),
  notes: z.string().optional(),
});

export const lintCodeSchema = z.object({
  code: z.string().min(1, 'Code is required'),
});

export const executeFunctionSchema = z.object({
  payload: z.record(z.string(), z.any()).default({}),
});

export const runCodeSchema = z.object({
  code: z.string().min(1, 'Code is required'),
  payload: z.record(z.string(), z.any()).default({}),
  timeoutMs: z.coerce.number().int().positive().max(10000).default(3000),
});

export const hookTargetTypeSchema = z.enum(['function', 'flow', 'webhook']);

export const hookFilterOperatorSchema = z.enum([
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
  'in',
  'exists',
]);

export const hookFilterConditionSchema = z.object({
  field: z.string().min(1, 'Filter field is required'),
  operator: hookFilterOperatorSchema,
  value: z.any().optional(),
});

export const hookRetryPolicySchema = z.object({
  maxRetries: z.coerce.number().int().min(1).max(10).default(1),
  backoffMs: z.coerce.number().int().min(0).default(500),
});

export const storeHookBaseSchema = z.object({
  name: z.string().optional(),
  eventType: z.string().trim().min(1, 'Event type is required'),
  targetType: hookTargetTypeSchema.default('function'),
  target: z.string().optional(),
  functionId: z.string().optional(),
  flowId: z.string().optional(),
  endpointUrl: z.string().optional(),
  filterCondition: z.union([hookFilterConditionSchema, z.array(hookFilterConditionSchema)]).optional(),
  retryPolicy: hookRetryPolicySchema.optional(),
  isActive: z.boolean().default(true),
});

export const createStoreHookSchema = storeHookBaseSchema.refine(
  (d) => d.target || d.functionId || d.flowId || d.endpointUrl,
  { message: 'A hook must specify a target (functionId, flowId, or endpointUrl).' }
);

export const updateStoreHookSchema = storeHookBaseSchema.partial();

export const dispatchHookSchema = z.object({
  eventType: z.string().trim().min(1, 'Event type is required'),
  payload: z.record(z.string(), z.any()).default({}),
});

export const routeTargetTypeSchema = z.enum([
  'page',
  'function',
  'redirect',
  'content_type',
  'api',
  'proxy',
]);

export const createCustomRouteSchema = z.object({
  pattern: z.string().min(1, 'Pattern is required').startsWith('/', 'Pattern must start with /').optional(),
  fromPath: z.string().min(1).startsWith('/').optional(),
  target: z.string().min(1, 'Target is required').optional(),
  toTarget: z.string().min(1).optional(),
  targetType: routeTargetTypeSchema.optional(),
  type: routeTargetTypeSchema.optional(),
  statusCode: z.coerce.number().int().optional(),
  redirectStatus: z.union([z.literal(301), z.literal(302)]).optional(),
  authRequired: z.boolean().default(false).optional(),
  isActive: z.boolean().default(true).optional(),
  priority: z.coerce.number().int().default(0).optional(),
}).refine(data => Boolean(data.pattern || data.fromPath), {
  message: 'Either pattern or fromPath is required',
  path: ['pattern'],
}).refine(data => Boolean(data.target || data.toTarget), {
  message: 'Either target or toTarget is required',
  path: ['target'],
});

export const updateCustomRouteSchema = z.object({
  pattern: z.string().min(1).startsWith('/').optional(),
  fromPath: z.string().min(1).startsWith('/').optional(),
  target: z.string().min(1).optional(),
  toTarget: z.string().min(1).optional(),
  targetType: routeTargetTypeSchema.optional(),
  type: routeTargetTypeSchema.optional(),
  statusCode: z.coerce.number().int().optional(),
  redirectStatus: z.union([z.literal(301), z.literal(302)]).optional(),
  authRequired: z.boolean().optional(),
  isActive: z.boolean().optional(),
  priority: z.coerce.number().int().optional(),
});

export const resolveRouteSchema = z.object({
  path: z.string().min(1, 'Path is required').startsWith('/', 'Path must start with /'),
});

export const updateCustomRecordSchema = z.object({
  slug: z.string().optional(),
  data: z.record(z.string(), z.any()).optional(),
  published: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
});

export const updateStoreFlowSchema = baseStoreFlowSchema.partial().extend({
  name: z.string().trim().min(2).optional(),
});

export const testFlowSchema = z.object({
  payload: z.record(z.string(), z.any()).default({}),
});

export const retryFlowRunSchema = z.object({
  fromStepId: z.string().optional(),
  fromNodeId: z.string().optional(),
});
