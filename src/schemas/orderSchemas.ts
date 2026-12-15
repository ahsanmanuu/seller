import { z } from 'zod';

export const orderItemSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  title: z.string().min(1, 'Item title is required'),
  sku: z.string().optional(),
  quantity: z.coerce.number().int().positive('Quantity must be at least 1'),
  unitPrice: z.coerce.number().nonnegative('Unit price must be non-negative')
});

export const customerAddressSchema = z.object({
  street: z.string().min(3, 'Street address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, 'A valid 6-digit Indian PIN code is required')
});

export const checkoutOrderSchema = z.object({
  storeId: z.string().default('store_artisan_01'),
  customerName: z.string().trim().min(2, 'Customer name is required'),
  customerEmail: z.string().trim().email('Valid customer email is required'),
  customerPhone: z.string().trim().min(10, 'Valid 10-digit mobile number is required'),
  shippingAddress: customerAddressSchema,
  items: z.array(orderItemSchema).min(1, 'Order must contain at least one item'),
  paymentMethod: z.enum(['UPI', 'COD', 'RAZORPAY', 'CARD', 'NETBANKING']).default('UPI')
});

export const dispatchOrderSchema = z.object({
  carrier: z.enum(['BlueDart', 'Delhivery', 'Shadowfax', 'Xpressbees', 'IndiaPost', 'StandardAir']),
  awbNumber: z.string().optional(),
  pickupDate: z.string().optional()
});

export const cancelOrderSchema = z.object({
  reason: z.string().min(3, 'Cancellation reason is required'),
  restockInventory: z.boolean().default(true),
  refundInitiated: z.boolean().default(true)
});

