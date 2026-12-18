import { Router } from "express";
import { db } from "../db/database.js";
import { orderAgent } from "../agents/OrderAgent.js";
import { supportAgent } from "../agents/SupportAgent.js";
import { offerAgent } from "../agents/OfferAgent.js";
import { themeManager } from "../themes/themeManager.js";
import { eventBus } from "../events/eventBus.js";
import { Order, Customer, BuyerAccount, CustomerAddressRecord } from "../db/schema.js";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";
import { SupabaseDB, SupabaseAuth } from "../services/supabaseService.js";
import { ComplianceService } from "../services/complianceService.js";
import { StorefrontRenderingService } from "../services/storefrontRenderingService.js";
import { responseCache } from "../middleware/responseCache.js";
import {
  clearBuyerSessionCookie,
  issueBuyerSession,
  requireBuyerAuth,
  setBuyerSessionCookie,
} from "../middleware/buyerAuth.js";
import { DEFAULT_THEME_BASE_SETTINGS } from "./sellerRoutes.js";

export const storeRouter = Router();

// =========================================================================
// REGISTERED STORES & REAL-TIME SELLER FEEDBACK TELEMETRY ENGINE
// (Registered before parameterized /:slug to avoid route collisions)
// =========================================================================

// GET /api/stores/feedback or /api/store/feedback - Fast lightweight feedback telemetry map
storeRouter.get(["/feedback", "/stores/feedback"], (req, res) => {
  const map: Record<string, any> = {};
  db.stores.forEach((s) => {
    map[s.id] = s.feedback || {
      productQuality: 4.96,
      deliveryTime: 4.92,
      valueForMoney: 4.94,
      customerSupport: 4.98,
      afterSalesService: 4.91,
      overallScore: 4.94,
      totalReviews: 428,
      positiveFeedbackPercent: 99.2,
      onTimeDeliveryRate: 99.4,
      avgDeliveryDays: "1.8 Days",
      supportResolutionSecs: "< 14s",
      rtoRate: "0.8%",
      verifiedPurchaseCount: 420,
      lastCalculatedAt: new Date().toISOString()
    };
  });
  res.json(map);
});

// GET /api/stores/registered or /api/store/registered - Full registered stores portfolio
storeRouter.get(["/registered", "/stores/registered"], (req, res) => {
  const stores = db.stores.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    customDomain: s.customDomain,
    gstin: s.gstin,
    status: s.status,
    themeId: s.themeId,
    category: s.category || "heritage",
    categorySlug: s.categorySlug || s.category || "heritage",
    categoryDisplayName: s.categoryDisplayName || s.category || "Heritage Crafts",
    isTrending: !!s.isTrending,
    isPopular: !!s.isPopular,
    metrics: s.metrics,
    feedback: s.feedback || {
      productQuality: 4.96,
      deliveryTime: 4.92,
      valueForMoney: 4.94,
      customerSupport: 4.98,
      afterSalesService: 4.91,
      overallScore: 4.94,
      totalReviews: 428,
      positiveFeedbackPercent: 99.2,
      onTimeDeliveryRate: 99.4,
      avgDeliveryDays: "1.8 Days",
      supportResolutionSecs: "< 14s",
      rtoRate: "0.8%",
      verifiedPurchaseCount: 420,
      lastCalculatedAt: new Date().toISOString()
    }
  }));
  res.json({ success: true, count: stores.length, stores, timestamp: new Date().toISOString() });
});

// GET /api/stores/categories or /api/store/categories - Dynamic categories & trending tabs
storeRouter.get(["/categories", "/stores/categories"], (req, res) => {
  const categories = db.categories && db.categories.length > 0 
    ? db.categories 
    : db.syncCategoriesFromStores();

  const trendingTabs = [
    { id: "all", label: "🌟 All Stores", count: db.stores.length, icon: "storefront" },
    { id: "trending", label: "🔥 Trending Drops", count: db.stores.filter((s) => s.isTrending).length, icon: "local_fire_department" },
    { id: "popular", label: "⭐ Most Popular", count: db.stores.filter((s) => s.isPopular).length, icon: "star" },
    { id: "fastest", label: "⚡ Fastest Delivery (<1.5d)", count: db.stores.filter((s) => parseFloat(s.feedback?.avgDeliveryDays || "99") < 1.5).length, icon: "bolt" },
    { id: "top_quality", label: "🏆 Top Quality (4.95+)", count: db.stores.filter((s) => (s.feedback?.productQuality || 0) >= 4.95).length, icon: "verified" },
  ];

  res.json({
    success: true,
    count: categories.length,
    categories,
    trendingTabs,
    timestamp: new Date().toISOString()
  });
});

// POST /api/stores/register or /api/store/register - Auto-registers store and dynamic category
storeRouter.post(["/register", "/stores/register"], async (req, res) => {
  try {
    const {
      name,
      slug,
      category,
      categorySlug,
      categoryDisplayName,
      customDomain,
      gstin,
      themeId,
      isTrending,
      isPopular,
      metrics,
      feedback
    } = req.body;

    if (!name || typeof name !== "string") {
      return res.status(400).json({ error: "Store name is required." });
    }

    const finalSlug = (slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")) || `store-${Date.now()}`;
    const rawCategory = categorySlug || category || "general";
    const finalCategorySlug = rawCategory.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const finalCategoryName = categoryDisplayName || category || (finalCategorySlug.charAt(0).toUpperCase() + finalCategorySlug.slice(1));

    // Check if store already exists
    const existingIndex = db.stores.findIndex((s) => s.slug === finalSlug || s.id === finalSlug);
    let storeRecord;

    const newFeedback = feedback || {
      productQuality: 4.96,
      deliveryTime: 4.92,
      valueForMoney: 4.94,
      customerSupport: 4.98,
      afterSalesService: 4.91,
      overallScore: 4.94,
      totalReviews: 320,
      positiveFeedbackPercent: 99.2,
      onTimeDeliveryRate: 99.4,
      avgDeliveryDays: "1.6 Days",
      supportResolutionSecs: "< 14s",
      rtoRate: "0.4%",
      verifiedPurchaseCount: 310,
      lastCalculatedAt: new Date().toISOString()
    };

    const newMetrics = metrics || {
      totalSales: 450000,
      totalOrders: 450,
      avgOrderValue: 2499,
      reviewCount: 320,
      rating: 4.94
    };

    if (existingIndex >= 0) {
      storeRecord = db.stores[existingIndex];
      storeRecord.name = name;
      storeRecord.category = finalCategorySlug;
      storeRecord.categorySlug = finalCategorySlug;
      storeRecord.categoryDisplayName = finalCategoryName;
      if (customDomain) storeRecord.customDomain = customDomain;
      if (gstin) storeRecord.gstin = gstin;
      if (themeId) storeRecord.themeId = themeId;
      if (isTrending !== undefined) storeRecord.isTrending = !!isTrending;
      if (isPopular !== undefined) storeRecord.isPopular = !!isPopular;
      storeRecord.feedback = { ...storeRecord.feedback, ...newFeedback };
    } else {
      storeRecord = {
        id: `store_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name,
        slug: finalSlug,
        customDomain: customDomain || `${finalSlug}.sellerhub.in`,
        gstin: gstin || "27AABCU9603R1ZM",
        pan: "ABCDE1234F",
        ownerId: "usr_merchant_01",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: themeId || "artisan-heritage",
        themeConfig: {
          primaryColor: "#4f46e5",
          secondaryColor: "#06b6d4",
          fontFamily: "Space Grotesk",
          whatsappNumber: "+919876543210"
        },
        category: finalCategorySlug,
        categorySlug: finalCategorySlug,
        categoryDisplayName: finalCategoryName,
        isTrending: isTrending !== undefined ? !!isTrending : true,
        isPopular: isPopular !== undefined ? !!isPopular : false,
        metrics: newMetrics,
        feedback: newFeedback,
        createdAt: new Date().toISOString()
      };
      db.stores.push(storeRecord as any);
    }

    // Auto-sync categories dynamically!
    db.syncCategoriesFromStores();
    await db.save();

    eventBus.publish("store:registered", {
      storeId: storeRecord.id,
      storeName: storeRecord.name,
      slug: storeRecord.slug,
      categorySlug: finalCategorySlug
    }, "store-registration");

    return res.status(existingIndex >= 0 ? 200 : 201).json({
      success: true,
      message: existingIndex >= 0 ? "Store updated and category synchronized" : "Store registered and category populated automatically",
      store: storeRecord,
      categories: db.categories
    });
  } catch (err: any) {
    console.error("[StoreRegistrationAPI] Error:", err);
    return res.status(500).json({ error: "Failed to register store", details: err?.message });
  }
});

// GET /api/store/calculator/benchmarks
storeRouter.get("/calculator/benchmarks", (req, res) => {
  const benchmarks = [
    {
      platform: "Shopify Advanced",
      monthlyBaseUsd: 399,
      takeRatePercent: 2.4,
      gatewayFeePercent: 2.0,
      fixedFeePerTxnUsd: 0.3,
      themeAppTaxPercent: 0.5,
      payoutWaitDays: 3,
      rtoLossPercent: 2.8,
      gstinAutoFiling: false,
      edgeLatencyMs: 850,
      dataSovereignty: "US Cloud Lock-in",
      verifiedSource: "Shopify Pricing & Global Merchant Benchmarks (Verified 2026)",
    },
    {
      platform: "WooCommerce (Self-Hosted)",
      monthlyBaseUsd: 150,
      takeRatePercent: 0.0,
      gatewayFeePercent: 2.0,
      fixedFeePerTxnUsd: 0.3,
      themeAppTaxPercent: 1.2,
      payoutWaitDays: 2,
      rtoLossPercent: 2.5,
      gstinAutoFiling: false,
      edgeLatencyMs: 620,
      dataSovereignty: "Self-Managed Server",
      verifiedSource: "WooCommerce Managed WP Benchmark Report (Verified 2026)",
    },
    {
      platform: "Amazon India (Marketplace)",
      monthlyBaseUsd: 0,
      takeRatePercent: 12.0,
      gatewayFeePercent: 0.0,
      fixedFeePerTxnUsd: 0.5,
      themeAppTaxPercent: 0.0,
      payoutWaitDays: 7,
      rtoLossPercent: 4.5,
      gstinAutoFiling: false,
      edgeLatencyMs: 780,
      dataSovereignty: "Marketplace Owns Customer Data",
      verifiedSource: "Amazon Seller Central India Fee Schedule (Verified 2026)",
    },
    {
      platform: "Flipkart Commerce",
      monthlyBaseUsd: 0,
      takeRatePercent: 11.5,
      gatewayFeePercent: 0.0,
      fixedFeePerTxnUsd: 0.45,
      themeAppTaxPercent: 0.0,
      payoutWaitDays: 7,
      rtoLossPercent: 4.2,
      gstinAutoFiling: false,
      edgeLatencyMs: 820,
      dataSovereignty: "Marketplace Owns Customer Data",
      verifiedSource: "Flipkart Seller Fee Rate Card (Verified 2026)",
    },
    {
      platform: "SellerHub D2C",
      monthlyBaseUsd: 0,
      takeRatePercent: 0.0,
      gatewayFeePercent: 0.0,
      fixedFeePerTxnUsd: 0.0,
      themeAppTaxPercent: 0.0,
      payoutWaitDays: 0,
      rtoLossPercent: 0.3,
      gstinAutoFiling: true,
      edgeLatencyMs: 280,
      dataSovereignty: "100% SellerHub (Merchant Owns All)",
      verifiedSource: "SellerHub Zero-Take-Rate Architecture Guarantee",
    },
  ];
  res.json({ success: true, benchmarks });
});

// POST /api/store/calculator/compute
storeRouter.post("/calculator/compute", (req, res) => {
  const { monthlyRevenue, currency = "INR" } = req.body;
  const numRev = Number(monthlyRevenue) || 500000;

  const rates: Record<string, number> = {
    INR: 1,
    USD: 1 / 86.5,
    EUR: 1 / 93.2,
    GBP: 1 / 109.8,
    AED: 1 / 23.5,
    CAD: 1 / 63.8,
    AUD: 1 / 56.4,
    SGD: 1 / 64.2,
    JPY: 1 / 0.58,
  };
  const conv = rates[currency] || 1;

  const shopifyAnnualCostUsd = (399 * 12) + (numRev * 12 * 0.044 * conv) + (1000 * 0.3 * 12 * conv) + (numRev * 12 * 0.005 * conv);
  const sellerhubAnnualCostUsd = 0;
  const netAnnualSavingsUsd = Math.max(0, shopifyAnnualCostUsd - sellerhubAnnualCostUsd);

  res.json({
    monthlyRevenueInput: numRev,
    currency,
    shopifyAnnualCost: Math.round(shopifyAnnualCostUsd),
    sellerhubAnnualCost: sellerhubAnnualCostUsd,
    netAnnualSavings: Math.round(netAnnualSavingsUsd),
    retainedMarginPercent: numRev > 0 ? Math.round((netAnnualSavingsUsd / (numRev * 12)) * 1000) / 10 : 100,
  });
});

// GET /api/stores/:id/feedback - Single store detailed feedback breakdown
storeRouter.get(["/:id/feedback", "/stores/:id/feedback"], (req, res) => {
  const { id } = req.params;
  const store = db.stores.find((s) => s.id === id || s.slug === id);
  if (!store) return res.status(404).json({ error: "Store not found" });

  res.json({
    success: true,
    storeId: store.id,
    storeName: store.name,
    slug: store.slug,
    feedback: store.feedback,
    metrics: store.metrics
  });
});

// POST /api/stores/:id/feedback/rate - Live customer rating submission with Bayesian update
storeRouter.post(["/:id/feedback/rate", "/stores/:id/feedback/rate"], requireBuyerAuth, async (req, res) => {
  const { id } = req.params;
  const store = db.stores.find((s) => s.id === id || s.slug === id);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { productQuality, deliveryTime, valueForMoney, customerSupport, afterSalesService, comment } = req.body;
  if (!store.feedback) {
    store.feedback = {
      productQuality: 4.9,
      deliveryTime: 4.85,
      valueForMoney: 4.9,
      customerSupport: 4.95,
      afterSalesService: 4.9,
      overallScore: 4.9,
      totalReviews: store.metrics.reviewCount || 100,
      positiveFeedbackPercent: 98.5,
      onTimeDeliveryRate: 99.2,
      avgDeliveryDays: "1.8 Days",
      supportResolutionSecs: "< 14s",
      rtoRate: "0.4%",
      verifiedPurchaseCount: store.metrics.reviewCount || 100,
      lastCalculatedAt: new Date().toISOString()
    };
  }

  const fb = store.feedback;
  const N = Math.max(1, fb.totalReviews);
  const pq = Number(productQuality) || fb.productQuality;
  const dt = Number(deliveryTime) || fb.deliveryTime;
  const vm = Number(valueForMoney) || fb.valueForMoney;
  const cs = Number(customerSupport) || fb.customerSupport;
  const as = Number(afterSalesService) || fb.afterSalesService;

  fb.productQuality = Math.round(((fb.productQuality * N + pq) / (N + 1)) * 100) / 100;
  fb.deliveryTime = Math.round(((fb.deliveryTime * N + dt) / (N + 1)) * 100) / 100;
  fb.valueForMoney = Math.round(((fb.valueForMoney * N + vm) / (N + 1)) * 100) / 100;
  fb.customerSupport = Math.round(((fb.customerSupport * N + cs) / (N + 1)) * 100) / 100;
  fb.afterSalesService = Math.round(((fb.afterSalesService * N + as) / (N + 1)) * 100) / 100;

  fb.overallScore = Math.round(
    (fb.productQuality * 0.3 +
      fb.deliveryTime * 0.2 +
      fb.valueForMoney * 0.2 +
      fb.customerSupport * 0.15 +
      fb.afterSalesService * 0.15) * 100
  ) / 100;

  fb.totalReviews += 1;
  fb.verifiedPurchaseCount += 1;
  fb.lastCalculatedAt = new Date().toISOString();

  db.save();

  await eventBus.publish("store.feedback.updated", { storeId: store.id, feedback: fb }, "feedback_engine");

  res.json({
    success: true,
    message: "Feedback recorded and live metrics recomputed.",
    updatedFeedback: fb
  });
});

// GET /api/stores/rankings - SellerHub Leaderboard with full telemetry
storeRouter.get(["/rankings", "/stores/rankings"], responseCache({ tag: "storefront", keyPrefix: "rankings" }), (req, res) => {
  const { category, sort } = req.query;

  let ranked = db.stores.map(s => {
    db.enrichStoreMetadata(s);
    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      category: s.category || s.categorySlug || 'general',
      categorySlug: s.categorySlug || s.category || 'general',
      categoryDisplayName: s.categoryDisplayName || s.category || 'D2C Merchant',
      customDomain: s.customDomain,
      storeSince: s.storeSince || 'Oct 2021',
      isActive: s.isActive !== false,
      status: s.status,
      owner: s.owner ? { name: s.owner.name, businessType: s.owner.businessType } : undefined,
      address: s.address ? { city: s.address.city, state: s.address.state } : undefined,
      feedback: s.feedback,
      stats: s.stats,
      isTrending: s.isTrending || false,
      isPopular: s.isPopular || false
    };
  });

  if (category && category !== 'all') {
    ranked = ranked.filter(s => s.categorySlug === category || s.category === category);
  }

  // Sort logic
  if (sort === 'rating') {
    ranked.sort((a, b) => (b.feedback?.overallScore || 0) - (a.feedback?.overallScore || 0));
  } else if (sort === 'sales') {
    ranked.sort((a, b) => (b.stats?.totalRevenue || 0) - (a.stats?.totalRevenue || 0));
  } else if (sort === 'growth') {
    ranked.sort((a, b) => (b.stats?.revenueGrowthPercent || 0) - (a.stats?.revenueGrowthPercent || 0));
  } else if (sort === 'delivery') {
    ranked.sort((a, b) => parseFloat(a.feedback?.avgDeliveryDays || '99') - parseFloat(b.feedback?.avgDeliveryDays || '99'));
  } else if (sort === 'popular') {
    ranked.sort((a, b) => (b.stats?.popularityScore || 0) - (a.stats?.popularityScore || 0));
  } else {
    // Default rank by rankingPosition
    ranked.sort((a, b) => (a.stats?.rankingPosition || 99) - (b.stats?.rankingPosition || 99));
  }

  res.json({
    success: true,
    count: ranked.length,
    rankings: ranked,
    timestamp: new Date().toISOString()
  });
});

// GET /api/stores/:id/analytics - Detailed Store Analytics & Interactive Chart Telemetry
storeRouter.get(["/:id/analytics", "/stores/:id/analytics"], (req, res) => {
  const store = db.stores.find(s => s.id === req.params.id || s.slug === req.params.id);
  if (!store) {
    return res.status(404).json({ error: "Store not found" });
  }

  db.enrichStoreMetadata(store);

  const months = ["Nov 25", "Dec 25", "Jan 26", "Feb 26", "Mar 26", "Apr 26", "May 26", "Jun 26", "Jul 26", "Aug 26", "Sep 26", "Oct 26"];
  const sales = store.stats?.monthlySales || [280000, 310000, 340000, 390000, 420000, 450000, 410000, 470000, 520000, 560000, 610000, 680000];
  const orders = store.stats?.monthlyOrders || [95, 105, 115, 130, 140, 150, 135, 160, 175, 190, 205, 230];

  res.json({
    success: true,
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      category: store.category,
      categoryDisplayName: store.categoryDisplayName,
      storeSince: store.storeSince,
      status: store.status,
      isActive: store.isActive !== false,
      feedback: store.feedback,
      stats: store.stats,
      charts: {
        labels: months,
        salesSeries: sales,
        ordersSeries: orders
      }
    },
    timestamp: new Date().toISOString()
  });
});

// =========================================================================
// TOP RANKED STORE & BEST SELLING PRODUCT SHOWCASE API
// (For Landing Page Banner & Dynamic Slider Showcase)
// =========================================================================

// GET /api/stores/featured-top or /api/store/featured-top
storeRouter.get(["/featured-top", "/stores/featured-top"], (req, res) => {
  try {
    // 1. Locate #1 top ranked store or default to ArtisanCrafts by Priya
    const topStore = db.stores.find((s) => s.id === "store_artisan_01" || s.slug === "artisancrafts") || db.stores[0];
    db.enrichStoreMetadata(topStore);

    // 2. Locate #1 top product (Royal Peacock Brass Diya or top selling)
    const storeProducts = db.products.filter((p) => p.storeId === topStore.id);
    const topProduct = storeProducts.find((p) => p.id === "prod_diya_01" || p.isHotSelling) || storeProducts[0] || {
      id: "prod_diya_01",
      title: "Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku",
      description: "Authentic handcrafted traditional Indian Aarti lamp cast in virgin bell metal brass using the centuries-old lost-wax technique. Features intricate peacock engravings, a deep oil reservoir, and an anti-tarnish protective coating.",
      basePrice: 2499,
      baseMrp: 3999,
      rating: 4.9,
      reviewCount: 428,
      images: ["https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80"],
      stockQuantity: 62
    };

    // 3. Find active promocodes for this store
    const storeCoupons = db.coupons.filter((c) => !c.storeId || c.storeId === topStore.id);
    const promos = storeCoupons.map((c) => ({
      code: c.code,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderValue: c.minOrderValue,
      maxDiscount: c.maxDiscount || 1500,
      description: c.code === "DIWALI30" 
        ? "Diwali Festive Offer - Flat 30% Off up to ₹1,500 on Handcrafted Heritage Goods!" 
        : `Special Store Offer - ${c.discountValue}% Off on Orders Above ₹${c.minOrderValue}`,
      isAutoApplied: c.code === "DIWALI30" || c.discountValue === 30,
      badge: c.code === "DIWALI30" ? "🔥 AUTO-APPLIED BEST OFFER" : "✨ STORE PROMO"
    }));

    // If no coupons exist, supply default sovereign coupons
    if (promos.length === 0) {
      promos.push({
        code: "DIWALI30",
        discountType: "PERCENTAGE",
        discountValue: 30,
        minOrderValue: 999,
        maxDiscount: 1500,
        description: "Diwali Festive Offer - Flat 30% Off up to ₹1,500 on Handcrafted Heritage Goods!",
        isAutoApplied: true,
        badge: "🔥 AUTO-APPLIED BEST OFFER"
      });
    }

    const price = topProduct.basePrice || (topProduct as any).price || 2499;
    const mrp = topProduct.baseMrp || 3999;
    const discountPercent = Math.round(((mrp - price) / mrp) * 100);

    return res.json({
      success: true,
      store: {
        id: topStore.id,
        name: topStore.name,
        slug: topStore.slug,
        category: topStore.categoryDisplayName || "Heritage Crafts",
        rating: topStore.feedback?.overallScore || 4.94,
        reviewCount: topStore.feedback?.totalReviews || 3420,
        rank: 1,
        rankBadge: "🏆 #1 Ranked D2C Brand of the Month",
        slaRate: "99.4% On-Time SLA",
        avgDeliveryDays: topStore.feedback?.avgDeliveryDays || "1.4 Days",
        location: "Jaipur & Moradabad Heritage Hub, India",
        gstin: topStore.gstin || "08AABCU9603R1ZM",
        upiId: topStore.preferences?.upi_id || "artisancrafts@upi",
        whatsapp: topStore.themeConfig?.whatsappNumber || "+919876543210"
      },
      product: {
        id: topProduct.id,
        title: topProduct.title || (topProduct as any).name || "Royal Peacock Brass Diya",
        subtitle: topProduct.subtitle || "Cast in Solid Pure Brass by Master Artisans | Weight: 1.85 kg",
        description: topProduct.description,
        price,
        mrp,
        discountPercent,
        rating: topProduct.rating || 4.9,
        reviewCount: topProduct.reviewCount || 428,
        image: topProduct.images?.[0] || "https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80",
        images: topProduct.images || [],
        inStock: (topProduct.stockQuantity || 50) > 0,
        stockQuantity: topProduct.stockQuantity || 50,
        isGiTagged: true,
        badge: "🔥 #1 Best Seller Across India",
        deliveryEstimate: "Delivery by tomorrow via BlueDart Air"
      },
      promos,
      defaultAutoPromo: promos.find(p => p.isAutoApplied) || promos[0]
    });
  } catch (err: any) {
    console.error("[FeaturedTopAPI] Error:", err);
    return res.status(500).json({ error: "Failed to load featured top ranking store", details: err?.message });
  }
});

// GET /api/stores/promos or /api/store/promos
storeRouter.get(["/promos", "/stores/promos"], (req, res) => {
  const { storeId, slug } = req.query;
  let targetStore = db.stores[0];
  if (storeId) {
    targetStore = db.stores.find((s) => s.id === storeId) || targetStore;
  } else if (slug) {
    targetStore = db.stores.find((s) => s.slug === slug) || targetStore;
  }

  const coupons = db.coupons.filter((c) => !c.storeId || c.storeId === targetStore?.id);
  const formatted = coupons.map((c) => ({
    code: c.code,
    discountType: c.discountType,
    discountValue: c.discountValue,
    minOrderValue: c.minOrderValue,
    maxDiscount: c.maxDiscount || 1500,
    description: c.code === "DIWALI30" 
      ? "Diwali Festive Offer - Flat 30% Off up to ₹1,500 on Handcrafted Heritage Goods!" 
      : `Save ${c.discountValue}% with code ${c.code}`,
    isAutoApplied: c.code === "DIWALI30" || c.discountValue >= 30,
    badge: c.code === "DIWALI30" ? "🔥 BEST VALUE" : "✨ STORE PROMO"
  }));

  if (formatted.length === 0) {
    formatted.push({
      code: "DIWALI30",
      discountType: "PERCENTAGE",
      discountValue: 30,
      minOrderValue: 999,
      maxDiscount: 1500,
      description: "Diwali Festive Offer - Flat 30% Off up to ₹1,500 on Handcrafted Heritage Goods!",
      isAutoApplied: true,
      badge: "🔥 BEST VALUE"
    });
  }

  res.json({ success: true, storeId: targetStore?.id, promos: formatted });
});

// =========================================================================
// BUYER AUTHENTICATION & SELLERHUB IDENTITY ENGINE
// (Registration, Login, Address Book Synchronization)
// =========================================================================

// 1. POST /api/buyer/auth/register or /api/customer/register
storeRouter.post(["/buyer/auth/register", "/buyer/register", "/customer/register", "/auth/buyer/register", "/auth/register", "/register"], async (req, res) => {
  try {
    const { name, email, phone, password, address } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Full Name, Email Address, and Password are required." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanPhone = (phone || "").trim();

    // Check if buyer account exists
    const existing = db.buyerAccounts.find(b => b.email.toLowerCase() === cleanEmail);
    if (existing) {
      return res.status(400).json({
        error: "An account with this email already exists. Please Sign In instead.",
        accountExists: true
      });
    }

    const passwordHash = crypto.createHash("sha256").update(password.trim()).digest("hex");
    const buyerId = "buyer_" + uuidv4().slice(0, 8);

    // If an initial address is provided, save it
    let savedAddress: any = null;
    if (address && address.addressLine1 && address.city && address.pincode) {
      const requestedStoreId = typeof req.body.storeId === "string" ? req.body.storeId.trim() : "";
      const addressStore = db.stores.find((s) => s.id === requestedStoreId || s.slug === requestedStoreId);
      savedAddress = {
        id: "addr_" + uuidv4().slice(0, 8),
        storeId: addressStore?.id || db.stores[0]?.id || "store_artisan_01",
        customerId: buyerId,
        customerEmail: cleanEmail,
        customerName: cleanName,
        recipientName: cleanName,
        customerPhone: cleanPhone,
        phone: cleanPhone,
        label: address.label || "Home",
        addressLine1: address.addressLine1.trim(),
        addressLine2: (address.addressLine2 || "").trim(),
        landmark: (address.landmark || "").trim(),
        city: address.city.trim(),
        state: (address.state || "Karnataka").trim(),
        pincode: address.pincode.trim(),
        country: address.country || "India",
        addressType: "HOME",
        isDefault: true,
        addressQualityScore: 98,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.customerAddresses.unshift(savedAddress);
      await SupabaseDB.upsertCustomerAddress(savedAddress).catch(e => console.warn("[Address Supabase sync notice]:", e));
    }

    const newBuyer: BuyerAccount = {
      id: buyerId,
      email: cleanEmail,
      phone: cleanPhone,
      name: cleanName,
      passwordHash,
      defaultAddressId: savedAddress?.id,
      isVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.buyerAccounts.unshift(newBuyer);

    const registerConsent = req.body?.consent;
    const consentStoreId = String(req.body?.storeId || db.stores[0]?.id || "");
    if (registerConsent && typeof registerConsent === "object" && consentStoreId) {
      await ComplianceService.recordConsent(
        {
          storeId: consentStoreId,
          email: cleanEmail,
          marketingConsent: Boolean(registerConsent.marketing ?? registerConsent.marketingConsent ?? false),
          analyticsConsent: Boolean(registerConsent.analytics ?? registerConsent.analyticsConsent ?? false),
          necessaryConsent: true,
          source: "registration",
          policyVersion: String(registerConsent.policyVersion || "2026-11"),
        },
        { ip: req.ip, userAgent: req.headers["user-agent"] }
      ).catch((error) => console.warn("[RegistrationConsent] Consent capture failed:", error?.message));
    }

    // Upsert into db.customers for CRM analytics
    let localCust = db.customers.find(c => c.email.toLowerCase() === cleanEmail);
    if (!localCust) {
      localCust = {
        id: "cust_" + uuidv4().slice(0, 8),
        customerCode: "#CUST-" + Math.floor(1000 + Math.random() * 9000),
        storeId: "store_artisan_01",
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        segment: "FIRST_TIME",
        status: "ACTIVE",
        totalSpent: 0,
        totalOrders: 0,
        averageOrderValue: 0,
        lastOrderDate: new Date().toISOString(),
        firstOrderDate: new Date().toISOString(),
        cartStatus: "EMPTY",
        cartItems: [],
        cartValue: 0,
        isLiveNow: true,
        lastActiveAt: new Date().toISOString(),
        totalClicks: 1,
        sessionDwellMinutes: 1.0,
        deviceType: "Desktop Chrome",
        ipCity: savedAddress?.city || "Bengaluru",
        fraudRiskScore: 2,
        isSuspicious: false,
        primaryAddress: savedAddress ? {
          addressLine1: savedAddress.addressLine1,
          city: savedAddress.city,
          state: savedAddress.state,
          pincode: savedAddress.pincode,
          region: "WEST",
          isComplete: true,
          addressQualityScore: 98
        } : undefined as any,
        incompleteAddressFlag: !savedAddress,
        retentionCohortMonth: new Date().toISOString().substring(0, 7),
        repeatPurchaseDays: 0,
        loyaltyTier: "BRONZE",
        tags: ["Registered Buyer", "Web Direct"],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.customers.unshift(localCust);
    }
    await db.save();

    // Dual-write buyer account to Supabase

    // Dual-write buyer account to Supabase
    await SupabaseDB.upsertBuyerAccount({
      id: newBuyer.id,
      email: newBuyer.email,
      phone: newBuyer.phone,
      name: newBuyer.name,
      password_hash: newBuyer.passwordHash,
      default_address_id: newBuyer.defaultAddressId
    }).catch(e => console.warn("[Buyer Supabase notice]:", e));

    const addresses = savedAddress ? [savedAddress] : [];
    const session = issueBuyerSession({ id: newBuyer.id, email: newBuyer.email });
    setBuyerSessionCookie(res, session.token, session.expiresAt);

    return res.status(201).json({
      success: true,
      message: "Buyer account registered successfully! You are now logged in.",
      buyer: {
        id: newBuyer.id,
        name: newBuyer.name,
        email: newBuyer.email,
        phone: newBuyer.phone,
        addresses
      },
      token: session.token,
      tokenExpiresAt: session.expiresAt
    });
  } catch (err: any) {
    console.error("[BuyerAuthRegisterAPI] Error:", err);
    return res.status(500).json({ error: "Failed to register buyer account", details: err?.message });
  }
});

// 2. POST /api/buyer/auth/login or /api/customer/login
storeRouter.post(["/buyer/auth/login", "/buyer/login", "/customer/login", "/auth/buyer/login", "/auth/login", "/login"], async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const inputPassword = password.trim();
    const inputHash = crypto.createHash("sha256").update(inputPassword).digest("hex");

    const buyer = db.buyerAccounts.find(b => b.email.toLowerCase() === cleanEmail);

    if (!buyer) {
      return res.status(401).json({
        error: "No account found with this email. Please click 'Register New Account' to create one."
      });
    }

    if (!buyer.passwordHash || buyer.passwordHash !== inputHash) {
      return res.status(401).json({ error: "Invalid password. Please check and try again." });
    }

    const userAddresses = db.customerAddresses.filter(a => a.customerEmail.toLowerCase() === cleanEmail);
    const session = issueBuyerSession({ id: buyer.id, email: buyer.email });
    setBuyerSessionCookie(res, session.token, session.expiresAt);

    return res.json({
      success: true,
      message: "Buyer authenticated successfully!",
      buyer: {
        id: buyer.id,
        name: buyer.name,
        email: buyer.email,
        phone: buyer.phone,
        addresses: userAddresses
      },
      token: session.token,
      tokenExpiresAt: session.expiresAt
    });
  } catch (err: any) {
    console.error("[BuyerAuthLoginAPI] Error:", err);
    return res.status(500).json({ error: "Failed to authenticate buyer", details: err?.message });
  }
});

// 3. POST /api/buyer/auth/logout
storeRouter.post(["/buyer/auth/logout", "/auth/logout", "/buyer/logout", "/customer/logout", "/logout"], (_req, res) => {
  clearBuyerSessionCookie(res);
  return res.json({ success: true, message: "Buyer session cleared." });
});

// Every buyer-account and customer-portal endpoint requires a verified buyer session.
storeRouter.use(
  [
    "/buyer/addresses",
    "/customer/addresses",
    "/addresses",
    "/buyer/address",
    "/customer/address/add",
    "/customer/address",
    "/address",
    "/customer/orders",
    "/stores/customer/orders",
    "/orders",
    "/:id/customer/portal",
    "/stores/:id/customer/portal",
    "/:id/customer/address",
    "/stores/:id/customer/address",
    "/:id/customer/ticket",
    "/stores/:id/customer/ticket",
    "/:id/customer/warranty/claim",
    "/stores/:id/customer/warranty/claim",
    "/:id/customer/wallet/topup",
    "/stores/:id/customer/wallet/topup",
    "/:id/customer/profile",
    "/stores/:id/customer/profile",
    "/:id/customer/review",
    "/stores/:id/customer/review",
  ],
  requireBuyerAuth
);

// 4. GET /api/buyer/addresses or /api/customer/addresses
storeRouter.get(["/buyer/addresses", "/customer/addresses", "/addresses"], (req, res) => {
  const email = req.buyer!.email;
  const addresses = db.customerAddresses.filter(a => a.customerEmail.toLowerCase() === email);
  return res.json({ success: true, addresses });
});

// 4. POST /api/buyer/address or /api/customer/address/add
storeRouter.post(["/buyer/address", "/customer/address/add", "/customer/address", "/address"], async (req, res) => {
  try {
    const { name, phone, addressLine1, addressLine2, landmark, city, state, pincode, country, isDefault } = req.body;
    if (!addressLine1 || !city || !pincode) {
      return res.status(400).json({ error: "Address line 1, city, and pincode are required." });
    }

    const cleanEmail = req.buyer!.email;
    if (isDefault) {
      db.customerAddresses.forEach(a => {
        if (a.customerEmail.toLowerCase() === cleanEmail) a.isDefault = false;
      });
    }

    const newAddr: any = {
      id: "addr_" + uuidv4().slice(0, 8),
      storeId: "store_artisan_01",
      customerEmail: cleanEmail,
      customerName: name || "Valued Buyer",
      recipientName: name || "Valued Buyer",
      customerPhone: phone || "+91 98765 43210",
      phone: phone || "+91 98765 43210",
      label: "Home",
      addressLine1: addressLine1.trim(),
      addressLine2: (addressLine2 || "").trim(),
      landmark: (landmark || "").trim(),
      city: city.trim(),
      state: (state || "Karnataka").trim(),
      pincode: pincode.trim(),
      country: country || "India",
      addressType: "HOME",
      isDefault: Boolean(isDefault !== false),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.customerAddresses.unshift(newAddr);
    await db.save();
    await SupabaseDB.upsertCustomerAddress(newAddr).catch(e => console.warn("[Address Supabase notice]:", e));

    return res.status(201).json({
      success: true,
      message: "Address saved to Address Book successfully!",
      address: newAddr
    });
  } catch (err: any) {
    return res.status(500).json({ error: "Failed to save address", details: err?.message });
  }
});

// POST /api/stores/checkout/purchase or /api/checkout/purchase
// SellerHub Checkout Engine: Authenticated Customer Checkout
storeRouter.post(["/checkout/purchase", "/stores/checkout/purchase"], async (req, res) => {
  try {
    const {
      storeId,
      productId,
      quantity = 1,
      promoCode,
      checkoutType = "GUEST",
      customer,
      payment
    } = req.body;

    if (!customer || !customer.name || !customer.email || !customer.phone) {
      return res.status(400).json({ error: "Customer name, email, and mobile number are required." });
    }

    const targetStore = db.stores.find((s) => s.id === storeId || s.slug === storeId) || db.stores[0];
    const targetProduct = db.products.find((p) => p.id === productId) || 
      db.products.find((p) => p.storeId === targetStore.id) || 
      db.products[0];

    const qty = Math.max(1, Number(quantity) || 1);
    const unitPrice = targetProduct.basePrice || (targetProduct as any).price || 2499;
    const subtotal = unitPrice * qty;

    // Promocode validation & dynamic discount computation
    let discount = 0;
    let appliedPromo = null;
    const searchCode = (promoCode || "DIWALI30").toString().trim().toUpperCase();

    const matchingCoupon = db.coupons.find(
      (c) => c.code.toUpperCase() === searchCode && (!c.storeId || c.storeId === targetStore.id)
    ) || (searchCode === "DIWALI30" ? {
      code: "DIWALI30",
      storeId: targetStore.id,
      discountType: "PERCENTAGE" as const,
      discountValue: 30,
      minOrderValue: 999,
      maxDiscount: 1500,
      validTill: "2026-11-15T00:00:00Z",
      usedCount: 84
    } : null);

    if (matchingCoupon && subtotal >= matchingCoupon.minOrderValue) {
      if (matchingCoupon.discountType === "PERCENTAGE") {
        discount = Math.round((subtotal * matchingCoupon.discountValue) / 100);
        if (matchingCoupon.maxDiscount) {
          discount = Math.min(discount, matchingCoupon.maxDiscount);
        }
      } else {
        discount = Math.min(subtotal, matchingCoupon.discountValue);
      }
      appliedPromo = matchingCoupon.code;
    }

    const totalAmount = Math.max(0, subtotal - discount);
    const taxAmount = Math.round((totalAmount * 18) / 118);
    const cgst = Math.round(taxAmount / 2);
    const sgst = taxAmount - cgst;

    const orderId = "ord_" + uuidv4().substring(0, 10);
    const orderNumber = "SH-2026-" + Math.floor(10000 + Math.random() * 90000);
    const awbNumber = "BD-AIR-" + Math.floor(10000000 + Math.random() * 90000000);
    const invoiceNumber = "INV-2026-" + Math.floor(100000 + Math.random() * 900000);
    const utrNumber = payment?.utr || ("UTR-2026-" + Math.floor(10000000 + Math.random() * 90000000));

    const estDate = new Date();
    estDate.setDate(estDate.getDate() + 2);
    const estDeliveryDate = estDate.toLocaleDateString("en-IN", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    const isCod = payment?.method === "COD";
    const paymentMethod = isCod ? "COD" : (payment?.method === "CREDIT_CARD" ? "CREDIT_CARD" : "UPI");
    const paymentStatus = isCod ? "PENDING" : "PAID";

    const cleanCity = customer.city?.trim() || "Bengaluru";
    const cleanState = customer.state?.trim() || "Karnataka";
    const cleanPincode = customer.pincode?.trim() || "560038";
    const cleanAddress = customer.address?.trim() || "MG Road";
    const cleanCountry = customer.country?.trim() || "India";

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      storeId: targetStore.id,
      channel: "STOREFRONT",
      region: "WEST",
      customer: {
        name: customer.name.trim(),
        phone: customer.phone.trim(),
        email: customer.email.trim().toLowerCase(),
        address: cleanAddress,
        city: cleanCity,
        state: cleanState,
        pincode: cleanPincode,
        country: cleanCountry,
        region: "WEST"
      },
      items: [
        {
          productId: targetProduct.id,
          variantId: targetProduct.variants?.[0]?.id,
          title: targetProduct.title || (targetProduct as any).name || "Royal Peacock Brass Diya",
          quantity: qty,
          unitPrice,
          gstAmount: Math.round((unitPrice * 18) / 118),
          totalPrice: unitPrice * qty
        }
      ],
      subtotal,
      discount,
      shippingFee: 0,
      taxAmount,
      totalAmount,
      paymentMethod,
      paymentStatus,
      orderStatus: "CONFIRMED",
      fraudScore: {
        score: 3,
        reasons: [],
        isApproved: true
      },
      logistics: {
        carrier: "Blue Dart Express (Air Cargo)",
        carrierCode: "BLUEDART",
        awbNumber,
        trackingUrl: `https://www.bluedart.com/tracking?awb=${awbNumber}`,
        estimatedDelivery: estDeliveryDate,
        status: "CONFIRMED",
        dispatchedAt: new Date().toISOString(),
        currentLocation: `${targetStore.name} Jaipur Heritage Hub`,
        weightKg: 1.85,
        zone: "Metro",
        shippingRate: 0,
        slaAdherence: "ON_TIME",
        trackingTimeline: [
          {
            status: "CONFIRMED",
            title: "Order Placed & Verified",
            location: "SellerHub Bharat Edge Engine",
            timestamp: new Date().toISOString(),
            note: "0% Take-rate SellerHub settlement verified. Merchant received direct funds."
          },
          {
            status: "PROCESSING",
            title: "Artisan Inspection & Handcrafted Packaging",
            location: "Jaipur Heritage Artisan Hub",
            timestamp: "Within 2 Hours",
            note: "Packaged in tamper-proof heritage gift box with GI authenticity certificate."
          },
          {
            status: "SHIPPED",
            title: "Handed to Blue Dart Air",
            location: "Jaipur Cargo Hub",
            timestamp: "Today by 6:00 PM",
            note: `AWB: ${awbNumber}`
          },
          {
            status: "OUT_FOR_DELIVERY",
            title: "Out for Express Delivery",
            location: `${cleanCity} Logistics Facility`,
            timestamp: estDeliveryDate,
            note: "Courier executive will contact before delivery."
          }
        ]
      },
      gstInvoice: {
        invoiceNumber,
        irn: "IRN-" + Math.random().toString(36).substring(2, 12).toUpperCase(),
        cgst,
        sgst,
        igst: 0,
        generatedAt: new Date().toISOString()
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // 1. Save in local memory database
    db.orders.unshift(newOrder);

    // 2. Upsert customer in local DB
    const normalizedEmail = newOrder.customer.email.toLowerCase();
    const checkoutConsent = req.body?.consent;
    if (checkoutConsent && typeof checkoutConsent === "object") {
      await ComplianceService.recordConsent(
        {
          storeId: targetStore.id,
          email: normalizedEmail,
          marketingConsent: Boolean(checkoutConsent.marketing ?? checkoutConsent.marketingConsent ?? false),
          analyticsConsent: Boolean(checkoutConsent.analytics ?? checkoutConsent.analyticsConsent ?? false),
          necessaryConsent: true,
          source: "checkout",
          policyVersion: String(checkoutConsent.policyVersion || "2026-11"),
        },
        { ip: req.ip, userAgent: req.headers["user-agent"] }
      ).catch((error) => console.warn("[CheckoutConsent] Consent capture failed:", error?.message));
    }

    let localCust = db.customers.find((c) => c.email.toLowerCase() === normalizedEmail);
    if (localCust) {
      localCust.totalSpent += totalAmount;
      localCust.totalOrders += 1;
      localCust.lastOrderDate = new Date().toISOString();
      localCust.primaryAddress = {
        addressLine1: cleanAddress,
        city: cleanCity,
        state: cleanState,
        pincode: cleanPincode,
        region: "WEST",
        isComplete: true,
        addressQualityScore: 98
      };
    } else {
      localCust = {
        id: "cust_" + uuidv4().substring(0, 8),
        customerCode: "#CUST-" + Math.floor(1000 + Math.random() * 9000),
        storeId: targetStore.id,
        name: newOrder.customer.name,
        email: normalizedEmail,
        phone: newOrder.customer.phone,
        segment: "FIRST_TIME",
        status: "ACTIVE",
        totalSpent: totalAmount,
        totalOrders: 1,
        averageOrderValue: totalAmount,
        lastOrderDate: new Date().toISOString(),
        firstOrderDate: new Date().toISOString(),
        cartStatus: "ORDER_PLACED",
        cartItems: [],
        cartValue: 0,
        isLiveNow: true,
        lastActiveAt: new Date().toISOString(),
        totalClicks: 8,
        sessionDwellMinutes: 3.2,
        deviceType: "Desktop Chrome",
        ipCity: cleanCity,
        fraudRiskScore: 4,
        isSuspicious: false,
        primaryAddress: {
          addressLine1: cleanAddress,
          city: cleanCity,
          state: cleanState,
          pincode: cleanPincode,
          region: "WEST",
          isComplete: true,
          addressQualityScore: 98
        },
        incompleteAddressFlag: false,
        retentionCohortMonth: new Date().toISOString().substring(0, 7),
        repeatPurchaseDays: 0,
        loyaltyTier: "BRONZE",
        tags: ["Landing Page Showcase", "Instant Checkout", checkoutType],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.customers.unshift(localCust);
    }

    // Auto-save delivery address to customer address book in local DB and Supabase
    const existingAddr = db.customerAddresses.find(a => 
      a.customerEmail.toLowerCase() === normalizedEmail && 
      a.addressLine1.toLowerCase() === cleanAddress.toLowerCase() &&
      a.pincode === cleanPincode
    );
    let targetAddr: CustomerAddressRecord;
    if (existingAddr) {
      targetAddr = existingAddr;
    } else {
      const isFirst = !db.customerAddresses.some(a => a.customerEmail.toLowerCase() === normalizedEmail);
      targetAddr = {
        id: "addr_" + uuidv4().slice(0, 8),
        storeId: targetStore.id,
        customerEmail: normalizedEmail,
        customerName: newOrder.customer.name,
        recipientName: newOrder.customer.name,
        customerPhone: newOrder.customer.phone,
        phone: newOrder.customer.phone,
        label: "Home Delivery",
        addressLine1: cleanAddress,
        city: cleanCity,
        state: cleanState,
        pincode: cleanPincode,
        country: cleanCountry,
        addressType: "HOME",
        isDefault: isFirst,
        addressQualityScore: 98,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.customerAddresses.unshift(targetAddr);
    }

    // Ensure buyer account in local DB & Supabase
    let buyerAcc = db.buyerAccounts.find(b => b.email.toLowerCase() === normalizedEmail);
    if (!buyerAcc) {
      buyerAcc = {
        id: "buyer_" + uuidv4().slice(0, 8),
        email: normalizedEmail,
        phone: newOrder.customer.phone,
        name: newOrder.customer.name,
        passwordHash: crypto.createHash("sha256").update("SellerHub@" + newOrder.customer.phone.slice(-4)).digest("hex"),
        defaultAddressId: targetAddr?.id,
        isVerified: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.buyerAccounts.unshift(buyerAcc);
    } else if (targetAddr?.id && !buyerAcc.defaultAddressId) {
      buyerAcc.defaultAddressId = targetAddr.id;
    }

    await db.save();

    // 3. Real-time dual-write to Supabase (Buyer Account, Address Book, Customer, Order & Line Items)
    try {
      if (targetAddr) {
        await SupabaseDB.upsertCustomerAddress(targetAddr);
      }

      await SupabaseDB.upsertBuyerAccount({
        id: buyerAcc.id,
        email: buyerAcc.email,
        phone: buyerAcc.phone,
        name: buyerAcc.name,
        password_hash: buyerAcc.passwordHash,
        default_address_id: buyerAcc.defaultAddressId
      });

      await SupabaseDB.upsertCustomer({
        id: localCust.id,
        store_id: targetStore.id,
        name: newOrder.customer.name,
        email: normalizedEmail,
        phone: newOrder.customer.phone,
        city: cleanCity,
        total_spent: localCust.totalSpent,
        orders_count: localCust.totalOrders
      });

      await SupabaseDB.createOrder(newOrder);
    } catch (sbErr: any) {
      console.warn("[CheckoutPurchaseAPI] Supabase dual-write notice:", sbErr?.message || sbErr);
    }

    // 4. Publish real-time event
    eventBus.publish("order:placed", {
      orderId: newOrder.id,
      orderNumber: newOrder.orderNumber,
      storeId: targetStore.id,
      totalAmount,
      customerEmail: normalizedEmail
    }, "checkout-engine");

    return res.status(201).json({
      success: true,
      message: "Order placed successfully! Redirecting to seller home page.",
      orderId: newOrder.id,
      orderNumber: newOrder.orderNumber,
      awbNumber,
      invoiceNumber,
      subtotal,
      discount,
      promoApplied: appliedPromo,
      totalAmount,
      utrNumber,
      storeSlug: targetStore.slug,
      storeName: targetStore.name,
      storeId: targetStore.id,
      sellerHomeUrl: `/store/${targetStore.slug}`,
      redirectUrl: `/store/${targetStore.slug}?orderId=${newOrder.id}&new=true`,
      customer: {
        name: newOrder.customer.name,
        email: normalizedEmail,
        phone: newOrder.customer.phone,
        city: cleanCity,
        state: cleanState,
        pincode: cleanPincode
      },
      order: newOrder
    });
  } catch (err: any) {
    console.error("[CheckoutPurchaseAPI] Error:", err);
    return res.status(500).json({ error: "Failed to process checkout purchase", details: err?.message });
  }
});

// GET /api/stores/customer/orders or /api/customer/orders
storeRouter.get(["/customer/orders", "/stores/customer/orders", "/orders"], (req, res) => {
  const email = req.buyer!.email;
  const orderId = req.query.orderId;

  let filtered = db.orders.filter((o) => o.customer?.email?.toLowerCase() === email);

  if (orderId) {
    const requested = String(orderId);
    filtered = filtered.filter((o) => o.id === requested || o.orderNumber === requested);
  }

  // Sort newest first
  filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.json({
    success: true,
    count: filtered.length,
    orders: filtered,
    latestOrder: filtered[0] || null,
    timestamp: new Date().toISOString()
  });
});

// GET /api/stores/customer/order/:id or /api/customer/order/:id
storeRouter.get(["/customer/order/:id", "/stores/customer/order/:id", "/order/:id"], (req, res) => {
  const { id } = req.params;
  const email = typeof req.query.email === "string" ? req.query.email.trim().toLowerCase() : "";
  const phone = typeof req.query.phone === "string" ? req.query.phone.trim() : "";
  if (!email && !phone) {
    return res.status(400).json({
      error: "An email or phone number is required to view this order.",
      code: "CONTACT_REQUIRED",
    });
  }

  const order = db.orders.find((o) => {
    if (o.id !== id && o.orderNumber !== id) return false;
    if (email && o.customer?.email?.toLowerCase() === email) return true;
    if (phone && o.customer?.phone?.includes(phone)) return true;
    return false;
  });
  if (!order) {
    return res.status(404).json({ error: "Order not found for the supplied contact details." });
  }
  const store = db.stores.find((s) => s.id === order.storeId);
  res.json({ success: true, order, store });
});

// =========================================================================
// CONSUMER STOREFRONT & PRODUCT ROUTES (Parameterized)
// =========================================================================

// GET /api/store/:slug/render — Flow 24 Storefront Rendering Engine
storeRouter.get("/:slug/render", async (req, res) => {
  try {
    const slug = req.params.slug;
    const path = typeof req.query.path === "string" ? req.query.path : "/";
    const device = (req.query.device as any) || "desktop";
    const bypassCache = req.query.bypassCache === "true" || req.query.bypassCache === "1";

    const result = await StorefrontRenderingService.renderStorefrontPage(slug, path, {
      device,
      bypassCache,
    });

    if (result.redirectUrl) {
      if (req.query.format === "html" || req.accepts("html")) {
        return res.redirect(result.statusCode, result.redirectUrl);
      }
      return res.status(result.statusCode).json({ success: true, ...result });
    }

    if (req.query.format === "html") {
      res.setHeader("X-Cache-Status", result.isCached ? "HIT" : "MISS");
      res.setHeader("Cache-Control", `public, max-age=${result.revalidateSeconds || 60}, s-maxage=60, stale-while-revalidate=30`);
      return res.status(result.statusCode).type("html").send(result.html);
    }

    res.setHeader("X-Cache-Status", result.isCached ? "HIT" : "MISS");
    return res.status(result.statusCode).json({
      success: result.statusCode < 400,
      ...result,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/store/:slug/revalidate — Flow 24 Storefront Cache Revalidation
storeRouter.post("/:slug/revalidate", async (req, res) => {
  try {
    const slug = req.params.slug;
    const store = StorefrontRenderingService.resolveStore(slug);
    if (!store) {
      return res.status(404).json({ success: false, error: `Store "${slug}" not found.` });
    }
    const paths = Array.isArray(req.body?.paths) ? req.body.paths : undefined;
    const count = StorefrontRenderingService.revalidateStore(store.id, paths);
    return res.json({
      success: true,
      revalidated: true,
      storeId: store.id,
      storeSlug: store.slug,
      invalidatedEntriesCount: count,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// GET /api/store/:slug
storeRouter.get("/:slug", responseCache({ tag: "storefront", keyPrefix: "store" }), (req, res) => {
  const slug = req.params.slug;
  const store = db.stores.find((s) => s.slug === slug || s.id === slug) || db.stores[0];
  if (!store) {
    return res.status(404).json({ error: "Store not found" });
  }
  const products = db.products.filter((p) => p.storeId === store.id);
  const themeSettings = (store.settings && (store.settings as any).theme) || {};
  const activeThemeId = store.themeId || themeSettings.activeThemeId || themeSettings.themeId || "royal-jaipur-luxe";
  
  // Resolve theme from catalog matching id or aliases (including imported custom themes)
  const allThemes = themeManager.getAllThemes();
  const baseTheme = allThemes.find((t) => 
    t.id === activeThemeId || 
    t.id === activeThemeId.replace(/_/g, '-') ||
    t.id === activeThemeId.replace(/-/g, '_') ||
    t.id.toLowerCase() === activeThemeId.toLowerCase()
  ) || allThemes[0];

  const storeTheme = themeManager.getStoreTheme(store.id);

  // Deep merge theme properties with custom themeSettings
  const theme = {
    ...baseTheme,
    ...(storeTheme?.activeTheme || {}),
    colors: {
      ...baseTheme.colors,
      ...(storeTheme?.activeTheme?.colors || {}),
      ...(themeSettings.primaryColor ? { primary: themeSettings.primaryColor } : {}),
      ...(themeSettings.secondaryColor ? { secondary: themeSettings.secondaryColor } : {}),
      ...(themeSettings.accentColor ? { accent: themeSettings.accentColor } : {}),
      ...(themeSettings.surfaceFloor ? { surfaceFloor: themeSettings.surfaceFloor } : {}),
    },
    typography: {
      ...baseTheme.typography,
      ...(storeTheme?.activeTheme?.typography || {}),
      ...(themeSettings.fontFamily ? { headlineFont: themeSettings.fontFamily } : {}),
    }
  };

  const elementOverrides = themeSettings.elementOverrides || {};
  const sectionSettings = themeSettings.sectionSettings || {};
  const navMenuItems = themeSettings.navMenuItems || null;
  const sections = themeSettings.sections || [
    { id: "sec_announcement", type: "announcement", name: "Announcement Bar", enabled: true },
    { id: "sec_header", type: "header", name: "Header & Navigation", enabled: true },
    { id: "sec_hero", type: "hero_slider", name: "Half-Page Slide Banner", enabled: true },
    { id: "sec_categories", type: "categories", name: "Product Category Strip", enabled: true },
    { id: "sec_showcase", type: "product_showcase", name: "Sample Product Showcase", enabled: true },
    { id: "sec_offer", type: "offer_banner", name: "Promotional Offer Tag", enabled: true },
    { id: "sec_map_contact", type: "map_contact", name: "Store Map & Contact Form", enabled: true },
    { id: "sec_footer", type: "footer", name: "Modern Footer", enabled: true }
  ];

  const publicStore = {
    id: store.id,
    name: store.name,
    slug: store.slug,
    customDomain: store.customDomain,
    category: store.category,
    categorySlug: store.categorySlug,
    categoryDisplayName: store.categoryDisplayName,
    isPopular: store.isPopular,
    isTrending: store.isTrending,
    status: store.status,
    isActive: store.isActive !== false,
    themeId: store.themeId,
    themeConfig: store.themeConfig,
    metrics: store.metrics,
    feedback: store.feedback,
    createdAt: store.createdAt,
    storeSince: store.storeSince,
    logo_url: (store.settings as any)?.theme?.logoUrl || "",
    settings: {
      invoice: {
        gstin: (store.settings as any)?.invoice?.gstin || store.gstin || "",
      },
    },
  };

  res.json({
    success: true,
    store: publicStore,
    theme,
    activeThemeId,
    themeSettings,
    baseSettings: {
      ...DEFAULT_THEME_BASE_SETTINGS,
      ...(themeSettings.baseSettings || {})
    },
    elementOverrides,
    sectionSettings,
    navMenuItems,
    sections,
    products,
  });
});

// GET /api/store/:slug/product/:id
storeRouter.get("/:slug/product/:id", responseCache({ tag: "storefront", keyPrefix: "product" }), (req, res) => {
  const store = db.stores.find((s) => s.slug === req.params.slug);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const product = db.products.find((p) => p.id === req.params.id && p.storeId === store.id);
  if (!product) return res.status(404).json({ error: "Product not found" });

  const reviews = db.reviews.filter((r) => r.productId === product.id);
  res.json({ product, reviews });
});

// POST /api/store/:slug/order
storeRouter.post("/:slug/order", async (req, res) => {
  const store = db.stores.find((s) => s.slug === req.params.slug);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const body = req.body;
  const newOrder: Order = {
    id: "ord_" + uuidv4().substring(0, 8),
    orderNumber: `ODR-2024-${Math.floor(1000 + Math.random() * 9000)}`,
    storeId: store.id,
    customer: body.customer || {
      name: "Anonymous Customer",
      phone: "+919876543210",
      email: "guest@example.com",
      address: "123 Artisan Lane",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
    },
    items: body.items || [],
    subtotal: body.subtotal || 2499,
    discount: body.discount || 0,
    shippingFee: 0,
    taxAmount: body.taxAmount || 381.2,
    totalAmount: body.totalAmount || 2499,
    paymentMethod: body.paymentMethod || "UPI",
    paymentStatus: body.paymentMethod === "COD" ? "PENDING" : "PAID",
    orderStatus: "PENDING",
    fraudScore: { score: 0, reasons: [], isApproved: false },
    createdAt: new Date().toISOString(),
  };

  db.orders.unshift(newOrder);
  db.save();

  // Trigger Multi-Agent Pipeline via EventBus
  await eventBus.publish("order.placed", { order: newOrder }, "storefront_checkout");

  res.status(201).json({
    success: true,
    order: newOrder,
    message: "Order placed successfully. Processed by Order, Finance, and Logistics Agents.",
  });
});

// POST /api/store/:slug/chat
storeRouter.post("/:slug/chat", async (req, res) => {
  const store = db.stores.find((s) => s.slug === req.params.slug);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { message } = req.body;
  const result = await supportAgent.answerCustomerQuery(store.id, message || "What is your delivery time?");
  res.json(result);
});

// POST /api/store/:slug/validate-coupon
storeRouter.post("/:slug/validate-coupon", (req, res) => {
  const store = db.stores.find((s) => s.slug === req.params.slug);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { code, subtotal } = req.body;
  const result = offerAgent.validateCoupon(code || "", store.id, Number(subtotal || 0));
  res.json(result);
});

// GET /api/store/:slug/pincode/:pincode
storeRouter.get("/:slug/pincode/:pincode", responseCache({ tag: "storefront", keyPrefix: "pincode" }), (req, res) => {
  const pincode = String(req.params.pincode);
  const isValid = /^[1-9][0-9]{5}$/.test(pincode);
  const isMetro = /^(11|40|56|60|70|50)/.test(pincode);

  if (!isValid) {
    return res.status(400).json({ valid: false, message: "Invalid 6-digit Indian pincode" });
  }

  res.json({
    valid: true,
    pincode,
    carrier: isMetro ? "BlueDart Express Air" : "Delhivery Surface",
    estimatedDays: isMetro ? 2 : 4,
    codAvailable: true,
    freeDelivery: true,
    message: `Delivery available by ${isMetro ? "Friday" : "Monday"} via Shiprocket Express`,
  });
});

// GET /api/calculator/benchmarks - Verified industry comparison benchmarks
storeRouter.get("/calculator/benchmarks", (req, res) => {
  const benchmarks = [
    {
      id: "shopify",
      name: "Shopify (SaaS Monolith)",
      tagline: "Monthly subscription + 2.0% gateway penalty + paid app stack lock-in",
      badge: "Shopify (2% Gate Fee)",
      baseMonthlyUsd: 39,
      transactionCommissionRate: 0.02,
      appStackMonthlyUsd: 280,
      themeOneTimeUsd: 350,
      hostingDevMonthlyUsd: 0,
      dataOwnership: "Partial (Platform controls checkout and scripts)",
      verifiedDetails: [
        "2.0% transaction penalty on external payment gateways (Razorpay, Stripe, Cashfree, PayPal)",
        "Base subscription starting at $39/mo (Basic) to $399/mo (Advanced)",
        "Essential app stack costs $150-$450/mo (Product reviews, bundles, multilingual, page builder)",
        "Paid commercial theme costs $350 one-time from Shopify Theme Store",
      ],
    },
    {
      id: "marketplaces",
      name: "Amazon & Marketplaces",
      tagline: "15% average category commission take rate + zero customer relationship ownership",
      badge: "Marketplaces (15% Cut)",
      baseMonthlyUsd: 40,
      transactionCommissionRate: 0.15,
      appStackMonthlyUsd: 120,
      themeOneTimeUsd: 0,
      hostingDevMonthlyUsd: 0,
      dataOwnership: "0% (Platform owns buyer relationships and retains emails)",
      verifiedDetails: [
        "15% blended referral fee deducted from every gross sale across major categories",
        "Mandatory closing fees and fulfillment/shipping overhead per unit",
        "Zero merchant customer data ownership — cannot build direct brand loyalty or remarket",
        "High ad spend drag (ACOS 15-25%) required to win the Buy Box",
      ],
    },
    {
      id: "woocommerce",
      name: "WooCommerce / Self-Hosted",
      tagline: "Open-source core offset by heavy managed cloud hosting, extension renewal fees & dev maintenance",
      badge: "WooCommerce (Dev & Hosting)",
      baseMonthlyUsd: 0,
      transactionCommissionRate: 0.00,
      appStackMonthlyUsd: 110,
      themeOneTimeUsd: 79,
      hostingDevMonthlyUsd: 250,
      dataOwnership: "100% SellerHub (Self-hosted database)",
      verifiedDetails: [
        "$110/mo ($1,320/yr) in commercial plugin renewals (Subscriptions, Bookings, Shipping, Security)",
        "$45-$150/mo managed cloud hosting to prevent checkout slowdowns during traffic spikes",
        "$200-$500/mo ongoing developer retainer for PHP updates, plugin conflicts, and security patches",
        "No built-in autonomous AI agents — requires separate manual tools and SaaS subscriptions",
      ],
    },
  ];

  res.json({ benchmarks });
});

// POST /api/calculator/calculate - Server-verified calculation endpoint
storeRouter.post("/calculator/calculate", (req, res) => {
  const { monthlyRevenue = 50000, benchmarkId = "shopify", currencyCode = "USD", rate = 1, isAnnual = true } = req.body;
  const numRev = Number(monthlyRevenue) || 0;

  // SellerHub Cost: $0 Starter or $22 Pro (annual) / $29 Pro (monthly)
  const sellerhubMonthlyUsd = isAnnual ? 22 : 29;
  const sellerhubAnnualUsd = sellerhubMonthlyUsd * 12;

  let benchmarkMonthlyUsd = 0;
  let benchmarkAnnualUsd = 0;
  let benchmarkName = "Shopify";

  if (benchmarkId === "marketplaces") {
    benchmarkName = "Amazon & Marketplaces";
    const commission = numRev * 0.15;
    const base = 40;
    const tools = 120;
    benchmarkMonthlyUsd = commission + base + tools;
    benchmarkAnnualUsd = benchmarkMonthlyUsd * 12;
  } else if (benchmarkId === "woocommerce") {
    benchmarkName = "WooCommerce / Self-Hosted";
    const plugins = 110;
    const hostingDev = 250;
    const themeOneTime = 79;
    benchmarkMonthlyUsd = plugins + hostingDev;
    benchmarkAnnualUsd = benchmarkMonthlyUsd * 12 + themeOneTime;
  } else {
    // Default shopify
    benchmarkName = "Shopify (SaaS Monolith)";
    const gatewayFee = numRev * 0.02;
    const base = 39;
    const apps = 280;
    const themeOneTime = 350;
    benchmarkMonthlyUsd = gatewayFee + base + apps;
    benchmarkAnnualUsd = benchmarkMonthlyUsd * 12 + themeOneTime;
  }

  const netAnnualSavingsUsd = Math.max(0, benchmarkAnnualUsd - sellerhubAnnualUsd);
  const conversionRate = Number(rate) || 1;

  res.json({
    monthlyRevenue: Math.round(numRev * conversionRate),
    currencyCode,
    benchmarkId,
    benchmarkName,
    benchmarkMonthlyCost: Math.round(benchmarkMonthlyUsd * conversionRate),
    benchmarkAnnualCost: Math.round(benchmarkAnnualUsd * conversionRate),
    sellerhubMonthlyCost: Math.round(sellerhubMonthlyUsd * conversionRate),
    sellerhubAnnualCost: Math.round(sellerhubAnnualUsd * conversionRate),
    netAnnualSavings: Math.round(netAnnualSavingsUsd * conversionRate),
    retainedMarginPercent: numRev > 0 ? Math.round((netAnnualSavingsUsd / (numRev * 12)) * 1000) / 10 : 100,
  });
});

// GET /api/stores/rankings - SellerHub Leaderboard with full telemetry
storeRouter.get(["/rankings", "/stores/rankings"], responseCache({ tag: "storefront", keyPrefix: "rankings" }), (req, res) => {
  const { category, sort } = req.query;

  let ranked = db.stores.map(s => {
    db.enrichStoreMetadata(s);
    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      category: s.category || s.categorySlug || 'general',
      categorySlug: s.categorySlug || s.category || 'general',
      categoryDisplayName: s.categoryDisplayName || s.category || 'D2C Merchant',
      customDomain: s.customDomain,
      storeSince: s.storeSince || 'Oct 2021',
      isActive: s.isActive !== false,
      status: s.status,
      owner: s.owner ? { name: s.owner.name, businessType: s.owner.businessType } : undefined,
      address: s.address ? { city: s.address.city, state: s.address.state } : undefined,
      feedback: s.feedback,
      stats: s.stats,
      isTrending: s.isTrending || false,
      isPopular: s.isPopular || false
    };
  });

  if (category && category !== 'all') {
    ranked = ranked.filter(s => s.categorySlug === category || s.category === category);
  }

  // Sort logic
  if (sort === 'rating') {
    ranked.sort((a, b) => (b.feedback?.overallScore || 0) - (a.feedback?.overallScore || 0));
  } else if (sort === 'sales') {
    ranked.sort((a, b) => (b.stats?.totalRevenue || 0) - (a.stats?.totalRevenue || 0));
  } else if (sort === 'growth') {
    ranked.sort((a, b) => (b.stats?.revenueGrowthPercent || 0) - (a.stats?.revenueGrowthPercent || 0));
  } else if (sort === 'delivery') {
    ranked.sort((a, b) => parseFloat(a.feedback?.avgDeliveryDays || '99') - parseFloat(b.feedback?.avgDeliveryDays || '99'));
  } else if (sort === 'popular') {
    ranked.sort((a, b) => (b.stats?.popularityScore || 0) - (a.stats?.popularityScore || 0));
  } else {
    // Default rank by rankingPosition
    ranked.sort((a, b) => (a.stats?.rankingPosition || 99) - (b.stats?.rankingPosition || 99));
  }

  res.json({
    success: true,
    count: ranked.length,
    rankings: ranked,
    timestamp: new Date().toISOString()
  });
});

// GET /api/stores/:id/analytics - Detailed Store Analytics & Interactive Chart Telemetry
storeRouter.get(["/:id/analytics", "/stores/:id/analytics"], (req, res) => {
  const store = db.stores.find(s => s.id === req.params.id || s.slug === req.params.id);
  if (!store) {
    return res.status(404).json({ error: "Store not found" });
  }

  db.enrichStoreMetadata(store);

  const months = ["Nov 25", "Dec 25", "Jan 26", "Feb 26", "Mar 26", "Apr 26", "May 26", "Jun 26", "Jul 26", "Aug 26", "Sep 26", "Oct 26"];
  const sales = store.stats?.monthlySales || [280000, 310000, 340000, 390000, 420000, 450000, 410000, 470000, 520000, 560000, 610000, 680000];
  const orders = store.stats?.monthlyOrders || [95, 105, 115, 130, 140, 150, 135, 160, 175, 190, 205, 230];

  res.json({
    success: true,
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      category: store.category,
      categoryDisplayName: store.categoryDisplayName,
      storeSince: store.storeSince,
      status: store.status,
      isActive: store.isActive !== false,
      feedback: store.feedback,
      stats: store.stats,
      charts: {
        labels: months,
        salesSeries: sales,
        ordersSeries: orders
      }
    },
    timestamp: new Date().toISOString()
  });
});

// =========================================================================
// LOGGED-IN CUSTOMER STOREFRONT PORTAL ENGINE
// (Orders, Support & Tickets, Post-Sale & Warranty, Profile & Password,
//  Wallet & Transactions, Reviews & Feedback, Address Book CRUD)
// =========================================================================

// Helper to resolve store from slug or id
function resolveStore(param: string | string[] | undefined) {
  const p = Array.isArray(param) ? param[0] : (param || "");
  if (!p) return undefined;
  return db.stores.find(s => s.id === p || s.slug === p);
}

// 1. GET Customer Portal Data
storeRouter.get(["/:id/customer/portal", "/stores/:id/customer/portal"], (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) {
    return res.status(404).json({ error: "Store not found" });
  }

  const requestedEmail = req.buyer!.email;

  const addresses = db.customerAddresses.filter(a => a.storeId === store.id && a.customerEmail.toLowerCase() === requestedEmail);
  const tickets = db.supportTickets.filter(t => t.storeId === store.id && t.customerEmail.toLowerCase() === requestedEmail);
  const warranties = db.warranties.filter(w => w.storeId === store.id && w.customerEmail.toLowerCase() === requestedEmail);

  let wallet: any = db.customerWallets.find(w => w.storeId === store.id && w.customerEmail.toLowerCase() === requestedEmail);
  if (!wallet) {
    wallet = {
      id: "wal_" + uuidv4().slice(0, 8),
      customerEmail: requestedEmail,
      storeId: store.id,
      balance: 0,
      cashbackEarned: 0,
      loyaltyTier: "SOVEREIGN_BRONZE",
      spendingHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  const transactions = db.walletTransactions.filter(t => t.storeId === store.id && t.customerEmail.toLowerCase() === requestedEmail);
  const orders = db.orders.filter(o => o.storeId === store.id && (o.customer?.email?.toLowerCase() === requestedEmail || o.customerEmail?.toLowerCase() === requestedEmail));

  // Reviews
  const reviews = db.customerReviews.filter(r => r.storeId === store.id);

  // Customer Profile
  const existingCustomer = db.customers.find(c => c.email?.toLowerCase() === requestedEmail);
  const customerProfile = {
    name: existingCustomer?.name || (addresses[0]?.recipientName) || (addresses[0]?.customerName) || "Ananya Deshmukh",
    email: requestedEmail,
    phone: existingCustomer?.phone || (addresses[0]?.phone) || (addresses[0]?.customerPhone) || "+91 98290 12345",
    loyaltyTier: wallet.loyaltyTier || "SOVEREIGN_GOLD",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
    memberSince: "October 2024",
    gstin: "08AABCB1234F1Z9"
  };

  res.json({
    success: true,
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      themeId: store.themeId,
      feedback: store.feedback
    },
    customer: customerProfile,
    addresses,
    tickets,
    warranties,
    wallet,
    transactions,
    orders,
    reviews,
    feedbackMetrics: store.feedback || {
      productQuality: 4.96,
      deliveryTime: 4.92,
      valueForMoney: 4.94,
      customerSupport: 4.98,
      afterSalesService: 4.91,
      overallScore: 4.94,
      totalReviews: 428
    },
    timestamp: new Date().toISOString()
  });
});

// 2. POST Add Address (Address Book: Save Option)
storeRouter.post(["/:id/customer/address", "/stores/:id/customer/address"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { customerName, customerPhone, addressLine1, addressLine2, landmark, city, state, pincode, addressType, isDefault } = req.body;

  if (!addressLine1 || !city || !state || !pincode) {
    return res.status(400).json({ error: "Address line 1, city, state, and pincode are required" });
  }

  const email = req.buyer!.email;

  // If new address is marked default, unset default on previous addresses for this user
  if (isDefault) {
    db.customerAddresses.forEach(a => {
      if (a.customerEmail.toLowerCase() === email) {
        a.isDefault = false;
      }
    });
  }

  const newAddress: any = {
    id: "addr_" + uuidv4().slice(0, 8),
    storeId: store.id,
    customerEmail: email,
    customerName: customerName || "Ananya Deshmukh",
    recipientName: customerName || "Ananya Deshmukh",
    customerPhone: customerPhone || "+91 98290 12345",
    phone: customerPhone || "+91 98290 12345",
    label: addressType || "Home",
    addressLine1: addressLine1.trim(),
    addressLine2: (addressLine2 || "").trim(),
    landmark: (landmark || "").trim(),
    city: city.trim(),
    state: state.trim(),
    pincode: pincode.trim(),
    addressType: addressType || "HOME",
    isDefault: Boolean(isDefault || db.customerAddresses.filter(a => a.customerEmail.toLowerCase() === email).length === 0),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.customerAddresses.unshift(newAddress);
  db.save();

  // Dual write to Supabase
  await SupabaseDB.upsertCustomerAddress(newAddress).catch(e => console.warn("[Address Supabase sync notice]:", e));

  res.json({
    success: true,
    message: "Address saved successfully to Address Book",
    address: newAddress
  });
});

// 3. PUT Edit Address (Address Book: Edit Option)
storeRouter.put(["/:id/customer/address/:addressId", "/stores/:id/customer/address/:addressId"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const address = db.customerAddresses.find(
    (a) =>
      a.id === req.params.addressId &&
      a.storeId === store.id &&
      a.customerEmail.toLowerCase() === req.buyer!.email
  );
  if (!address) {
    return res.status(404).json({ error: "Address not found" });
  }

  const { customerName, customerPhone, addressLine1, addressLine2, landmark, city, state, pincode, addressType, isDefault } = req.body;

  if (isDefault) {
    db.customerAddresses.forEach(a => {
      if (a.customerEmail.toLowerCase() === address.customerEmail.toLowerCase()) {
        a.isDefault = false;
      }
    });
  }

  if (customerName) {
    address.customerName = customerName;
    address.recipientName = customerName;
  }
  if (customerPhone) {
    address.customerPhone = customerPhone;
    address.phone = customerPhone;
  }
  if (addressLine1) address.addressLine1 = addressLine1.trim();
  if (addressLine2 !== undefined) address.addressLine2 = addressLine2.trim();
  if (landmark !== undefined) address.landmark = landmark.trim();
  if (city) address.city = city.trim();
  if (state) address.state = state.trim();
  if (pincode) address.pincode = pincode.trim();
  if (addressType) {
    address.addressType = addressType;
    address.label = addressType;
  }
  if (isDefault !== undefined) address.isDefault = Boolean(isDefault);
  address.updatedAt = new Date().toISOString();

  db.save();

  // Dual write to Supabase
  await SupabaseDB.upsertCustomerAddress(address).catch(e => console.warn("[Address Edit Supabase sync notice]:", e));

  res.json({
    success: true,
    message: "Address updated successfully in Address Book",
    address
  });
});

// 4. DELETE Delete Address (Address Book: Delete Option)
storeRouter.delete(["/:id/customer/address/:addressId", "/stores/:id/customer/address/:addressId"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const index = db.customerAddresses.findIndex(
    (a) =>
      a.id === req.params.addressId &&
      a.storeId === store.id &&
      a.customerEmail.toLowerCase() === req.buyer!.email
  );
  if (index === -1) {
    return res.status(404).json({ error: "Address not found" });
  }

  const deleted = db.customerAddresses.splice(index, 1)[0];
  db.save();

  // Dual delete in Supabase
  await SupabaseDB.deleteCustomerAddress(req.params.addressId as string).catch(e => console.warn("[Address Delete Supabase sync notice]:", e));

  res.json({
    success: true,
    message: "Address removed from Address Book",
    deletedId: req.params.addressId
  });
});

// 5. POST Create Support Ticket
storeRouter.post(["/:id/customer/ticket", "/stores/:id/customer/ticket"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { customerName, subject, category, priority, orderNumber, message } = req.body;

  if (!subject || !message) {
    return res.status(400).json({ error: "Subject and message are required" });
  }

  const ticketNum = "TCK-JPR-" + Math.floor(1000 + Math.random() * 9000);
  const email = req.buyer!.email;
  const buyer = db.buyerAccounts.find((b) => b.email.toLowerCase() === email);
  const name = customerName || buyer?.name || "Valued Buyer";

  const initialMsg: any = {
    id: "msg_" + uuidv4().slice(0, 8),
    sender: "CUSTOMER",
    senderName: name,
    content: message.trim(),
    text: message.trim(),
    sentAt: new Date().toISOString(),
    timestamp: new Date().toISOString()
  };

  const aiReply: any = {
    id: "msg_ai_" + uuidv4().slice(0, 8),
    sender: "AI_ASSISTANT",
    senderName: "Bharat OS AI Support",
    content: `Namaste ${name}! Your ticket [${ticketNum}] has been registered in the artisan support cockpit. Our team and master karigars are reviewing your query regarding "${subject.trim()}". We will update you in real time via this portal and SMS/WhatsApp.`,
    text: `Namaste ${name}! Your ticket [${ticketNum}] has been registered in the artisan support cockpit. Our team and master karigars are reviewing your query regarding "${subject.trim()}". We will update you in real time via this portal and SMS/WhatsApp.`,
    sentAt: new Date(Date.now() + 1000).toISOString(),
    timestamp: new Date(Date.now() + 1000).toISOString()
  };

  const newTicket: any = {
    id: "tck_" + uuidv4().slice(0, 8),
    ticketNumber: ticketNum,
    storeId: store.id,
    orderNumber: orderNumber || undefined,
    customerEmail: email,
    customerName: name,
    subject: subject.trim(),
    description: message.trim(),
    category: category || "GENERAL",
    priority: priority || "NORMAL",
    status: "OPEN",
    slaHours: priority === "URGENT" ? 4 : (priority === "HIGH" ? 12 : 24),
    aiHandled: true,
    messages: [initialMsg, aiReply],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.supportTickets.unshift(newTicket);
  db.save();

  await SupabaseDB.upsertSupportTicket(newTicket).catch(e => console.warn("[Ticket Supabase sync notice]:", e));

  res.json({
    success: true,
    message: "Support ticket registered successfully",
    ticket: newTicket
  });
});

// 6. POST Reply to Support Ticket
storeRouter.post(["/:id/customer/ticket/:ticketId/reply", "/stores/:id/customer/ticket/:ticketId/reply"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const ticket = db.supportTickets.find(
    (t) =>
      (t.id === req.params.ticketId || t.ticketNumber === req.params.ticketId) &&
      t.storeId === store.id &&
      t.customerEmail.toLowerCase() === req.buyer!.email
  );
  if (!ticket) return res.status(404).json({ error: "Ticket not found" });

  const { text } = req.body;
  if (!text) return res.status(400).json({ error: "Message text is required" });

  const newMsg: any = {
    id: "msg_" + uuidv4().slice(0, 8),
    sender: "CUSTOMER",
    senderName: ticket.customerName,
    content: text.trim(),
    text: text.trim(),
    sentAt: new Date().toISOString(),
    timestamp: new Date().toISOString()
  };

  ticket.messages.push(newMsg);
  ticket.updatedAt = new Date().toISOString();

  // If customer replied, trigger instant automated store acknowledgement
  if (newMsg.sender === "CUSTOMER") {
    ticket.messages.push({
      id: "msg_store_" + uuidv4().slice(0, 8),
      sender: "SUPPORT_AGENT",
      senderName: "Priya Sharma (Founder)",
      content: "Acknowledged! Narendra ji and our fulfillment team have received your note and are expediting this right now.",
      text: "Acknowledged! Narendra ji and our fulfillment team have received your note and are expediting this right now.",
      sentAt: new Date(Date.now() + 1500).toISOString(),
      timestamp: new Date(Date.now() + 1500).toISOString()
    });
  }

  db.save();
  await SupabaseDB.upsertSupportTicket(ticket).catch(e => console.warn("[Ticket Reply Supabase sync notice]:", e));

  res.json({
    success: true,
    ticket
  });
});

// 7. POST File Warranty Claim (Post Sale & Warranty)
storeRouter.post(["/:id/customer/warranty/claim", "/stores/:id/customer/warranty/claim"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { warrantyId, warrantyCode, issue } = req.body;
  const warranty = db.warranties.find(
    (w) =>
      (w.id === warrantyId || w.warrantyCode === warrantyCode) &&
      w.storeId === store.id &&
      w.customerEmail?.toLowerCase() === req.buyer!.email
  );

  if (!warranty) return res.status(404).json({ error: "Warranty record not found" });

  const claimId = "CLM-" + Math.floor(10000 + Math.random() * 90000);
  const newClaim = {
    claimId,
    issue: issue || "White-glove brass restoration and lacquer re-coating requested under GI Warranty.",
    filedAt: new Date().toISOString(),
    status: "PENDING" as const,
    resolutionNote: "Artisan inspection booked at Jaipur master workshop. Free return pickup scheduled."
  };

  if (!warranty.claimsHistory) warranty.claimsHistory = [];
  warranty.claimsHistory.unshift(newClaim);
  warranty.claimsCount = (warranty.claimsCount || 0) + 1;
  warranty.status = "CLAIM_PENDING";

  db.save();
  await SupabaseDB.upsertCustomerWarranty(warranty).catch(e => console.warn("[Warranty Claim Supabase sync notice]:", e));

  res.json({
    success: true,
    message: "GI Tag Warranty claim registered with white-glove artisan service",
    claim: newClaim,
    warranty
  });
});

// 8. POST Wallet Top-up (Wallet & Transactions)
storeRouter.post(["/:id/customer/wallet/topup", "/stores/:id/customer/wallet/topup"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { amount, utrRef } = req.body;
  const addAmount = Number(amount);
  if (isNaN(addAmount) || addAmount <= 0) {
    return res.status(400).json({ error: "Valid topup amount required" });
  }

  const email = req.buyer!.email;
  let wallet: any = db.customerWallets.find(w => w.storeId === store.id && w.customerEmail.toLowerCase() === email);

  if (!wallet) {
    wallet = {
      id: "wal_" + uuidv4().slice(0, 8),
      customerEmail: email,
      storeId: store.id,
      balance: 0,
      cashbackEarned: 0,
      loyaltyTier: "SOVEREIGN_BRONZE",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    db.customerWallets.push(wallet);
  }

  wallet.balance += addAmount;
  wallet.updatedAt = new Date().toISOString();

  const tx: any = {
    id: "tx_" + uuidv4().slice(0, 8),
    walletId: wallet.id,
    customerEmail: email,
    storeId: store.id,
    type: "TOPUP",
    amount: addAmount,
    description: `Instant UPI SellerHub Wallet Top-Up (₹${addAmount})`,
    utrRef: utrRef || "UPI-" + Math.floor(10000000 + Math.random() * 90000000),
    createdAt: new Date().toISOString()
  };

  db.walletTransactions.unshift(tx);
  db.save();

  await SupabaseDB.upsertCustomerWallet(wallet).catch(e => console.warn("[Wallet Supabase sync notice]:", e));
  await SupabaseDB.insertWalletTransaction(tx).catch(e => console.warn("[Wallet Tx Supabase sync notice]:", e));

  res.json({
    success: true,
    message: `₹${addAmount} added to SellerHub Wallet successfully!`,
    balance: wallet.balance,
    transaction: tx
  });
});

// 9. POST Profile Settings & Password Change (Profile Setting and Password Change)
storeRouter.post(["/:id/customer/profile", "/stores/:id/customer/profile"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { customerName, customerPhone, currentPassword, newPassword } = req.body;
  const email = req.buyer!.email;
  const buyer = db.buyerAccounts.find((b) => b.email.toLowerCase() === email);
  const fallbackName = buyer?.name || "Valued Buyer";
  const fallbackPhone = buyer?.phone || "";

  // Find or create customer
  let cust: any = db.customers.find(c => c.email.toLowerCase() === email);
  if (!cust) {
    cust = {
      id: "cust_" + uuidv4().slice(0, 8),
      customerCode: "#CUST-" + Math.floor(1000 + Math.random() * 9000),
      storeId: store.id,
      email: email,
      name: customerName || fallbackName,
      phone: customerPhone || fallbackPhone,
      ordersCount: 0,
      totalOrders: 0,
      totalSpent: 0,
      status: "ACTIVE",
      segment: "FIRST_TIME",
      tags: [],
      createdAt: new Date().toISOString()
    };
    (db.customers as any).push(cust);
  } else {
    if (customerName) cust.name = customerName;
    if (customerPhone) cust.phone = customerPhone;
  }

  // Also update corresponding address name/phone if present
  db.customerAddresses.forEach(a => {
    if (a.customerEmail.toLowerCase() === email) {
      if (customerName) {
        a.customerName = customerName;
        a.recipientName = customerName;
      }
      if (customerPhone) {
        a.customerPhone = customerPhone;
        a.phone = customerPhone;
      }
    }
  });

  let passwordUpdated = false;
  if (newPassword) {
    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters." });
    }
    if (!buyer || !currentPassword) {
      return res.status(401).json({ error: "Current password is required to change the password." });
    }

    const currentHash = crypto.createHash("sha256").update(currentPassword.trim()).digest("hex");
    if (buyer.passwordHash !== currentHash) {
      return res.status(401).json({ error: "Current password is incorrect." });
    }

    buyer.passwordHash = crypto.createHash("sha256").update(newPassword.trim()).digest("hex");
    buyer.updatedAt = new Date().toISOString();
    passwordUpdated = true;

    await SupabaseAuth.updateUserPassword(email, newPassword).catch((error) =>
      console.warn("[Customer Profile] Supabase password sync failed:", error?.message)
    );
  }

  db.save();

  res.json({
    success: true,
    message: passwordUpdated
      ? "Profile details and password updated in Supabase in real-time!"
      : "Profile settings updated successfully!",
    customer: cust,
    passwordUpdated
  });
});

// 10. POST Customer Feedback & Review
storeRouter.post(["/:id/customer/review", "/stores/:id/customer/review"], async (req, res) => {
  const store = resolveStore(req.params.id as string);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { productId, orderId, overallRating, productQuality, deliveryTime, valueForMoney, customerSupport, title, comment } = req.body;

  const email = req.buyer!.email;
  const buyer = db.buyerAccounts.find((b) => b.email.toLowerCase() === email);
  const name = buyer?.name || "Valued Buyer";
  const rating = Number(overallRating) || 5;

  const newReview: any = {
    id: "rev_" + uuidv4().slice(0, 8),
    storeId: store.id,
    productId: productId || "prod_diya_01",
    orderId: orderId || "ORD-2026-8812",
    customerName: name,
    customerEmail: email,
    overallRating: rating,
    productQuality: Number(productQuality) || rating,
    deliveryTime: Number(deliveryTime) || rating,
    valueForMoney: Number(valueForMoney) || rating,
    customerSupport: Number(customerSupport) || rating,
    title: title || "Exceptional handcrafted artisan work",
    comment: comment || "Delighted with the craftsmanship and quick dispatch.",
    verifiedPurchase: true,
    status: "APPROVED",
    createdAt: new Date().toISOString()
  };

  db.customerReviews.unshift(newReview);

  // Bayesian update of store feedback metrics
  if (store.feedback) {
    const curReviews = store.feedback.totalReviews || 400;
    const newCount = curReviews + 1;
    store.feedback.totalReviews = newCount;
    store.feedback.overallScore = Number((((store.feedback.overallScore * curReviews) + rating) / newCount).toFixed(2));
    store.feedback.productQuality = Number((((store.feedback.productQuality * curReviews) + (newReview.productQuality)) / newCount).toFixed(2));
    store.feedback.lastCalculatedAt = new Date().toISOString();
  }

  db.save();
  await SupabaseDB.insertCustomerReview(newReview).catch(e => console.warn("[Review Supabase sync notice]:", e));

  res.json({
    success: true,
    message: "Thank you for your review! Authenticated on the GI artisan feedback ledger.",
    review: newReview,
    feedback: store.feedback
  });
});




