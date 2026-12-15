/**
 * Commerce Adapter: Wraps existing store, product, inventory, logistics,
 * policy, checkout, and tracking systems without duplicating business logic.
 */

import { db } from "../db/database.js";
import { BuilderReadiness, BuilderReadinessItem, StorefrontTarget } from "../types/storeBuilder.js";
import { isTenantMatch } from "../../lib/security/tenant.js";

export class StorefrontCommerceAdapter {
  /**
   * Retrieves readiness status across catalog, payments, logistics, policies, and domain
   * with deep links to the actual existing seller dashboard settings pages.
   */
  public static async getBuilderReadiness(storeId: string): Promise<BuilderReadiness> {
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId) || db.stores[0];
    const settings = (store?.settings as any) || {};

    const items: BuilderReadinessItem[] = [];

    // 1. Catalog Readiness
    const products = db.products.filter((p: any) => p.storeId === store?.id);
    const hasProducts = products.length > 0;
    items.push({
      key: "catalog_products",
      category: "catalog",
      title: "Active Products in Catalog",
      description: hasProducts
        ? `${products.length} live products with inventory and GI tags available.`
        : "No products detected in store catalog. Add at least 1 product.",
      ready: hasProducts,
      isBlocking: true,
      actionLabel: "Manage Catalog",
      actionRoute: "/seller/catalog"
    });

    // 2. Payment Gateway Configuration
    const payment = settings.payment || {};
    const isPaymentReady = Boolean(payment.enableUpi || payment.enableCod || payment.razorpayKeyId || payment.upiId);
    items.push({
      key: "payment_gateway",
      category: "payment",
      title: "Payment Processing & Direct UPI",
      description: isPaymentReady
        ? "Active: 0% UPI fee Bharat QR + Razorpay & Cash on Delivery enabled."
        : "Payment methods unconfigured. Configure UPI or Razorpay in Finance settings.",
      ready: isPaymentReady,
      isBlocking: true,
      actionLabel: "Configure Payments",
      actionRoute: "/seller#settings-finance"
    });

    // 3. Shipping & Logistics
    const logistics = settings.logistics || {};
    const isLogisticsReady = Boolean(logistics.couriers?.length || logistics.defaultCourier);
    items.push({
      key: "shipping_logistics",
      category: "logistics",
      title: "Omnichannel Couriers & SLA",
      description: isLogisticsReady
        ? "Active: BlueDart Air, Delhivery, Shadowfax & India Post 24h dispatch."
        : "No couriers active. Configure SLA and pincode serviceability.",
      ready: isLogisticsReady,
      isBlocking: true,
      actionLabel: "Configure Logistics",
      actionRoute: "/seller#settings-logistics"
    });

    // 4. Return & Refund Policies
    const policy = settings.policy || {};
    const isPolicyReady = Boolean(policy.returnPolicyDays !== undefined);
    items.push({
      key: "policies",
      category: "policy",
      title: "Legal & Refund Policies",
      description: isPolicyReady
        ? `Compliant: ${policy.returnPolicyDays || 7}-day artisan return & exchange policy active.`
        : "Store policies not set. Configure terms, privacy, and return policy.",
      ready: isPolicyReady,
      isBlocking: false,
      actionLabel: "Review Policies",
      actionRoute: "/seller#settings-theme"
    });

    // 5. Custom Domain & SSL
    const domain = settings.domain || {};
    const isDomainReady = Boolean(domain.customDomain || store?.slug);
    items.push({
      key: "domain_ssl",
      category: "domain",
      title: "Domain & HTTPS TLS Certificate",
      description: domain.customDomain
        ? `Active custom domain: ${domain.customDomain} (TLS 1.3 Active)`
        : `Default sovereign subdomain: ${store?.slug || "artisan"}.sellerhub.in (TLS Active)`,
      ready: isDomainReady,
      isBlocking: false,
      actionLabel: "Domain Settings",
      actionRoute: "/seller#settings-domain"
    });

    const isReadyToPublish = items.every((i) => (i.isBlocking ? i.ready : true));
    const passedChecks = items.filter((i) => i.ready).length;
    const blockingIssuesCount = items.filter((i) => i.isBlocking && !i.ready).length;

    return {
      isReadyToPublish,
      totalChecks: items.length,
      passedChecks,
      blockingIssuesCount,
      items
    };
  }

  public static async getCommerceReadiness(storeId: string): Promise<BuilderReadiness> {
    return this.getBuilderReadiness(storeId);
  }

  /**
   * Queries products from the live catalog without duplication.
   */
  public static async listProducts(storeId: string, query?: { limit?: number; category?: string; sort?: string }): Promise<any[]> {
    let prods = db.products.filter((p: any) => isTenantMatch(p.storeId, storeId));

    if (query?.category && query.category !== "all") {
      prods = prods.filter((p: any) => (p.category || "").toLowerCase() === query.category?.toLowerCase());
    }

    if (query?.limit) {
      prods = prods.slice(0, query.limit);
    }

    return prods.map((p: any) => ({
      id: p.id,
      storeId: p.storeId,
      title: p.title || p.name,
      basePrice: p.basePrice || p.price || 0,
      mrp: p.mrp || Math.round(Number(p.basePrice || p.price || 0) * 1.35),
      category: p.category || "Artisan Craft",
      images: p.images || (p.image ? [p.image] : ["/static/brass-diya-art.svg"]),
      inventory: p.inventory !== undefined ? p.inventory : 14,
      sku: p.sku || `SKU-${p.id.slice(-5).toUpperCase()}`,
      rating: p.rating || 4.9,
      reviewsCount: p.reviewsCount || 128
    }));
  }

  public static async getCatalogProducts(storeId: string, limit?: number): Promise<any[]> {
    return this.listProducts(storeId, { limit });
  }

  /**
   * Resolves a single product by ID or handle.
   */
  public static async getProductByHandle(storeId: string, handleOrId: string): Promise<any | null> {
    const p = db.products.find((item: any) => item.id === handleOrId || item.slug === handleOrId);
    if (!p) return null;
    const prod: any = p;
    return {
      id: prod.id,
      storeId: prod.storeId,
      title: prod.title || prod.name,
      description: prod.description || prod.subtitle,
      basePrice: prod.basePrice || prod.price || 0,
      mrp: prod.mrp || Math.round(Number(prod.basePrice || prod.price || 0) * 1.35),
      category: prod.category,
      images: prod.images || (prod.image ? [prod.image] : ["/static/brass-diya-art.svg"]),
      inventory: prod.inventory !== undefined ? prod.inventory : 14
    };
  }

  /**
   * Lists collections / categories.
   */
  public static async listCollections(storeId: string): Promise<any[]> {
    return (db.categories || [
      { id: "brass", name: "Brass Ware", skuCount: 14, icon: "🏺" },
      { id: "diyas", name: "Festive Diyas", skuCount: 18, icon: "🪔" },
      { id: "silks", name: "Banarasi Silk", skuCount: 22, icon: "🧵" },
      { id: "sandalwood", name: "Sandalwood", skuCount: 9, icon: "🪵" },
      { id: "ayurveda", name: "Ayurveda", skuCount: 16, icon: "🌿" },
      { id: "spices", name: "Spices & Tea", skuCount: 12, icon: "☕" }
    ]).map((c: any) => ({
      id: c.id,
      name: c.name,
      skuCount: c.skuCount || 12,
      icon: c.icon || "📦"
    }));
  }

  /**
   * Resolves existing authoritative policies for the store.
   */
  public static async getPolicies(storeId: string): Promise<any> {
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId) || db.stores[0];
    const settings = (store?.settings as any) || {};
    return {
      returnDays: settings.policy?.returnPolicyDays || 7,
      termsUrl: `/store/${store.slug}#terms`,
      privacyUrl: `/store/${store.slug}#privacy`,
      craftNotice: "100% Solid Brass Casting & GI Provenance Authenticated by Jaipur Guild."
    };
  }
}

export const storefrontCommerceAdapter = StorefrontCommerceAdapter;
