export interface SellerFeedbackScore {
  productQuality: number;        // e.g. 4.96 (out of 5.0)
  deliveryTime: number;          // e.g. 4.88 (out of 5.0)
  valueForMoney: number;         // e.g. 4.94 (out of 5.0)
  customerSupport: number;       // e.g. 4.98 (out of 5.0)
  afterSalesService: number;     // e.g. 4.92 (out of 5.0)
  overallScore: number;          // Weighted composite rating (e.g. 4.94)
  totalReviews: number;          // e.g. 1428
  positiveFeedbackPercent: number; // e.g. 99.1%
  onTimeDeliveryRate: number;    // e.g. 99.4%
  avgDeliveryDays: string;       // e.g. "1.8 Days"
  supportResolutionSecs: string; // e.g. "< 12s"
  rtoRate: string;               // e.g. "0.3%"
  verifiedPurchaseCount: number; // e.g. 1380
  lastCalculatedAt: string;
}

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  description: string;
  storeCount: number;
  isTrending?: boolean;
  isPopular?: boolean;
  featuredStoreSlugs: string[];
  parentId?: string;
  imageUrl?: string;
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoreBankDetails {
  bankName: string;
  accountNumber: string;
  ifsc: string;
  accountType: string;
  holderName: string;
  pennyDropVerified: boolean;
  pennyDropRef?: string;
}

export interface ChannelStats {
  channel: 'whatsapp' | 'telegram' | 'facebook' | 'instagram' | 'google';
  name: string;
  messages: number;
  leads: number;
  enquiries: number;
  status: string;
  lastSync: string;
}

export interface StoreSocialChannels {
  whatsapp: ChannelStats;
  telegram: ChannelStats;
  facebook: ChannelStats;
  instagram: ChannelStats;
  google: ChannelStats;
}

export interface StoreOperationalCards {
  rto: {
    rate: number;
    count: number;
    totalOrders: number;
    delhiveryRto: number;
    bluedartRto: number;
    fraudShieldActive: boolean;
    costImpactInr: number;
  };
  tickets: {
    openCount: number;
    avgResolutionTime: string;
    slaPercent: number;
    urgentCount: number;
    standardCount: number;
  };
  complaints: {
    escalationsCount: number;
    resolutionPercent: number;
    resolvedCount: number;
    aiAutoHandledPercent: number;
    status: string;
  };
  productSales: {
    topSku: string;
    unitsSoldToday: number;
    salesGmv: number;
    avgPrice: number;
    inStockRate: number;
    fastMovers: Array<{ name: string; units: number }>;
  };
  deliveredOrders?: {
    deliveredCount: number;
    totalOrders: number;
    successRate: number;
    onTimeSla: number;
    delhiveryCount: number;
    bluedartCount: number;
    podSynced: boolean;
  };
  warranty?: {
    activeCount: number;
    coverageYears: number;
    authenticatedPercent: number;
    defectRatePercent: number;
    pendingClaims: number;
  };
  serviceRequests?: {
    openCount: number;
    resolvedToday: number;
    avgSlaHours: number;
    categories: string[];
  };
}

export interface StoreOwnerDetails {
  name: string;
  email: string;
  phone: string;
  secondaryPhone?: string;
  businessType: string; // e.g. "Private Limited", "Partnership", "Proprietorship"
  pan?: string;
  aadhaarNumber?: string;
  aadhaarVerified: boolean;
  profilePhoto?: string;
}

export interface StoreGeolocationAddress {
  street: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
}

export interface StoreKycRecord {
  status: "VERIFIED" | "PENDING_KYC" | "SUSPENDED";
  verifiedAt: string;
  documentType: string;
  documentRef: string;
}

export interface GoogleBusinessProfile {
  placeId: string;
  businessName: string;
  rating: number; // e.g. 4.9
  reviewCount: number; // e.g. 320
  address: string; // e.g. "14 Govind Marg, Johari Bazaar, Jaipur, Rajasthan 302003"
  category: string; // e.g. "Indian Handicrafts, Heritage Art & Brassware"
  phone: string; // e.g. "+91 98765 43210"
  websiteUrl: string;
  googleMapsUrl: string;
  googleSearchUrl: string;
  verified: boolean;
  status: "OPEN" | "CLOSED" | "TEMPORARILY_CLOSED";
  openingHours: string; // e.g. "Mon–Sat: 9:00 AM – 8:30 PM • Sun: 10:00 AM – 6:00 PM"
  searchImpressionsWeekly: number; // e.g. 14250
  mapsDirectionsWeekly: number; // e.g. 842
  callClicksWeekly: number; // e.g. 318
  merchantCenterSync: {
    status: "SYNCED" | "PENDING" | "ERROR";
    syncedProductsCount: number;
    lastSyncedAt: string;
  };
  lastSyncedAt: string;
}

export interface StoreMembership {
  storeId: string;
  planId: "starter" | "growth" | "bharat_pro" | "sovereign_enterprise";
  planName: string; // e.g. "SellerHub Enterprise"
  badge: string; // e.g. "Tier 1 SellerHub"
  status: "ACTIVE" | "EXPIRED" | "GRACE_PERIOD";
  billingCycle: "MONTHLY" | "ANNUAL";
  priceInr: number; // e.g. 29999 / year
  subscriptionDate: string; // e.g. "2025-11-01"
  expiryDate: string; // e.g. "2026-11-01"
  remainingDays: number; // Dynamic remaining days
  autoRenew: boolean;
  maxProducts: number; // -1 for unlimited
  platformFeePercent: number; // 0% for SellerHub Enterprise
  aiAgentsCount: number; // e.g. 12
  customDomainEnabled: boolean;
  dedicatedAccountManager: boolean;
  features: string[];
  lastRenewedAt?: string;
  history?: Array<{
    action: "SUBSCRIBE" | "RENEW" | "UPGRADE";
    fromPlan?: string;
    toPlan: string;
    date: string;
    amountInr: number;
    paymentRef: string;
  }>;
}

export interface StorePerformanceStats {
  totalRevenue: number;          // Total GMV/Revenue in INR
  revenueGrowthPercent: number;  // e.g. 38.4%
  monthlySales?: number[];       // 12 monthly revenue points for graphs
  monthlyOrders?: number[];      // 12 monthly order counts for graphs
  totalPurchased: number;        // Units bought
  totalOrders: number;           // Total orders executed
  totalReturns: number;          // RTO / returns
  totalPending: number;          // Current unfulfilled / pending orders
  totalTickets: number;          // Customer support tickets
  totalComplaints: number;       // Formal complaints / escalations
  resolvedTickets: number;       // Successfully resolved tickets
  popularityScore: number;       // 0 - 100
  rankingPosition: number;       // e.g. 1 through 12
  likes: number;                 // e.g. 14250
  dislikes: number;              // e.g. 112
  positiveSentimentPercent: number; // e.g. 99.2%
}

export interface StoreSettings {
  theme?: {
    activeThemeId: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor?: string;
    surfaceFloor?: string;
    fontFamily: string;
    fontSize: string;
    darkModeDefault: boolean;
    customCssEnabled: boolean;
    customCss?: string;
    logoUrl?: string;
    bannerUrl?: string;
    baseSettings?: Record<string, any>;
    sectionSettings?: Record<string, any>;
    elementOverrides?: Record<string, any>;
    navMenuItems?: any[];
    sections?: any[];
    pages?: any[];
  };
  logistics?: {
    defaultCourier: string; // 'shiprocket' | 'delhivery' | 'bluedart' | 'dtdc' | 'shadowfax'
    allocationMode: 'fastest' | 'cheapest' | 'best_sla';
    autoRtoShield: boolean;
    rtoRiskThresholdPercent: number;
    freeShippingThresholdInr: number;
    standardShippingFeeInr: number;
    expressDeliveryEnabled: boolean;
    expressDeliverySurchargeInr: number;
    serviceablePincodesTier: 'all_india' | 'tier1_tier2' | 'metros_only';
    pickupAddressSameAsStore: boolean;
  };
  domain?: {
    subdomain: string;
    customDomain?: string;
    sslStatus: 'ACTIVE' | 'PENDING' | 'CONFIGURING';
    dnsVerified: boolean;
    cnameTarget: string;
    forceHttps: boolean;
    hstsEnabled: boolean;
  };
  notifications?: {
    whatsappCustomerEnabled: boolean;
    whatsappMerchantEnabled: boolean;
    smsTransactionalEnabled: boolean;
    emailReceiptsEnabled: boolean;
    pushAlertsEnabled: boolean;
    dltSenderId: string;
    dltEntityId?: string;
    orderPlacedAlert: boolean;
    orderDispatchedAlert: boolean;
    orderDeliveredAlert: boolean;
    abandonedCartRecoveryAlert: boolean;
    lowStockMerchantAlert: boolean;
  };
  offers?: {
    couponsEnabled: boolean;
    autoApplyBestCoupon: boolean;
    festiveCountdownBanner: boolean;
    bogoRulesActive: boolean;
    abandonmentDiscountPercent: number;
    minCartForDiscountInr: number;
    maxDiscountCapInr: number;
    loyaltyPointsEnabled: boolean;
  };
  support?: {
    supportEmail: string;
    whatsappHelpline: string;
    slaHoursEscalation: number;
    aiBotAutonomousResolution: boolean;
    returnWindowDays: number;
    allowInstantCancellation: boolean;
    refundMethod: 'source_account' | 'store_wallet' | 'upi';
  };
  inventory?: {
    lowStockThreshold: number;
    autoDeductOn: 'ORDER_PLACED' | 'PAYMENT_CONFIRMED';
    outOfStockBehavior: 'HIDE' | 'ALLOW_BACKORDER' | 'SHOW_OUT_OF_STOCK';
    stockLockMinutes: number;
    skuPrefix: string;
    autoSkuGeneration: boolean;
  };
  finance?: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
    accountHolderName: string;
    upiId: string;
    payoutSchedule: 'INSTANT_T0' | 'DAILY_EOD' | 'WEEKLY';
    gstTcsApplicable: boolean;
    tds194OApplicable: boolean;
    pennyDropVerified: boolean;
    payoutHoldEnabled: boolean;
  };
  socialMedia?: {
    instagramShoppingConnected: boolean;
    instagramHandle?: string;
    whatsappCatalogConnected: boolean;
    metaPixelId?: string;
    googleAnalyticsId?: string;
    autoSocialLeadIngestion: boolean;
  };
  aiAgents?: {
    swarmActive: boolean;
    autonomyMode: 'FULL_AUTONOMOUS' | 'HYBRID_APPROVAL' | 'MANUAL_ONLY';
    confidenceThresholdPercent: number;
    productAgentEnabled: boolean;
    orderAgentEnabled: boolean;
    logisticsAgentEnabled: boolean;
    marketingAgentEnabled: boolean;
    supportAgentEnabled: boolean;
    financeAgentEnabled: boolean;
    cartRecoveryAgentEnabled: boolean;
    sentimentReviewAgentEnabled: boolean;
  };
  invoice?: {
    legalBusinessName: string;
    gstin: string;
    pan: string;
    defaultHsn: string;
    invoicePrefix: string;
    nextInvoiceNumber: number;
    showUpiQrOnPrint: boolean;
    digitalSignatureEnabled: boolean;
    termsAndConditionsText?: string;
  };
  security?: {
    twoFactorAuth: boolean;
    sessionTimeoutMinutes: number;
    webhookUrl?: string;
    webhookSecret?: string;
    apiKeyPreview?: string;
  };
  updatedAt?: string;
  [key: string]: any;
}

export interface Store {
  id: string;
  name: string;
  slug: string;
  category?: string;
  categorySlug?: string;
  categoryDisplayName?: string;
  isTrending?: boolean;
  isPopular?: boolean;
  customDomain?: string;
  ownerId: string;
  owner_email?: string;
  phone?: string;
  gstin: string;
  pan: string;
  bankAccountVerified: boolean;
  description?: string;
  updatedAt?: string;
  status: "ACTIVE" | "PENDING_KYC" | "SUSPENDED" | string;
  isActive?: boolean;
  storeSince?: string;
  owner?: StoreOwnerDetails;
  address?: StoreGeolocationAddress;
  kyc?: StoreKycRecord;
  bankDetails?: StoreBankDetails;
  socialChannels?: StoreSocialChannels;
  operationalMetrics?: StoreOperationalCards;
  googleBusiness?: GoogleBusinessProfile;
  membership?: StoreMembership;
  preferredCurrency?: string;
  localStoreUrl?: string;
  preferences?: {
    fontFamily?: string;
    fontSize?: string;
    themeMode?: string;
    seasonalAlertDismissed?: boolean;
    upi_id?: string;
    payment_verified?: boolean;
    utr_number?: string | null;
    onboarding_status?: string;
    onboarding_step?: number;
    onboarding_completed_at?: string;
    aboutText?: string;
    [key: string]: any;
  };
  settings?: StoreSettings;
  stats?: StorePerformanceStats;
  themeId: string;
  themeConfig: {
    primaryColor: string;
    secondaryColor: string;
    fontFamily: string;
    headlineFont?: string;
    bodyFont?: string;
    monoFont?: string;
    fontScale?: string;
    letterSpacing?: string;
    preset?: string;
    bannerUrl?: string;
    whatsappNumber: string;
    activeVersionId?: string;
    tokens?: ThemeTokens;
  };
  metrics: {
    totalSales: number;
    totalOrders: number;
    rating: number;
    reviewCount: number;
    gmv?: number;
    conversionRate?: number;
    rtoRate?: number;
    netProfit?: number;
    [key: string]: any;
  };
  feedback?: SellerFeedbackScore;
  createdAt: string;
}

export interface ProductImageMeta {
  url: string;
  originalSizeKb?: number;
  compressedSizeKb?: number;
  savedPercent?: number;
  isCover?: boolean;
}

export interface ProductCatalogSummary {
  totalProducts: number;
  activeProducts: number;
  blockedProducts: number;
  outOfStockProducts: number;
  lowStockAlerts: number;
  hotSellingCount: number;
  popularCount: number;
  cartAbandonedCount: number;
  highRtoCount: number;
  complainedCount: number;
  totalInventoryValuationInr: number;
  avgMarginPercent: number;
  totalViews: number;
  totalUnitsSold: number;
  avgRating: number;
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: number;
  mrp: number;
  weightKg: number;
  stock: number;
  attributes: Record<string, string>; // e.g. { size: "12 Inch", finish: "Antique Brass" }
}

export interface Product {
  id: string;
  storeId: string;
  title: string;
  slug?: string;
  handle?: string;
  subtitle?: string;
  description: string;
  category: string;
  tags: string[];
  hsnCode: string;
  gstRate: number; // e.g. 18 for 18%
  images: string[];
  imageDetails?: ProductImageMeta[];
  videoUrl?: string; // Showcase or 360 demo video
  basePrice: number;
  baseMrp: number;
  costPrice?: number; // Cost of Goods
  marginPercent?: number;
  variants: ProductVariant[];
  sku?: string;
  barcode?: string;
  stockQuantity?: number;
  inventoryCount?: number;
  lowStockThreshold?: number;
  status?: "ACTIVE" | "BLOCKED" | "DRAFT" | "OUT_OF_STOCK";
  isGiTagged?: boolean;
  isCodAvailable: boolean;
  rating: number;
  reviewCount: number;
  specifications?: Record<string, string>; // e.g. { Material: "Brass", Finish: "Antique Gold", Dimensions: "12x8x18 cm", Weight: "1.85 kg" }
  weightGrams?: number;
  dimensionsCm?: { length: number; width: number; height: number };
  
  // Market Analytics & Intelligence Fields
  isHotSelling?: boolean;
  isPopular?: boolean;
  viewCount?: number;
  orderCount?: number;
  totalRevenueInr?: number;
  cartAbandonmentCount?: number;
  rtoCount?: number;
  rtoRate?: number; // e.g. 28.5%
  rtoReasons?: string[];
  complaintCount?: number;
  complaintReasons?: string[];
  inventoryTurnoverDays?: number;
  collections?: string[];
  media?: string[];
  pricing?: { basePrice: number; salePrice?: number | null };
  inventory?: number;
  seo?: { title?: string; description?: string };
  importedFrom?: "MANUAL" | "BULK_CSV" | "AMAZON_IMPORT" | "SHOPIFY_PASTE" | "FLIPKART" | "MEESHO" | "OFFLINE_SYNC" | string;
  sourceUrl?: string;

  // Low Stock & Replenishment Intelligence
  burnRatePerDay?: number; // e.g. 1.2 units sold/day
  daysOfStockRemaining?: number; // e.g. stockQuantity / burnRatePerDay
  suggestedReorderQuantity?: number;
  supplierInfo?: {
    name: string;
    contactPhone?: string;
    contactEmail?: string;
    leadTimeDays: number;
    minOrderQty?: number;
    lastRestockDate?: string;
  };

  aiMetadata?: {
    seoTitle: string;
    seoDescription: string;
    sentimentSummary: string;
    generatedAt: string;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface OrderItem {
  productId: string;
  variantId?: string;
  title: string;
  quantity: number;
  unitPrice: number;
  gstAmount: number;
  totalPrice: number;
}

export interface TrackingEvent {
  status: string;
  title: string;
  location: string;
  timestamp: string;
  note?: string;
}

export interface NDRInfo {
  reason: string;
  reportedAt: string;
  attemptsCount: number;
  actionStatus: "PENDING_SELLER_ACTION" | "REATTEMPT_SCHEDULED" | "CUSTOMER_CONTACTED" | "RTO_REQUESTED";
  nextAttemptDate?: string;
  resolutionNotes?: string;
}

export interface OrderLogistics {
  carrier: string;
  carrierCode?: string;
  awbNumber: string;
  trackingUrl: string;
  estimatedDelivery: string;
  status: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  currentLocation?: string;
  weightKg?: number;
  zone?: "Intra-City" | "Zone A" | "Zone B" | "Zone C" | "Metro";
  shippingRate?: number;
  slaAdherence?: "ON_TIME" | "DELAYED" | "URGENT_PICKUP";
  driverName?: string;
  driverPhone?: string;
  trackingTimeline?: TrackingEvent[];
  ndrDetails?: NDRInfo;
}

export interface Order {
  id: string;
  orderNumber: string;
  storeId: string;
  customerEmail?: string;
  channel?: "STOREFRONT" | "ONDC" | "WHATSAPP" | "INSTAGRAM" | "AMAZON";
  region?: "NORTH" | "SOUTH" | "EAST" | "WEST" | "CENTRAL" | "NORTH_EAST";
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    state: string;
    region?: "NORTH" | "SOUTH" | "EAST" | "WEST" | "CENTRAL" | "NORTH_EAST";
    pincode: string;
    country?: string;
  };
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  taxAmount: number;
  totalAmount: number;
  total?: number;
  paymentMethod: "UPI" | "COD" | "CREDIT_CARD" | "NET_BANKING" | string;
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "PARTIALLY_PAID" | "PARTIALLY_REFUNDED" | "pending" | "paid" | "failed" | "refunded" | "partially_paid" | "partially_refunded";
  orderStatus: "PENDING" | "CONFIRMED" | "PROCESSING" | "SHIPPED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "NDR_PENDING" | "RTO_INITIATED" | "RTO_DELIVERED" | "CANCELLED" | "FRAUD_FLAGGED" | "PARTIALLY_REFUNDED" | "REFUNDED" | string;
  status?: string;
  fraudScore: {
    score: number; // 0 to 100 (higher = riskier)
    reasons: string[];
    isApproved: boolean;
  };
  logistics?: OrderLogistics;
  gstInvoice?: {
    invoiceNumber: string;
    irn?: string;
    cgst: number;
    sgst: number;
    igst: number;
    generatedAt: string;
  };
  cancellationDetails?: {
    reason: string;
    customReason?: string;
    cancelledAt: string;
    cancelledBy: "CUSTOMER" | "SELLER" | "SYSTEM" | "FRAUD_ENGINE";
    refundStatus: "PENDING" | "INITIATED" | "COMPLETED" | "REFUNDED" | "STORE_CREDIT" | "CREDITED_TO_WALLET" | "NOT_APPLICABLE";
    refundAmount?: number;
    refundMode?: string;
    refundReference?: string;
    refundTransactionId?: string;
    restocked: boolean;
    restockedAt?: string;
    customerNotified?: boolean;
    notes?: string;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface CancelOrderPayload {
  orderId: string;
  reason: string;
  customReason?: string;
  cancelledBy?: "CUSTOMER" | "SELLER" | "SYSTEM" | "FRAUD_ENGINE";
  refundMode?: any;
  refundAmount?: number;
  autoRestock?: boolean;
  notifyCustomer?: boolean;
  notes?: string;
}

export interface RestockProductPayload {
  productId: string;
  quantityToAdd: number;
  costPerUnit?: number;
  supplierNote?: string;
  notifyWishlist?: boolean;
}

export interface SocialLead {
  id: string;
  storeId: string;
  channel: "WHATSAPP" | "INSTAGRAM" | "FACEBOOK" | "LINKEDIN";
  customerName: string;
  customerPhone?: string;
  customerHandle?: string;
  query: string;
  intent: "HIGH" | "MEDIUM" | "LOW" | "BULK_B2B";
  score: number; // 0 to 100
  status: "NEW" | "CONTACTED" | "CONVERTED" | "CLOSED";
  assignedAgent: string;
  tags: string[];
  sourceMetadata?: Record<string, any>;
  createdAt: string;
}

export interface AgentConfig {
  agentName: string;
  displayName: string;
  scope: "GLOBAL" | "LOCAL";
  storeId?: string; // null for global platform config
  enabled: boolean;
  model: "gemini-1.5-flash" | "gemini-1.5-pro" | "gemini-2.0-flash";
  temperature: number;
  rules: Record<string, any>;
  telemetry: {
    invocationsToday: number;
    successRate: number;
    lastExecutedAt: string;
  };
}

export interface Review {
  id: string;
  storeId: string;
  productId: string;
  customerName: string;
  customerCity: string;
  rating: number;
  comment: string;
  sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE";
  sentimentScore: number;
  verifiedPurchase: boolean;
  isApproved: boolean;
  createdAt: string;
}

export interface Coupon {
  code: string;
  storeId: string;
  discountType: "PERCENTAGE" | "FLAT";
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  validTill: string;
  usedCount: number;
}

export interface PlatformComparisonBenchmark {
  id: "shopify" | "marketplaces" | "woocommerce";
  name: string;
  tagline: string;
  badge: string;
  baseMonthlyUsd: number;
  transactionCommissionRate: number; // e.g. 0.02 for 2%, 0.15 for 15%
  appStackMonthlyUsd: number;
  themeOneTimeUsd: number;
  hostingDevMonthlyUsd: number;
  dataOwnership: string;
  verifiedDetails: string[];
}

export interface SavingsCalculationResult {
  monthlyRevenue: number;
  currencyCode: string;
  currencySymbol: string;
  benchmarkId: string;
  benchmarkName: string;
  benchmarkMonthlyCost: number;
  benchmarkAnnualCost: number;
  sellerhubMonthlyCost: number;
  sellerhubAnnualCost: number;
  netAnnualSavings: number;
  retainedMarginPercent: number;
}

export interface CustomerCartItem {
  productId: string;
  title: string;
  variantName?: string;
  price: number;
  quantity: number;
  image?: string;
  addedAt: string;
}

export interface CustomerAddress {
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  region: "NORTH" | "SOUTH" | "EAST" | "WEST" | "CENTRAL" | "NORTH_EAST";
  isComplete: boolean;
  missingFields?: string[]; // e.g. ["flat_number", "landmark", "valid_pincode"]
  addressQualityScore: number; // 0 to 100
  validationWarning?: string; // e.g. "Missing House/Flat Number: High RTO risk"
}

export interface Customer {
  id: string;                      // e.g. "cust_artisan_001"
  customerCode: string;            // e.g. "#CUST-9842"
  storeId: string;                 // Association with the particular store!
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  segment: "VIP_WHALE" | "REPEAT_CHAMPION" | "FIRST_TIME" | "AT_RISK" | "SUSPICIOUS";
  status: "ACTIVE" | "INACTIVE" | "BLOCKED" | "VERIFICATION_PENDING";
  
  // Financial & Commerce Telemetry
  totalSpent: number;              // Lifetime value (CLV in INR)
  totalOrders: number;
  ordersCount?: number;
  averageOrderValue: number;
  lastOrderDate: string;
  firstOrderDate: string;
  
  // Cart & Live Session Telemetry
  cartStatus: "EMPTY" | "ACTIVE_IN_CART" | "ABANDONED_CHECKOUT" | "ORDER_PLACED";
  cartItems: CustomerCartItem[];
  cartValue: number;
  cartAbandonedAt?: string;
  cartRecoveryStatus?: "NOT_SENT" | "SENT_WHATSAPP" | "RECOVERED" | "EXPIRED";
  
  // Real-Time Clicks, Browsing & Device
  isLiveNow: boolean;
  currentViewingProduct?: string;
  lastActiveAt: string;
  totalClicks: number;
  sessionDwellMinutes: number;
  deviceType: "Mobile 5G" | "Android App" | "iOS Safari" | "Desktop Chrome";
  ipCity: string;
  
  // Fraud & Suspicion Scoring (NDR / RTO Risk)
  fraudRiskScore: number;          // 0 to 100 (0=safe, 100=burner/fraud)
  isSuspicious: boolean;
  suspiciousReasons?: string[];    // e.g. ["Repeated COD Cancellation", "Burner Phone Format", "Unusual Bulk Quantity"]
  
  // Address & Delivery Intelligence
  primaryAddress: CustomerAddress;
  incompleteAddressFlag: boolean;
  
  // Retention & Cohort Telemetry
  retentionCohortMonth: string;    // e.g. "2026-08"
  repeatPurchaseDays: number;      // average days between orders
  loyaltyTier: "BRONZE" | "SILVER" | "GOLD" | "PLATINUM_ROYAL";
  
  tags: string[];                  // ["WhatsApp VIP", "Prepaid Preferer", "Festive Buyer"]

  // Privacy, consent & erasure telemetry
  marketingConsent?: boolean;
  analyticsConsent?: boolean;
  consentUpdatedAt?: string;
  consentSource?: string;
  anonymizedAt?: string;

  // Merchant internal notes
  notes?: CustomerNote[];

  createdAt: string;
  updatedAt: string;
}

export interface CustomerNote {
  id: string;
  authorId?: string;
  authorName?: string;
  content: string;
  createdAt: string;
}

export interface ConsentRecord {
  id: string;
  storeId: string;
  email: string;
  marketingConsent: boolean;
  analyticsConsent: boolean;
  necessaryConsent: boolean;
  source: string;
  policyVersion: string;
  ipHash?: string;
  userAgent?: string;
  createdAt: string;
}

export interface PrivacyRequest {
  id: string;
  storeId: string;
  email: string;
  type: "export" | "delete";
  status: "pending" | "completed" | "cancelled" | "expired";
  reason?: string;
  tokenHash: string;
  requestedAt: string;
  expiresAt: string;
  completedAt?: string;
  ipHash?: string;
}

export interface FlowRunLog {
  id: string;
  storeId: string;
  flowId: string;
  triggerType: string;
  status: "started" | "completed" | "failed" | "skipped";
  eventSummary?: Record<string, unknown>;
  errorMessage?: string;
  durationMs: number;
  startedAt: string;
  completedAt?: string;
}

// =============================================================================
// FLOW 20: FLOW & AUTOMATION BUILDER TYPES
// =============================================================================

export type FlowTriggerType =
  | 'event'
  | 'schedule'
  | 'webhook'
  | 'form_submission'
  | 'manual'
  // Legacy commerce event triggers
  | 'order_created'
  | 'order_dispatched'
  | 'order_delivered'
  | 'stock_low'
  | 'abandoned_cart'
  | 'customer_signup'
  | 'review_received';

export type FlowNodeType =
  | 'trigger'
  | 'if_condition'
  | 'switch'
  | 'delay'
  | 'loop'
  | 'database_action'
  | 'send_email'
  | 'send_sms'
  | 'call_webhook'
  | 'call_function'
  | 'generate_ai'
  | 'update_inventory'
  | 'create_shipment'
  | 'create_refund';

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  name: string;
  config: Record<string, any>;
  position?: { x: number; y: number };
  next?: string;
  branches?: Record<string, string>; // e.g. { true: 'node_2', false: 'node_3' } or { 'VIP': 'node_4', default: 'node_5' }
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
}

export interface FlowRunStep {
  id: string;
  runId: string;
  storeId: string;
  flowId: string;
  nodeId: string;
  nodeType: FlowNodeType;
  nodeName: string;
  input: Record<string, any>;
  output?: any;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped' | 'retried';
  attempts: number;
  error?: string;
  startedAt: string;
  completedAt?: string;
  durationMs: number;
}

export interface FlowRun {
  id: string;
  storeId: string;
  flowId: string;
  flowVersion?: number;
  triggerType: FlowTriggerType;
  triggerPayload: Record<string, any>;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'paused';
  context: Record<string, any>;
  currentNodeId?: string;
  failedStepId?: string;
  error?: string;
  steps?: FlowRunStep[];
  startedAt: string;
  completedAt?: string;
  durationMs: number;
}

export interface FlowAction {
  type: 'send_email' | 'send_whatsapp' | 'apply_discount' | 'call_webhook' | 'create_notification';
  config: Record<string, any>;
}

export interface StoreFlow {
  id: string;
  storeId: string;
  name: string;
  description?: string;
  triggerType: FlowTriggerType;
  triggerConfig?: Record<string, any>;
  conditions?: Array<{ field: string; operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains'; value: any }>;
  actions?: FlowAction[];
  nodes?: FlowNode[];
  edges?: FlowEdge[];
  version?: number;
  isActive: boolean;
  totalRuns: number;
  lastRunAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerAnalyticsSummary {
  totalCustomers: number;
  activeBuyers: number;
  repeatRatePercent: number;
  averageClv: number;
  liveVisitorsCount: number;
  liveCartAddsCount: number;
  abandonedCartsCount: number;
  abandonedRevenueInr: number;
  retention30DayPercent: number;
  suspiciousCustomersCount: number;
  incompleteAddressCount: number;
  totalClicksToday: number;
  hourlyClicks: Array<{ hour: string; clicks: number; visitors: number }>;
  retentionCurve: Array<{ period: string; rate: number }>;
  regionalBreakdown: Record<string, number>;
  segmentBreakdown: Record<string, number>;
}

// =============================================================================
// FLOW 21: AI-ASSISTED STORE BUILDING TYPES
// =============================================================================

export type AIStoreAction =
  | 'generate_page_layout'
  | 'generate_section'
  | 'rewrite_copy'
  | 'generate_theme'
  | 'generate_seo'
  | 'generate_product_description'
  | 'generate_content_type'
  | 'generate_flow'
  | 'generate_hook'
  | 'generate_function_draft'
  | 'generate_insights';

export type AIProposalStatus =
  | 'proposed'
  | 'accepted'
  | 'rejected'
  | 'applied';

export interface AIStoreContext {
  storeProfile?: {
    id: string;
    name: string;
    industry?: string;
    description?: string;
    currency?: string;
  };
  theme?: Record<string, any>;
  currentPage?: {
    id: string;
    slug: string;
    title: string;
    blocks?: any[];
  };
  products?: Array<{
    id: string;
    title: string;
    category?: string;
    price?: number;
    description?: string;
  }>;
  contentTypes?: Array<{
    id: string;
    name: string;
    slug: string;
    fields?: any[];
  }>;
  selectedBlock?: {
    id: string;
    type: string;
    props?: Record<string, any>;
  };
}

export interface AIProposalDiff {
  target:
    | 'page'
    | 'theme'
    | 'seo'
    | 'product'
    | 'content_type'
    | 'flow'
    | 'hook'
    | 'function'
    | 'insights'
    | 'copy';
  targetId?: string;
  before: any;
  after: any;
  summary: string;
  requiresApproval: boolean;
  approvalType?: 'code_generation' | 'schema_migration' | 'publish' | 'none';
}

export interface AIProposal {
  id: string;
  storeId: string;
  action: AIStoreAction;
  prompt: string;
  contextSummary: Record<string, any>;
  validatedOutput: any;
  diff: AIProposalDiff;
  status: AIProposalStatus;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  appliedAt?: string;
}

export interface AILog {
  id: string;
  storeId: string;
  action: AIStoreAction;
  prompt: string;
  contextSummary: Record<string, any>;
  rawResponse?: string;
  validatedOutput: any;
  diff: AIProposalDiff;
  status: AIProposalStatus;
  requiresApproval: boolean;
  approvedBy?: string;
  rejectionReason?: string;
  durationMs: number;
  createdAt: string;
}

export interface AuthRecoveryToken {
  id: string;
  email: string;
  token: string;
  passkeyCode: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

export interface BuyerAccount {
  id: string;
  email: string;
  phone: string;
  name: string;
  passwordHash: string;
  avatar?: string;
  defaultAddressId?: string;
  isVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerAddressRecord {
  id: string;
  customerId?: string;
  customerEmail: string;
  customerName?: string;
  customerPhone?: string;
  storeId: string;
  label?: "Home" | "Work" | "Studio" | "Other" | string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
  addressType?: "HOME" | "OFFICE" | "STUDIO" | "OTHER" | string;
  isDefault: boolean;
  addressQualityScore?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerSupportTicketMessage {
  id: string;
  sender: "CUSTOMER" | "SUPPORT_AGENT" | "AI_ASSISTANT" | "STORE_STAFF" | "AGENT" | string;
  senderName: string;
  content?: string;
  text?: string;
  sentAt?: string;
  timestamp?: string;
}

export interface CustomerSupportTicket {
  id: string;
  ticketNumber: string;
  storeId: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  category: "ORDER_ISSUE" | "DELIVERY" | "PRODUCT_QUALITY" | "WARRANTY" | "REFUND" | "GENERAL" | "CUSTOMIZATION" | string;
  orderId?: string;
  orderNumber?: string;
  subject: string;
  description?: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT" | "MEDIUM" | string;
  slaHours: number;
  aiHandled: boolean;
  messages: CustomerSupportTicketMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomerWarrantyRecord {
  id: string;
  warrantyCode: string;
  storeId: string;
  orderId?: string;
  orderNumber: string;
  productId?: string;
  productTitle: string;
  customerEmail: string;
  customerName: string;
  giCertified: boolean;
  giCertificateNumber?: string;
  coverageMonths: number;
  validUntil: string;
  status: "ACTIVE" | "CLAIM_PENDING" | "REPLACED" | "EXPIRED";
  claimsCount: number;
  claimsHistory?: Array<{
    claimId: string;
    issue: string;
    filedAt: string;
    status: "PENDING" | "APPROVED" | "REPAIRED" | "REPLACED";
    resolutionNote?: string;
  }>;
  createdAt: string;
}

export interface CustomerWalletRecord {
  id: string;
  customerEmail: string;
  storeId: string;
  balance: number;
  cashbackEarned: number;
  loyaltyTier: "SOVEREIGN_BRONZE" | "SOVEREIGN_SILVER" | "SOVEREIGN_GOLD" | "SOVEREIGN_ROYAL";
  spendingHistory?: Array<{ month: string; spent: number; cashback: number }>;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerWalletTransaction {
  id: string;
  walletId: string;
  customerEmail: string;
  storeId: string;
  type: "CREDIT" | "DEBIT" | "CASHBACK" | "TOPUP" | "ORDER_REDEMPTION" | "REFUND";
  amount: number;
  description: string;
  orderId?: string;
  utrRef?: string;
  createdAt: string;
}

export interface CustomerReviewRecord {
  id: string;
  storeId: string;
  productId?: string;
  orderId?: string;
  customerName: string;
  customerEmail: string;
  overallRating: number;
  productQuality: number;
  deliveryTime: number;
  valueForMoney: number;
  customerSupport: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  status: "APPROVED" | "PENDING" | "REJECTED";
  createdAt: string;
}

// =========================================================================
// FLOW 12: TRANSACTIONS / PAYMENTS / REFUNDS / PAYOUTS / LEDGER
// =========================================================================

export interface FeeBreakdown {
  platformCommission: number;
  paymentProcessingFee: number;
  gstTcs: number;
  tds194O: number;
  totalFees: number;
}

export interface PaymentRecord {
  id: string;
  storeId: string;
  orderId: string;
  orderNumber?: string;
  amount: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed' | 'partially_refunded' | 'refunded';
  paymentMethod: 'UPI' | 'COD' | 'CREDIT_CARD' | 'NET_BANKING' | 'WALLET' | string;
  provider: 'razorpay' | 'stripe' | 'phonepe' | 'cashfree' | 'manual' | string;
  providerPaymentId?: string;
  customerEmail?: string;
  customerName?: string;
  fees: FeeBreakdown;
  netAmount: number;
  failureReason?: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface RefundRecord {
  id: string;
  storeId: string;
  orderId: string;
  paymentId?: string;
  amount: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed';
  reason?: string;
  restock?: boolean;
  providerRefundId?: string;
  transactionId?: string;
  processedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  storeId: string;
  orderId?: string;
  paymentId?: string;
  refundId?: string;
  payoutId?: string;
  type: 'payment' | 'refund' | 'payout' | 'fee' | 'adjustment';
  amount: number; // positive = credit to merchant balance, negative = debit
  currency: string;
  balanceAfter: number;
  description: string;
  status: 'completed' | 'pending' | 'failed';
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface PayoutRecord {
  id: string;
  storeId: string;
  amount: number;
  currency: string;
  status: 'pending' | 'in_transit' | 'paid' | 'failed' | 'cancelled';
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
    holderName: string;
  };
  utrNumber?: string;
  feesDeducted: number;
  netAmount: number;
  scheduledFor?: string;
  paidAt?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerReconciliationResult {
  storeId: string;
  isReconciled: boolean;
  grossPayments: number;
  totalRefunds: number;
  totalFees: number;
  totalPayouts: number;
  calculatedBalance: number;
  ledgerBalance: number;
  discrepancy: number;
  transactionCount: number;
  reconciledAt: string;
}

/* =========================================================================
 * FLOW 13: EXTERNAL DATA SYNC INTERFACES
 * ========================================================================= */

export type ExternalResource =
  | 'store-details'
  | 'products'
  | 'categories'
  | 'collections'
  | 'customers'
  | 'orders'
  | 'transactions'
  | 'shipments';

export type SyncMode = 'push' | 'pull' | 'file_import';
export type ConflictStrategy = 'last_write_wins' | 'manual';

export interface ExternalSourceRecord {
  id: string;
  storeId: string;
  name: string;
  type: 'push' | 'pull' | 'file' | 'api' | 'webhook';
  endpointUrl?: string;
  pullSchedule?: string;
  hmacSecret?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  conflictStrategy: ConflictStrategy;
  isActive: boolean;
  lastSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExternalMappingRecord {
  id: string;
  storeId: string;
  sourceId: string;
  resource: ExternalResource;
  externalId: string;
  internalId: string;
  checksum: string;
  version?: number;
  metadata?: Record<string, any>;
  lastSyncedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SyncRunRecord {
  id: string;
  storeId: string;
  sourceId: string;
  resource: ExternalResource;
  mode: SyncMode;
  status: 'running' | 'completed' | 'partial' | 'failed';
  idempotencyKey?: string;
  totalRecords: number;
  imported: number;
  updated: number;
  skipped: number;
  conflicts: number;
  errors: string[];
  results: Array<{
    externalId: string;
    internalId?: string;
    action: 'imported' | 'updated' | 'skipped' | 'conflict' | 'error';
    error?: string;
  }>;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
}

export interface SyncConflictRecord {
  id: string;
  storeId: string;
  sourceId: string;
  resource: ExternalResource;
  externalId: string;
  internalId?: string;
  incomingPayload: any;
  currentPayload: any;
  status: 'pending' | 'resolved';
  resolutionStrategy?: 'last_write_wins' | 'keep_current' | 'custom_merge';
  resolvedAt?: string;
  resolvedBy?: string;
  createdAt: string;
}

/* =========================================================================
 * FLOW 14 & FLOW 15: STORE EDITOR & THEME ENGINE INTERFACES
 * ========================================================================= */

export type BlockType =
  | 'container'
  | 'section'
  | 'grid'
  | 'heading'
  | 'text'
  | 'image'
  | 'button'
  | 'product_card'
  | 'product_grid'
  | 'collection_list'
  | 'form'
  | 'faq'
  | 'testimonials'
  | 'header'
  | 'footer'
  | string;

export interface BlockStyles {
  color?: string;
  backgroundColor?: string;
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  padding?: string;
  margin?: string;
  borderRadius?: string;
  border?: string;
  boxShadow?: string;
  width?: string;
  maxWidth?: string;
  height?: string;
  display?: string;
  gap?: string;
  [key: string]: any;
}

export interface VisibilityRule {
  device?: 'all' | 'desktop' | 'tablet' | 'mobile';
  userRole?: 'all' | 'customer' | 'guest';
  startDate?: string;
  endDate?: string;
  customCondition?: string;
}

export interface DataBinding {
  type: 'product' | 'collection' | 'content_entry' | 'form';
  source?: 'product' | 'collection' | 'content_entry' | 'form';
  targetId?: string; // ID or handle/slug of product/collection/content entry/form
  field?: string;
  fieldMap?: Record<string, string>; // Maps block props to entity fields
  query?: {
    limit?: number;
    sort?: string;
    filter?: Record<string, any>;
  };
}

export interface BlockNode {
  id: string;
  type: BlockType;
  props: Record<string, any>;
  styles?: BlockStyles;
  children?: BlockNode[];
  visibilityRules?: VisibilityRule[];
  dataBindings?: DataBinding[];
  dataBinding?: DataBinding | any;
}

export interface EditorPage {
  id: string;
  storeId: string;
  title: string;
  slug: string;
  path: string;
  pageKind: 'home' | 'product' | 'collection' | 'page' | 'checkout' | 'cart' | 'custom' | string;
  type?: 'standard' | 'product' | 'collection' | 'custom' | 'landing' | string;
  blocks: BlockNode[];
  draftBlocks?: BlockNode[];
  seo?: {
    title?: string;
    description?: string;
    ogImage?: string;
    keywords?: string[];
  };
  isPublished: boolean;
  publishedAt?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  surfaceFloor: string;
  surfaceCard: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  muted?: string;
}

export interface ThemeFonts {
  headlineFont: string;
  bodyFont: string;
  monoFont?: string;
  fontSizeBase?: string;
  fontScale?: string;
}

export interface ThemeSpacing {
  base: string;
  scale?: string;
  sectionPadding?: string;
  containerMaxWidth?: string;
  containerPadding?: string;
}

export interface ThemeBorderRadius {
  none: string;
  small: string;
  medium: string;
  large: string;
  pill: string;
}

export interface ThemeShadows {
  none: string;
  small: string;
  medium: string;
  large: string;
}

export interface ThemeButtonStyles {
  borderRadius: string;
  shadow: string;
  padding: string;
  fontWeight: string;
  hoverTransition?: string;
}

export interface ThemeTokens {
  colors: ThemeColors;
  fonts: ThemeFonts;
  spacing: ThemeSpacing;
  borderRadius: ThemeBorderRadius;
  shadows: ThemeShadows;
  buttonStyles: ThemeButtonStyles;
  customCss?: string;
}

export interface ThemeVersionRecord {
  id: string;
  storeId: string;
  themeId: string;
  name: string;
  version: number;
  tokens: ThemeTokens;
  isPublished: boolean;
  published?: boolean;
  publishedAt?: string;
  authorId?: string;
  createdAt: string;
  createdBy: string;
}

export interface EditorNavigationItem {
  id: string;
  label: string;
  url: string;
  target?: '_self' | '_blank';
  children?: EditorNavigationItem[];
}

export interface EditorNavigation {
  id: string;
  storeId: string;
  name: string;
  handle: string;
  items: EditorNavigationItem[];
  createdAt: string;
  updatedAt: string;
}

export type CustomRouteType = 'page' | 'function' | 'redirect' | 'content_type' | 'api' | 'proxy';

export interface CustomRoute {
  id: string;
  storeId: string;
  /** URL pattern, e.g. /about, /support, /custom-endpoint, /blogs/[slug] */
  pattern: string;
  /** Legacy alias for pattern */
  fromPath: string;
  /** Target page, function ID/name, redirect URL, or content type */
  target: string;
  /** Legacy alias for target */
  toTarget: string;
  targetType: CustomRouteType;
  /** Legacy alias for targetType */
  type: CustomRouteType;
  /** HTTP status code (200, 301, 302, 307, 308, etc.) */
  statusCode: number;
  /** Legacy alias for statusCode */
  redirectStatus?: 301 | 302;
  /** Whether visitor authentication is required */
  authRequired: boolean;
  /** Evaluation priority (higher priority matches first) */
  priority: number;
  /** Whether route is enabled */
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

// =========================================================================
// FLOW 17: CONTENT MODEL & DB SCHEMA BUILDER
// =========================================================================

export type ContentFieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'boolean'
  | 'image'
  | 'reference'
  | 'enum'
  | 'json'
  | 'richtext'
  | 'image_url'
  | 'JSON';

export interface ContentFieldDefinition {
  name: string;
  type: ContentFieldType;
  label?: string;
  required?: boolean;
  defaultValue?: any;
  options?: string[]; // Allowed enum values
  referenceTarget?: string; // Entity or content model slug
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
  placeholder?: string;
  helpText?: string;
  isFilterable?: boolean;
  isListVisible?: boolean;
}

export type CustomFieldDefinition = ContentFieldDefinition;

export interface ContentTypeSchema {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  fields: ContentFieldDefinition[];
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type CustomSchema = ContentTypeSchema;

export interface ContentEntry {
  id: string;
  storeId: string;
  schemaId: string;
  slug?: string;
  data: Record<string, any>;
  published: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type CustomRecord = ContentEntry;

export interface AdminUiFormField {
  name: string;
  label: string;
  widget:
    | 'text_input'
    | 'textarea'
    | 'number_input'
    | 'date_picker'
    | 'toggle'
    | 'image_uploader'
    | 'select'
    | 'reference_select'
    | 'json_editor'
    | 'rich_text_editor';
  required: boolean;
  defaultValue?: any;
  placeholder?: string;
  helpText?: string;
  options?: Array<{ label: string; value: string }>;
  referenceTarget?: string;
  validation?: any;
}

export interface AdminUiTableColumn {
  key: string;
  title: string;
  type: string;
  sortable: boolean;
  filterable: boolean;
  formatter:
    | 'text'
    | 'badge'
    | 'image_thumbnail'
    | 'date'
    | 'boolean_pill'
    | 'json_badge'
    | 'reference_link';
}

export interface AdminUiConfig {
  title: string;
  slug: string;
  description?: string;
  icon?: string;
  formSchema: AdminUiFormField[];
  tableColumns: AdminUiTableColumn[];
  searchConfig: {
    searchableFields: string[];
    defaultSortField: string;
    defaultSortOrder: 'asc' | 'desc';
  };
  filterConfig: {
    filterableFields: string[];
  };
}

export interface SqlMigrationResult {
  tableName: string;
  upSql: string;
  downSql: string;
}

// =========================================================================
// FLOW 18: FUNCTION BUILDER
// =========================================================================

export type FunctionType =
  | 'api_endpoint'
  | 'webhook_handler'
  | 'background_action'
  | 'loader'
  | 'hook_action';

export type FunctionHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'ALL';

export type FunctionStatus = 'draft' | 'deployed' | 'archived';

export interface StoreFunction {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description?: string;
  functionType: FunctionType;
  routePath?: string;
  method: FunctionHttpMethod;
  inputSchema?: Record<string, any>;
  outputSchema?: Record<string, any>;
  code: string; // active deployed code
  codeDraft: string; // working draft code
  status: FunctionStatus;
  permissions: string[];
  secrets: Record<string, string>;
  runtime: 'javascript' | 'typescript';
  version: number;
  timeoutMs: number;
  isActive: boolean;
  deployedAt?: string | null;
  deployedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface StoreFunctionVersion {
  id: string;
  storeId: string;
  functionId: string;
  version: number;
  code: string;
  inputSchema?: Record<string, any>;
  outputSchema?: Record<string, any>;
  permissions: string[];
  approvedBy: string;
  approvalNotes?: string;
  deployedAt: string;
}

export interface CodeLintResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  securityViolations: string[];
}

// =========================================================================
// FLOW 19: HOOK BUILDER
// =========================================================================

export type HookTargetType = 'function' | 'flow' | 'webhook';

export type HookFilterOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'in'
  | 'exists';

export interface HookFilterCondition {
  field: string;
  operator: HookFilterOperator;
  value?: any;
}

export interface HookRetryPolicy {
  maxRetries: number;
  backoffMs?: number;
}

export interface StoreHook {
  id: string;
  storeId: string;
  name?: string;
  eventType: string;
  targetType: HookTargetType;
  target: string;
  functionId?: string;
  flowId?: string;
  endpointUrl?: string;
  filterCondition?: HookFilterCondition | HookFilterCondition[];
  retryPolicy?: HookRetryPolicy;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HookDispatchResult {
  hookId: string;
  eventType: string;
  targetType: HookTargetType;
  target: string;
  success: boolean;
  attempts: number;
  output?: any;
  error?: string;
  skipped?: boolean;
  skipReason?: string;
  durationMs: number;
}

// =========================================================================
// FLOW 22: OFFLINE EDITOR + SYNC & CONFLICT RESOLUTION
// =========================================================================

export type OfflineEntityType =
  | 'stores'
  | 'pages'
  | 'themes'
  | 'routes'
  | 'navigation'
  | 'content_types'
  | 'content_entries'
  | 'functions'
  | 'hooks'
  | 'flows'
  | 'assets';

export type SyncMutationAction = 'create' | 'update' | 'delete' | 'patch';

export type SyncMutationStatus = 'queued' | 'synced' | 'conflict' | 'failed';

export interface SyncQueueMutation {
  id: string;
  storeId: string;
  clientId: string;
  entityType: OfflineEntityType;
  entityId: string;
  action: SyncMutationAction;
  payload: any;
  baseVersion: number;
  clientVersion?: number;
  serverVersion?: number;
  status: SyncMutationStatus;
  timestamp: string;
  appliedAt?: string;
  error?: string;
}

export type SyncConflictStatus = 'pending' | 'resolved';

export type SyncConflictResolution = 'use_local' | 'use_server' | 'custom_merge';

export interface EditorSyncConflict {
  id: string;
  storeId: string;
  clientId: string;
  mutationId: string;
  entityType: OfflineEntityType;
  entityId: string;
  localBaseVersion: number;
  serverVersion: number;
  localPayload: any;
  serverPayload: any;
  diff: {
    localChanges: Record<string, any>;
    serverChanges: Record<string, any>;
    conflictingFields: string[];
  };
  status: SyncConflictStatus;
  resolution?: SyncConflictResolution;
  resolvedPayload?: any;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface EditorAsset {
  id: string;
  storeId: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  metadata?: Record<string, any>;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SyncBatchResult {
  success: boolean;
  total: number;
  synced: number;
  conflicts: number;
  failed: number;
  serverVersion?: number;
  results: Array<{
    mutationId: string;
    entityType: OfflineEntityType;
    entityId: string;
    action: SyncMutationAction;
    status: SyncMutationStatus;
    serverVersion?: number;
    conflictId?: string;
    error?: string;
  }>;
}

// =========================================================================
// FLOW 23: PUBLISHING PIPELINE & STORE DEPLOYMENTS
// =========================================================================

export interface PublishValidationCheckResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface PublishValidationReport {
  passed: boolean;
  checks: {
    pages: PublishValidationCheckResult;
    blocks: PublishValidationCheckResult;
    requiredFields: PublishValidationCheckResult;
    theme: PublishValidationCheckResult;
    routes: PublishValidationCheckResult;
    functions: PublishValidationCheckResult;
    flows: PublishValidationCheckResult;
    dependencies: PublishValidationCheckResult;
  };
  totalErrors: number;
  totalWarnings: number;
}

export interface StoreDeploymentSnapshot {
  id: string;
  storeId: string;
  version: number;
  pages: EditorPage[];
  themeTokens: ThemeTokens;
  themeVersionId: string;
  routes: any[];
  functions: any[];
  flows: any[];
  navigations: any[];
  contentTypes: any[];
  createdAt: string;
  createdBy: string;
}

export type DeploymentStatus = 'active' | 'superseded' | 'rolled_back' | 'failed';

export interface StoreDeployment {
  id: string;
  storeId: string;
  version: number;
  status: DeploymentStatus;
  snapshotId: string;
  validationReport: PublishValidationReport;
  revalidatedPaths: string[];
  pagesCount: number;
  routesCount: number;
  functionsCount: number;
  flowsCount: number;
  summary: string;
  publishedBy: string;
  publishedAt: string;
  durationMs: number;
}

// =========================================================================
// FLOW 24: STOREFRONT RENDERING & ISR CACHING
// =========================================================================

export interface StorefrontRenderResult {
  statusCode: number;
  html: string;
  pageTitle: string;
  storeId: string;
  storeSlug: string;
  routePath: string;
  isCached: boolean;
  revalidateSeconds: number;
  seo: {
    title: string;
    description: string;
    keywords?: string[];
    canonicalUrl?: string;
    ogImage?: string;
  };
  redirectUrl?: string;
}

export interface StorefrontSeoTags {
  title: string;
  metaDescription: string;
  keywords: string[];
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage?: string;
  ogType: string;
  twitterCard: string;
  jsonLd: Record<string, any>;
}

// =========================================================================
// FLOW 25: ANALYTICS & AI INSIGHTS
// =========================================================================

export type AnalyticsEventType =
  | 'page_view'
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_started'
  | 'purchase'
  | 'search'
  | 'form_submit';

export interface AnalyticsEventRecord {
  id: string;
  storeId: string;
  store_id?: string;
  eventType: AnalyticsEventType;
  event?: string;
  sessionId: string;
  visitorId?: string;
  customerId?: string;
  path?: string;
  metadata: Record<string, any>;
  payload?: Record<string, any>;
  createdAt: string;
  created_at?: string;
}

export interface TopProductMetric {
  id: string;
  title: string;
  revenue: number;
  unitsSold: number;
  views: number;
  conversionRate: number;
  imageUrl?: string;
}

export interface FulfillmentDelaySummary {
  delayedOrdersCount: number;
  avgDelayDays: number;
  delayedOrders: Array<{
    orderId: string;
    customerName?: string;
    delayDays: number;
    status: string;
    destination?: string;
    createdAt: string;
  }>;
}

export interface SyncErrorSummary {
  totalErrors: number;
  channels: Record<string, number>;
  recentErrors: Array<{
    id: string;
    channel: string;
    error: string;
    timestamp: string;
  }>;
}

export interface InventoryAlertSummary {
  lowStockCount: number;
  outOfStockCount: number;
  items: Array<{
    productId: string;
    title: string;
    currentStock: number;
    threshold: number;
    status: 'low_stock' | 'out_of_stock';
  }>;
}

export interface DashboardMetrics {
  revenue: number;
  previousPeriodRevenue: number;
  revenueGrowthPercent: number;
  conversionRate: number;
  previousConversionRate: number;
  aov: number;
  totalOrders: number;
  totalSessions: number;
  totalPageViews: number;
  funnel: {
    pageViews: number;
    productViews: number;
    addToCart: number;
    checkoutStarted: number;
    purchases: number;
  };
  topProducts: TopProductMetric[];
  fulfillmentDelays: FulfillmentDelaySummary;
  syncErrors: SyncErrorSummary;
  inventoryAlerts: InventoryAlertSummary;
  period: string;
  calculatedAt: string;
}

export type AiInsightType =
  | 'low_stock_alerts'
  | 'falling_conversion'
  | 'best_selling_items'
  | 'refund_spike'
  | 'logistics_bottleneck';

export type AiInsightSeverity = 'info' | 'warning' | 'critical';

export interface AiInsightRecord {
  id: string;
  storeId: string;
  type: AiInsightType;
  severity: AiInsightSeverity;
  title: string;
  message: string;
  metrics: Record<string, any>;
  suggestedAction?: string;
  status: 'active' | 'acknowledged' | 'dismissed' | 'resolved';
  createdAt: string;
  resolvedAt?: string;
}

// =========================================================================
// SHOPIFY-GRADE COLLECTION DETAIL & MANAGEMENT ENGINE SCHEMAS
// =========================================================================

export type CollectionSortOrder =
  | 'BEST_SELLING'
  | 'TITLE_ASC'
  | 'TITLE_DESC'
  | 'PRICE_ASC'
  | 'PRICE_DESC'
  | 'CREATED_DESC'
  | 'MANUAL';

export interface CollectionRule {
  column: string;
  relation: string;
  condition: string;
}

export interface CollectionRuleSet {
  appliedDisjunctively: boolean;
  rules: CollectionRule[];
  excludeRules?: CollectionRule[];
  excludeAppliedDisjunctively?: boolean;
}

export interface CollectionState {
  id: string;
  storeId?: string;
  collectionType?: 'SMART' | 'MANUAL';
  title: string;
  handle: string;
  descriptionHtml: string;
  image: { url: string; altText?: string } | null;
  sortOrder: CollectionSortOrder;
  templateSuffix: string;
  seo: { title: string; description: string };
  ruleSet: CollectionRuleSet | null;
  publicationsCount: number;
  productsCount?: number;
  featured?: boolean;
  isPublished?: boolean;
  manualProductIds?: string[];
  excludeProductIds?: string[];
  manualPositions?: Record<string, number>;
  metafields?: Array<{ key: string; value: string }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollectionProductItem {
  id: string;
  title: string;
  handle: string;
  status: 'ACTIVE' | 'DRAFT' | 'UNLISTED' | 'SUSPENDED';
  price: number;
  basePrice?: number;
  baseMrp?: number;
  sku?: string;
  images?: string[];
  coverImageUrl?: string;
  tags?: string[];
  importedFrom?: string;
  specifications?: Record<string, string>;
  featuredMedia?: {
    preview?: {
      image?: {
        url: string;
        altText?: string;
      };
    };
  };
  position?: number;
  inventoryCount?: number;
  stockQuantity?: number;
  vendor?: string;
  category?: string;
}

export interface ItemFilters {
  statuses: Array<'ACTIVE' | 'DRAFT' | 'UNLISTED' | 'SUSPENDED'>;
  query: string;
  sortOrder: string;
  pageSize: number;
  cursor?: string;
}















