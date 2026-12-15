import { z } from 'zod';

export const createPaymentSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  amount: z.number().positive('Payment amount must be greater than 0'),
  currency: z.string().default('INR'),
  paymentMethod: z.string().default('UPI'),
  provider: z.string().default('razorpay'),
  providerPaymentId: z.string().optional(),
  customerEmail: z.string().email().optional(),
  customerName: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional().default({}),
});

export const createRefundSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  paymentId: z.string().optional(),
  amount: z.number().positive('Refund amount must be greater than 0'),
  reason: z.string().optional().default('Customer requested refund'),
  restock: z.boolean().optional().default(false),
  providerRefundId: z.string().optional(),
});

export const createPayoutSchema = z.object({
  amount: z.number().positive('Payout amount must be greater than 0'),
  currency: z.string().default('INR'),
  bankDetails: z.object({
    bankName: z.string().min(1, 'Bank name is required'),
    accountNumber: z.string().min(5, 'Account number is required'),
    ifsc: z.string().min(4, 'IFSC code is required'),
    holderName: z.string().min(1, 'Account holder name is required'),
  }).optional(),
  scheduledFor: z.string().optional(),
});

export const transactionQuerySchema = z.object({
  orderId: z.string().optional(),
  paymentId: z.string().optional(),
  type: z.enum(['payment', 'refund', 'payout', 'fee', 'adjustment', 'ALL']).optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const ledgerQuerySchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

