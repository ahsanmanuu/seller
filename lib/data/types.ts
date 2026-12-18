/**
 * Shared Data Transfer Objects and Domain Interfaces for Admin & Storefront Studio
 */

export interface ProductData {
  id: string;
  storeId?: string;
  name: string;
  title?: string;
  slug: string;
  handle?: string;
  description: string;
  price: number;
  basePrice?: number;
  comparePrice?: number | null;
  baseMrp?: number | null;
  currency: string;
  images: string | string[]; // JSON string array or string[]
  coverImageUrl?: string;
  imageDetails?: Array<{
    url: string;
    isCover: boolean;
    storageType: 'local_disk' | 'supabase_storage' | 'external';
    originalUrl?: string;
  }>;
  category: string;
  tags: string | string[]; // JSON string array or string[]
  featured: boolean;
  active: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  inventory?: {
    stockQuantity: number;
    stockStatus: string;
  } | null;
  stockQuantity?: number;
  stockStatus?: string;
  isFeatured?: boolean;
  isHotSelling?: boolean;
  isPopular?: boolean;
  importedFrom?: string;
  sourceUrl?: string;
  sourceDomain?: string;
  specifications?: Record<string, string>;
  compactSpecifications?: Record<string, string>;
  manufacturingInfo?: Record<string, string>;
  warrantyInfo?: Record<string, string>;
  supportInfo?: { phone?: string; whatsapp?: string; email?: string; hours?: string };
  rating?: number;
  reviewCount?: number;
  sku?: string;
  brand?: string;
  manufacturer?: string;
  packer?: string;
  importer?: string;
  material?: string;
  dimensions?: string;
  weight?: string;
  craftTechnique?: string;
  origin?: string;
  giTagStatus?: string;
  artisanGuild?: string;
  careInstructions?: string;
  certifiedPurity?: string;
  warranty?: string;
  warrantyDetails?: string;
  returnPolicy?: string;
  isCodAvailable?: boolean;
  dispatchTime?: string;
  deliveryTime?: string;
  supportPhone?: string;
  supportEmail?: string;
  supportWhatsapp?: string;
  supportHours?: string;
  storeAssuredTag?: string;
  materialIcon?: string;
  hsnCode?: string;
  gstRate?: number;
  videoUrl?: string;
  videoAspectRatio?: string;
  weightGrams?: number;
  dimensionsCm?: { length?: number; width?: number; height?: number };
}

export interface InventoryData {
  id: string;
  productId: string;
  sku: string;
  stockQuantity: number;
  stockStatus: string; // in_stock | low_stock | out_of_stock
  lowStockThreshold: number;
  updatedAt?: Date | string;
  product?: {
    id: string;
    storeId?: string;
    name: string;
    price: number;
    category: string;
  } | null;
}

export interface OrderItemData {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  price: number;
  product?: {
    id: string;
    name: string;
    category: string;
    price?: number;
  } | null;
}

export interface OrderData {
  id: string;
  storeId?: string;
  orderNumber?: string;
  awb?: string;
  customerName: string;
  email: string;
  phone?: string;
  status: string; // pending | confirmed | cancelled
  paymentStatus: string; // pending | paid | failed | refunded
  fulfillmentStatus: string; // unfulfilled | processing | shipped | delivered
  total: number;
  currency: string;
  shippingAddress?: {
    recipientName?: string;
    phone?: string;
    addressLine1?: string;
    addressLine2?: string;
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    pincode?: string;
    country?: string;
  };
  createdAt?: Date | string;
  updatedAt?: Date | string;
  items?: OrderItemData[];
}

export interface LogisticsMethodData {
  id: string;
  storeId?: string;
  name: string;
  cost: number;
  estimatedDays: string;
  freeAbove?: number | null;
  zones: string | string[];
  codAvailable: boolean;
  pickupAvailable: boolean;
  active: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface StoreSettingsData {
  id: string;
  storeId?: string;
  storeName: string;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  currency: string;
  locale: string;
  email: string;
  phone: string;
  address: string;
  socialLinks: string; // JSON string
  paymentMethods: string; // JSON string
  policies: string; // JSON string
  version: number;
  updatedAt?: Date | string;
}
