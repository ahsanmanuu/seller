import { z } from 'zod';

/** -------------------------------------------------
 *  Store schemas
 * ------------------------------------------------- */
export const createStoreSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  slug: z.string().min(1, 'Slug is required').regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric and hyphens'),
  category: z.string().min(1, 'Category is required'),
  categorySlug: z.string().min(1, 'Category slug is required').regex(/^[a-z0-9-]+$/),
  categoryDisplayName: z.string().min(1, 'Category display name is required'),
  isPopular: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  customDomain: z.string().optional(),
  gstin: z.string().optional(),
  pan: z.string().optional(),
  bankDetails: z.object({
    bankName: z.string().optional(),
    accountNumber: z.string().optional(),
    ifsc: z.string().optional(),
    holderName: z.string().optional(),
  }).optional(),
  themeConfig: z.object({
    primaryColor: z.string().default('#10b981'),
    secondaryColor: z.string().default('#8b5cf6'),
    fontFamily: z.string().default('Space Grotesk'),
    headlineFont: z.string().default('Space Grotesk'),
    bodyFont: z.string().default('Geist'),
    monoFont: z.string().default('JetBrains Mono'),
    fontScale: z.string().default('16px'),
    letterSpacing: z.string().default('-0.02em'),
    preset: z.string().default('Neo-Grotesque'),
    bannerUrl: z.string().default(''),
    whatsappNumber: z.string().default('+919876543210'),
  }).optional(),
});

export const updateStoreSchema = createStoreSchema.partial();

/** -------------------------------------------------
 *  Address schemas
 * ------------------------------------------------- */
export const addressSchema = z.object({
  street: z.string().min(1, 'Street is required'),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  pincode: z.string().min(1, 'Pincode is required'),
  country: z.string().default('India'),
  coordinates: z.object({
    lat: z.number().optional(),
    lng: z.number().optional(),
  }).optional(),
});

/** -------------------------------------------------
 *  Feedback rating schema
 * ------------------------------------------------- */
export const feedbackRateSchema = z.object({
  productQuality: z.number().min(1).max(5).default(5),
  deliveryTime: z.number().min(1).max(5).default(5),
  valueForMoney: z.number().min(1).max(5).default(5),
  customerSupport: z.number().min(1).max(5).default(5),
  afterSalesService: z.number().min(1).max(5).default(5),
  comment: z.string().max(500).optional(),
});

/** -------------------------------------------------
 *  Buyer auth schemas
 * ------------------------------------------------- */
export const buyerLoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const buyerRegisterSchema = z.object({
  email: z.string().email('Invalid email address'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

/** -------------------------------------------------
 *  Order create (guest) schema
 * ------------------------------------------------- */
export const guestOrderSchema = z.object({
  customer: z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email('Invalid email'),
    phone: z.string().min(1, 'Phone is required'),
    address: z.string().min(1, 'Address is required'),
    city: z.string().min(1, 'City is required'),
    pincode: z.string().min(1, 'Pincode is required'),
    country: z.string().default('India'),
  }),
  storeId: z.string().min(1, 'Store ID is required'),
  items: z.array(
    z.object({
      productId: z.string().min(1),
      quantity: z.number().int().min(1),
    })
  ).min(1, 'At least one item is required'),
});

/** -------------------------------------------------
 *  Compliance consent schema
 * ------------------------------------------------- */
export const consentSchema = z.object({
  storeId: z.string().min(1),
  email: z.string().email(),
  marketingConsent: z.boolean(),
  analyticsConsent: z.boolean(),
  necessaryConsent: z.boolean(),
  source: z.string().optional(),
  policyVersion: z.string().optional(),
});

/** -------------------------------------------------
 *  Export a convenience type helper
 * ------------------------------------------------- */
export type { z };

export {};