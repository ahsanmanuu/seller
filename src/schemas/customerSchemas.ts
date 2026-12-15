import { z } from 'zod';

export const customerAddressInputSchema = z.object({
  label: z.string().optional().default('Home'),
  recipientName: z.string().min(1, 'Recipient name is required'),
  phone: z.string().min(5, 'Phone number is required'),
  addressLine1: z.string().min(1, 'Address line 1 is required'),
  addressLine2: z.string().optional(),
  landmark: z.string().optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  pincode: z.string().min(3, 'Pincode is required'),
  country: z.string().optional().default('India'),
  isDefault: z.boolean().optional().default(false),
});

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required'),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().min(5, 'Valid phone number is required'),
  avatar: z.string().url().optional(),
  city: z.string().optional().default(''),
  state: z.string().optional(),
  pincode: z.string().optional(),
  address: z.string().optional(),
  tags: z.array(z.string()).optional().default([]),
  marketingConsent: z.boolean().optional().default(false),
  analyticsConsent: z.boolean().optional().default(false),
  notes: z.string().optional(), // initial note if provided
  initialOrderAmount: z.number().nonnegative().optional(),
});

export const updateCustomerSchema = z.object({
  name: z.string().trim().min(1).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().min(5).optional(),
  avatar: z.string().url().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'BLOCKED', 'VERIFICATION_PENDING']).optional(),
  segment: z.enum(['VIP_WHALE', 'REPEAT_CHAMPION', 'FIRST_TIME', 'AT_RISK', 'SUSPICIOUS']).optional(),
  tags: z.array(z.string()).optional(),
  marketingConsent: z.boolean().optional(),
  analyticsConsent: z.boolean().optional(),
  fraudRiskScore: z.number().min(0).max(100).optional(),
  isSuspicious: z.boolean().optional(),
  loyaltyTier: z.enum(['BRONZE', 'SILVER', 'GOLD', 'PLATINUM_ROYAL']).optional(),
});

export const addCustomerNoteSchema = z.object({
  content: z.string().trim().min(1, 'Note content cannot be empty'),
  authorId: z.string().optional(),
  authorName: z.string().optional().default('Seller Staff'),
});

export const customerRefundRequestSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  amount: z.number().positive('Refund amount must be positive'),
  reason: z.string().optional().default('Merchant customer refund'),
  restock: z.boolean().optional().default(false),
});

export const gdprRequestSchema = z.object({
  type: z.enum(['export', 'delete']).default('delete'),
  reason: z.string().optional().default('Customer GDPR erasure request'),
  anonymizeOnly: z.boolean().optional().default(true),
});

export const customerQuerySchema = z.object({
  search: z.string().optional(),
  segment: z.string().optional(),
  status: z.string().optional(),
  loyaltyTier: z.string().optional(),
  city: z.string().optional(),
  minSpent: z.coerce.number().optional(),
  maxSpent: z.coerce.number().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  sortBy: z.enum(['name', 'email', 'totalSpent', 'ordersCount', 'createdAt', 'lastOrderDate']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

