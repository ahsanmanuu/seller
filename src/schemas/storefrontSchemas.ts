import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email("A valid email address is required").max(254);
const phoneSchema = z
  .string()
  .trim()
  .min(7, "A valid mobile number is required")
  .max(20)
  .regex(/^\+?[0-9][0-9\s-]{6,18}$/, "A valid mobile number is required");

export const checkoutCustomerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(120),
  email: emailSchema,
  phone: phoneSchema,
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "A valid 6-digit Indian pincode is required").optional(),
  country: z.string().trim().max(80).optional(),
});

export const checkoutPurchaseSchema = z.object({
  storeId: z.string().trim().min(1).max(120),
  productId: z.string().trim().min(1).max(120),
  quantity: z.coerce.number().int().min(1).max(999).default(1),
  promoCode: z.string().trim().max(60).optional(),
  checkoutType: z.string().trim().max(40).optional(),
  customer: checkoutCustomerSchema,
  payment: z
    .object({
      method: z.enum(["UPI", "COD", "CREDIT_CARD", "NET_BANKING", "WALLET"]).default("UPI"),
      utr: z.string().trim().max(80).optional(),
    })
    .optional(),
  consent: z
    .object({
      marketing: z.boolean().default(false),
      analytics: z.boolean().default(false),
      termsAccepted: z.boolean().default(true),
    })
    .optional(),
});

export const storefrontOrderSchema = z.object({
  customer: checkoutCustomerSchema,
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(999).default(1),
      })
    )
    .min(1, "At least one item is required")
    .max(100),
  subtotal: z.coerce.number().nonnegative().optional(),
  discount: z.coerce.number().nonnegative().default(0),
  taxAmount: z.coerce.number().nonnegative().optional(),
  totalAmount: z.coerce.number().nonnegative().optional(),
  paymentMethod: z.enum(["UPI", "COD", "CREDIT_CARD", "NET_BANKING", "WALLET"]).default("UPI"),
});

export const buyerRegisterSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  phone: phoneSchema,
  password: z.string().min(6, "Password must be at least 6 characters").max(200),
});

export const buyerLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

export const chatMessageSchema = z.object({
  message: z.string().trim().min(1, "Message is required").max(2_000),
});

export const couponValidationSchema = z.object({
  code: z.string().trim().min(1, "Coupon code is required").max(60),
  subtotal: z.coerce.number().nonnegative().default(0),
});

export const addressCreateSchema = z.object({
  email: emailSchema.optional(),
  customerEmail: emailSchema.optional(),
  name: z.string().trim().max(120).optional(),
  recipientName: z.string().trim().max(120).optional(),
  phone: phoneSchema.optional(),
  addressLine1: z.string().trim().min(3, "Address line 1 is required").max(300),
  addressLine2: z.string().trim().max(300).optional(),
  city: z.string().trim().min(1, "City is required").max(120),
  state: z.string().trim().min(1, "State is required").max(120),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "A valid 6-digit pincode is required"),
  country: z.string().trim().max(80).default("India"),
  label: z.string().trim().max(40).optional(),
});

export const reviewSubmissionSchema = z.object({
  customerName: z.string().trim().min(1).max(120),
  customerEmail: emailSchema,
  productId: z.string().trim().min(1).max(120),
  orderId: z.string().trim().max(120).optional(),
  overallRating: z.coerce.number().min(1).max(5),
  title: z.string().trim().max(160).optional(),
  comment: z.string().trim().min(3).max(4_000),
});

export const feedbackRateSchema = z.object({
  productQuality: z.coerce.number().min(1).max(5).optional(),
  deliveryTime: z.coerce.number().min(1).max(5).optional(),
  valueForMoney: z.coerce.number().min(1).max(5).optional(),
  customerSupport: z.coerce.number().min(1).max(5).optional(),
  afterSalesService: z.coerce.number().min(1).max(5).optional(),
});
