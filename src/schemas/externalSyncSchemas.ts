import { z } from 'zod';

/* =========================================================================
 * 1. RESOURCE VALIDATION SCHEMAS (All 8 Supported Resources)
 * ========================================================================= */

// 1. Store Details
export const externalStoreSchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  name: z.string().min(1, 'Store name is required'),
  slug: z.string().optional(),
  category: z.string().optional(),
  categorySlug: z.string().optional(),
  description: z.string().optional(),
  customDomain: z.string().optional(),
  gstin: z.string().optional(),
  pan: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']).default('ACTIVE'),
  themeId: z.string().optional(),
  settings: z.record(z.string(), z.any()).optional(),
  metadata: z.record(z.string(), z.any()).optional(),
  updated_at: z.string().optional(),
});

// 2. Products
export const externalProductSchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  title: z.string().min(1, 'title is required'),
  handle: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  collections: z.array(z.string()).optional(),
  pricing: z
    .object({
      base_price: z.number().nonnegative().optional(),
      sale_price: z.number().nonnegative().nullable().optional(),
    })
    .optional(),
  variants: z
    .array(
      z.object({
        external_id: z.string().optional(),
        sku: z.string().optional(),
        name: z.string().optional(),
        price: z.number().nonnegative().optional(),
        stock_quantity: z.number().int().nonnegative().optional(),
        options: z.record(z.string(), z.string()).optional(),
      })
    )
    .optional(),
  images: z
    .array(
      z.object({
        external_id: z.string().optional(),
        url: z.string().url(),
        alt: z.string().optional(),
        position: z.number().int().nonnegative().default(0),
      })
    )
    .optional(),
  inventory: z.number().int().nonnegative().optional(),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
    })
    .optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('ACTIVE'),
  updated_at: z.string().optional(),
});

// 3. Categories
export const externalCategorySchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  name: z.string().min(1, 'Category name is required'),
  slug: z.string().optional(),
  description: z.string().optional(),
  parent_id: z.string().optional(),
  image_url: z.string().url().optional(),
  is_active: z.boolean().default(true),
  metadata: z.record(z.string(), z.any()).optional(),
  updated_at: z.string().optional(),
});

// 4. Collections
export const externalCollectionSchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  name: z.string().min(1, 'Collection name is required'),
  slug: z.string().optional(),
  description: z.string().optional(),
  product_ids: z.array(z.string()).optional(),
  image_url: z.string().url().optional(),
  is_published: z.boolean().default(true),
  metadata: z.record(z.string(), z.any()).optional(),
  updated_at: z.string().optional(),
});

// 5. Customers
export const externalCustomerSchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  name: z.string().min(1, 'Customer name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
  address: z.string().optional(),
  addresses: z
    .array(
      z.object({
        type: z.enum(['HOME', 'WORK', 'OTHER']).default('HOME'),
        street: z.string(),
        city: z.string(),
        state: z.string(),
        pincode: z.string(),
        isDefault: z.boolean().default(false),
      })
    )
    .optional(),
  notes: z.string().optional(),
  tags: z.array(z.string()).optional(),
  marketingConsent: z.boolean().default(false),
  lifetimeValue: z.number().nonnegative().optional(),
  updated_at: z.string().optional(),
});

// 6. Orders
export const externalOrderSchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  order_number: z.string().optional(),
  customer: z.object({
    name: z.string(),
    email: z.string().email(),
    phone: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
  }),
  items: z
    .array(
      z.object({
        external_id: z.string().optional(),
        sku: z.string().optional(),
        title: z.string(),
        quantity: z.number().int().positive(),
        unit_price: z.number().nonnegative(),
      })
    )
    .min(1, 'Order must contain at least one item'),
  total: z.number().nonnegative('Total must be non-negative'),
  subtotal: z.number().nonnegative().optional(),
  tax: z.number().nonnegative().default(0),
  shipping: z.number().nonnegative().default(0),
  discount: z.number().nonnegative().default(0),
  currency: z.string().default('INR'),
  payment_method: z.string().default('UPI'),
  payment_status: z
    .enum(['pending', 'partially_paid', 'paid', 'refunded', 'failed', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'])
    .default('paid'),
  order_status: z.string().default('CONFIRMED'),
  updated_at: z.string().optional(),
});

// 7. Transactions
export const externalTransactionSchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  order_id: z.string().optional(),
  type: z.enum(['payment', 'refund', 'payout', 'fee', 'adjustment', 'PAYMENT', 'REFUND', 'PAYOUT', 'FEE']),
  amount: z.number(),
  currency: z.string().default('INR'),
  status: z.enum(['completed', 'pending', 'failed', 'SUCCESS', 'PENDING', 'FAILED']).default('completed'),
  gateway: z.string().optional(),
  payment_method: z.string().optional(),
  description: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
  updated_at: z.string().optional(),
});

// 8. Shipments
export const externalShipmentSchema = z.object({
  external_id: z.string().min(1, 'external_id is required'),
  order_id: z.string().min(1, 'order_id is required'),
  carrier: z.string().min(1, 'carrier is required'),
  tracking_number: z.string().min(1, 'tracking_number is required'),
  tracking_url: z.string().url().optional(),
  status: z
    .enum([
      'PENDING',
      'SHIPPED',
      'IN_TRANSIT',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'FAILED',
      'RETURNED',
      'RTO_INITIATED',
    ])
    .default('SHIPPED'),
  estimated_delivery: z.string().optional(),
  actual_delivery: z.string().optional(),
  events: z
    .array(
      z.object({
        status: z.string(),
        location: z.string().optional(),
        timestamp: z.string(),
        notes: z.string().optional(),
      })
    )
    .optional(),
  updated_at: z.string().optional(),
});

/* =========================================================================
 * 2. SYNC REQUEST SCHEMAS (Push, Pull, File Import, Conflicts)
 * ========================================================================= */

export const syncResourceEnum = z.enum([
  'store-details',
  'products',
  'categories',
  'collections',
  'customers',
  'orders',
  'transactions',
  'shipments',
]);

export const syncPushRequestSchema = z.object({
  source: z.string().min(1, 'source is required'),
  resource: syncResourceEnum,
  records: z.array(z.record(z.string(), z.any())).min(1, 'At least one record is required'),
  idempotencyKey: z.string().optional(),
  conflictStrategy: z.enum(['last_write_wins', 'manual']).default('last_write_wins'),
});

export const syncPullRequestSchema = z.object({
  sourceId: z.string().min(1, 'sourceId is required'),
  resource: syncResourceEnum.optional(),
  overrideUrl: z.string().url().optional(),
});

export const syncFileImportRequestSchema = z.object({
  source: z.string().min(1, 'source is required'),
  resource: syncResourceEnum,
  fileContent: z.string().min(1, 'fileContent is required'),
  fileFormat: z.enum(['csv', 'json']).default('json'),
  idempotencyKey: z.string().optional(),
  conflictStrategy: z.enum(['last_write_wins', 'manual']).default('last_write_wins'),
});

export const resolveConflictRequestSchema = z.object({
  resolution: z.enum(['last_write_wins', 'keep_current', 'custom_merge']),
  mergedPayload: z.record(z.string(), z.any()).optional(),
  notes: z.string().optional(),
});

export const createExternalSourceRequestSchema = z.object({
  name: z.string().min(1, 'Source name is required'),
  type: z.enum(['push', 'pull', 'file', 'api', 'webhook']).default('push'),
  endpointUrl: z.string().url().optional(),
  pullSchedule: z.string().optional(),
  hmacSecret: z.string().optional(),
  apiKey: z.string().optional(),
  headers: z.record(z.string(), z.string()).optional(),
  conflictStrategy: z.enum(['last_write_wins', 'manual']).default('last_write_wins'),
  isActive: z.boolean().default(true),
});

