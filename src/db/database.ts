import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { Store, StoreSettings, Product, Order, SocialLead, AgentConfig, Review, Coupon, StoreCategory, Customer, CancelOrderPayload, RestockProductPayload, AuthRecoveryToken, BuyerAccount, CustomerAddressRecord, CustomerSupportTicket, CustomerWarrantyRecord, CustomerWalletRecord, CustomerWalletTransaction, CustomerReviewRecord, ConsentRecord, PrivacyRequest, FlowRunLog, FlowRun, FlowRunStep, StoreFlow, AILog, AIProposal, SyncQueueMutation, EditorSyncConflict, EditorAsset, StoreDeployment, StoreDeploymentSnapshot, AnalyticsEventRecord, AiInsightRecord } from "./schema.js";
import { getInitialCustomers } from "./customerSeedData.js";
import { artisanStoreProductsSeed } from "./productSeedData.js";
import { isSupabaseConfigured, supabaseAdmin } from "../services/supabaseService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = process.env.SELLERHUB_DATA_DIR
  ? path.resolve(process.env.SELLERHUB_DATA_DIR)
  : (fs.existsSync(path.join(process.cwd(), "data"))
    ? path.join(process.cwd(), "data")
    : path.join(__dirname, "../../data"));

export class Database {
  public stores: Store[] = [];
  public products: Product[] = [];
  public orders: Order[] = [];
  public leads: SocialLead[] = [];
  public agentConfigs: AgentConfig[] = [];
  public reviews: Review[] = [];
  public coupons: Coupon[] = [];
  public categories: StoreCategory[] = [];
  public customers: Customer[] = [];
  public recoveryTokens: AuthRecoveryToken[] = [];
  public buyerAccounts: BuyerAccount[] = [];
  public customerAddresses: CustomerAddressRecord[] = [];
  public supportTickets: CustomerSupportTicket[] = [];
  public warranties: CustomerWarrantyRecord[] = [];
  public customerWallets: CustomerWalletRecord[] = [];
  public walletTransactions: CustomerWalletTransaction[] = [];
  public customerReviews: CustomerReviewRecord[] = [];
  public consentRecords: ConsentRecord[] = [];
  public privacyRequests: PrivacyRequest[] = [];
  public flowRunLogs: FlowRunLog[] = [];
  public collections: any[] = [];
  public shipments: any[] = [];
  public transactions: any[] = [];
  public payments: any[] = [];
  public payouts: any[] = [];
  public syncLogs: any[] = [];
  public themes: any[] = [];
  public themeVersions: any[] = [];
  public navigations: any[] = [];
  public pages: any[] = [];
  public analyticsEvents: AnalyticsEventRecord[] = [];
  public externalSources: any[] = [];
  public externalRecords: any[] = [];
  public externalSyncRuns: any[] = [];
  public syncConflicts: any[] = [];
  public orderItems: any[] = [];
  public refunds: any[] = [];
  public notifications: any[] = [];
  public orderNotes: any[] = [];
  public orderTimelineEvents: any[] = [];
  public carriers: any[] = [];
  public shipmentItems: any[] = [];
  public shipmentTrackingEvents: any[] = [];
  public shippingZones: any[] = [];
  public fulfillmentExceptions: any[] = [];
  public customRoutes: any[] = [];
  public customSchemas: any[] = [];
  public contentEntries: any[] = [];
  public storeFunctions: any[] = [];
  public functionVersions: any[] = [];
  public storeHooks: any[] = [];
  public hookRunLogs: any[] = [];
  public flowRuns: FlowRun[] = [];
  public flowRunSteps: FlowRunStep[] = [];
  public flows: StoreFlow[] = [];
  public aiLogs: AILog[] = [];
  public aiProposals: AIProposal[] = [];
  public syncQueue: SyncQueueMutation[] = [];
  public editorSyncConflicts: EditorSyncConflict[] = [];
  public assets: EditorAsset[] = [];
  public deployments: StoreDeployment[] = [];
  public deploymentSnapshots: StoreDeploymentSnapshot[] = [];
  public analyticsInsights: AiInsightRecord[] = [];

  constructor() {
    this.ensureDataDir();
    this.loadOrSeed();
  }

  private ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  public reloadProductsFromDisk(): Product[] {
    try {
      const dbPath = path.join(DATA_DIR, "db.json");
      if (fs.existsSync(dbPath)) {
        const raw = fs.readFileSync(dbPath, "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.products)) {
          this.products = parsed.products;
        }
        if (Array.isArray(parsed.collections) && this.collections.length === 0) {
          this.collections = parsed.collections;
        }
      }
    } catch {}
    return this.products;
  }

  public save() {
    try {
      const data = {
        stores: this.stores,
        products: this.products,
        orders: this.orders,
        leads: this.leads,
        agentConfigs: this.agentConfigs,
        reviews: this.reviews,
        coupons: this.coupons,
        categories: this.categories,
        customers: this.customers,
        recoveryTokens: this.recoveryTokens,
        buyerAccounts: this.buyerAccounts,
        customerAddresses: this.customerAddresses,
        supportTickets: this.supportTickets,
        warranties: this.warranties,
        customerWallets: this.customerWallets,
        walletTransactions: this.walletTransactions,
        customerReviews: this.customerReviews,
        consentRecords: this.consentRecords,
        privacyRequests: this.privacyRequests,
        flowRunLogs: this.flowRunLogs,
        collections: this.collections,
        shipments: this.shipments,
        transactions: this.transactions,
        payments: this.payments,
        payouts: this.payouts,
        syncLogs: this.syncLogs,
        themes: this.themes,
        themeVersions: this.themeVersions,
        navigations: this.navigations,
        pages: this.pages,
        analyticsEvents: this.analyticsEvents,
        externalSources: this.externalSources,
        externalRecords: this.externalRecords,
        externalSyncRuns: this.externalSyncRuns,
        syncConflicts: this.syncConflicts,
        orderItems: this.orderItems,
        refunds: this.refunds,
        notifications: this.notifications,
        orderNotes: this.orderNotes,
        orderTimelineEvents: this.orderTimelineEvents,
        carriers: this.carriers,
        shipmentItems: this.shipmentItems,
        shipmentTrackingEvents: this.shipmentTrackingEvents,
        shippingZones: this.shippingZones,
        fulfillmentExceptions: this.fulfillmentExceptions,
        customRoutes: this.customRoutes,
        customSchemas: this.customSchemas,
        contentEntries: this.contentEntries,
        storeFunctions: this.storeFunctions,
        functionVersions: this.functionVersions,
        storeHooks: this.storeHooks,
        hookRunLogs: this.hookRunLogs,
        flowRuns: this.flowRuns,
        flowRunSteps: this.flowRunSteps,
        flows: this.flows,
        aiLogs: this.aiLogs,
        aiProposals: this.aiProposals,
        syncQueue: this.syncQueue,
        editorSyncConflicts: this.editorSyncConflicts,
        assets: this.assets,
        deployments: this.deployments,
        deploymentSnapshots: this.deploymentSnapshots,
        analyticsInsights: this.analyticsInsights,
      };
      fs.writeFileSync(path.join(DATA_DIR, "db.json"), JSON.stringify(data, null, 2), "utf8");
    } catch (e) {
      console.error("[Database] Error saving state to disk:", e);
    }
    // Never push local state to Supabase before cold-start hydration finishes:
    // a stale/empty snapshot would overwrite newer cloud rows.
    if ((this as any)._hydrationComplete !== true && isSupabaseConfigured() && !process.env.VITEST) {
      console.warn('[Database] Hydration pending; skipping Supabase sync to avoid stale overwrite.');
      return;
    }
    this.syncToSupabase();
  }

  public async syncToSupabase() {
    if (!isSupabaseConfigured() || process.env.VITEST) return;
    try {
      // Upsert stores (exact live columns only)
      for (const s of this.stores as any[]) {
        try {
          const { error } = await supabaseAdmin.from('stores').upsert({
            id: s.id,
            name: s.name,
            slug: s.slug,
            owner_email: s.owner_email || s.ownerId || null,
            phone: s.phone || null,
            gst_number: s.gstin || s.gst_number || null,
            category: s.category || null,
            theme_config: s.themeConfig || s.theme_config || {},
            preferences: {
              ...(s.preferences || {}),
              ...(s.status ? { status: s.status } : {}),
              ...(s.customDomain ? { customDomain: s.customDomain } : {}),
              ...(s.themeId ? { themeId: s.themeId } : {}),
              ...(s.metrics ? { metrics: s.metrics } : {}),
            },
          }, { onConflict: 'id' });
          if (error) console.warn('[Database.syncToSupabase] stores warning:', error.message);
        } catch {}
      }
      // Upsert buyer accounts (exact live columns: full_name, password_hash, is_verified)
      for (const b of this.buyerAccounts as any[]) {
        if (!b?.email) continue;
        try {
          const { error } = await supabaseAdmin.from('buyer_accounts').upsert({
            id: b.id,
            email: String(b.email).toLowerCase(),
            full_name: b.full_name || b.name || 'Buyer',
            phone: b.phone || '',
            avatar_url: b.avatar || b.avatar_url || null,
            password_hash: b.passwordHash || b.password_hash || 'external_auth',
            is_verified: b.isActive !== false,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'email' });
          if (error) console.warn('[Database.syncToSupabase] buyer_accounts warning:', error.message);
        } catch {}
      }
      // Upsert products (exact live columns only)
      for (const p of this.products as any[]) {
        try {
          const { error } = await supabaseAdmin.from('products').upsert({
            id: p.id,
            store_id: p.storeId || 'store_artisan_01',
            title: p.title || p.name || 'Untitled Product',
            sku: p.sku || `SKU-${p.id}`,
            base_price: p.basePrice || p.price || 0,
            base_mrp: p.baseMrp || p.comparePrice || null,
            stock_quantity: p.stockQuantity !== undefined ? p.stockQuantity : (p.inventory || 0),
            low_stock_threshold: p.lowStockThreshold || 5,
            category: p.category || 'General',
            tags: Array.isArray(p.tags) ? p.tags : [],
            images: Array.isArray(p.images) ? p.images : (p.media ? [p.media] : []),
            video_url: p.videoUrl || null,
            status: p.status || 'ACTIVE',
            rto_count: p.rtoCount || 0,
            units_sold: p.orderCount || 0,
          }, { onConflict: 'id' });
          if (error) console.warn('[Database.syncToSupabase] products warning:', error.message);
        } catch {}
      }
      // Upsert orders (exact live columns only)
      for (const o of this.orders as any[]) {
        try {
          const { error } = await supabaseAdmin.from('orders').upsert({
            id: o.id,
            order_number: o.orderNumber || o.id,
            store_id: o.storeId || 'store_artisan_01',
            total_amount: o.total ?? o.totalAmount ?? 0,
            status: o.orderStatus || o.status || 'PENDING',
            currency: o.currency || 'INR',
            payment_status: o.paymentStatus || 'PAID',
            customer_name: o.customerName || o.customer?.name || null,
            customer_email: o.email || o.customer?.email || null,
            customer_phone: o.phone || o.customer?.phone || null,
            awb_number: o.awb || o.logistics?.awbNumber || null,
          }, { onConflict: 'id' });
          if (error) console.warn('[Database.syncToSupabase] orders warning:', error.message);
        } catch {}
      }
      // Upsert collections matching Supabase public.collections schema
      for (const c of this.collections || []) {
        try {
          const isSmart = Boolean(c.ruleSet?.rules && c.ruleSet.rules.length > 0);
          await supabaseAdmin.from('collections').upsert({
            id: String(c.id),
            store_id: c.storeId || 'store_artisan_01',
            title: c.title || c.name || 'Untitled collection',
            handle: c.handle || c.slug || String(c.id),
            description_html: c.descriptionHtml || '',
            image_url: c.image?.url || null,
            image_alt: c.image?.altText || null,
            sort_order: c.sortOrder || 'BEST_SELLING',
            template_suffix: c.templateSuffix || '',
            seo_title: c.seo?.title || c.title || '',
            seo_description: c.seo?.description || '',
            collection_type: isSmart ? 'SMART' : 'MANUAL',
            applied_disjunctively: Boolean(c.ruleSet?.appliedDisjunctively),
            rules: c.ruleSet?.rules || [],
            exclude_rules: c.ruleSet?.excludeRules || [],
            metafields: c.metafields || [],
            publications_count: c.publicationsCount ?? 1,
            featured: Boolean(c.featured),
            is_published: c.isPublished !== false,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {}
      }
      // Upsert external sources
      for (const s of this.externalSources || []) {
        try {
          await supabaseAdmin.from('external_sources').upsert({
            id: s.id, store_id: s.storeId, name: s.name, type: s.type,
            hmac_secret: s.hmacSecret, api_key: s.apiKey, base_url: s.baseUrl,
            config: s.config, is_active: s.isActive,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {}
      }
      // Upsert external records
      for (const r of this.externalRecords || []) {
        try {
          await supabaseAdmin.from('external_records').upsert({
            id: r.id, store_id: r.storeId, source_id: r.sourceId,
            external_source_id: r.externalSourceId, external_id: r.externalId,
            internal_product_id: r.internalProductId,
            external_checksum: r.externalChecksum,
            last_synced_at: r.lastSyncedAt,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {}
      }
      // Upsert external sync runs
      for (const r of this.externalSyncRuns || []) {
        try {
          await supabaseAdmin.from('external_sync_runs').upsert({
            id: r.id, store_id: r.storeId, source_id: r.sourceId,
            idempotency_key: r.idempotencyKey, status: r.status,
            products_imported: r.productsImported, products_updated: r.productsUpdated,
            products_skipped: r.productsSkipped, errors: r.errors,
            started_at: r.startedAt, finished_at: r.finishedAt,
          }, { onConflict: 'id' });
        } catch {}
      }
      // Upsert order items
      for (const i of this.orderItems || []) {
        try {
          await supabaseAdmin.from('order_items').upsert({
            id: i.id, order_id: i.orderId, product_id: i.productId, variant_id: i.variantId,
            title: i.title, sku: i.sku, quantity: i.quantity,
            unit_price: i.unitPrice, total_price: i.totalPrice,
            quantity_fulfilled: i.quantityFulfilled, quantity_refunded: i.quantityRefunded,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {}
      }
      // Upsert refunds
      for (const r of this.refunds || []) {
        try {
          await supabaseAdmin.from('refunds').upsert({
            id: r.id, order_id: r.orderId, transaction_id: r.transactionId,
            amount: r.amount, reason: r.reason, restock: r.restock,
            status: r.status, processed_at: r.processedAt,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {}
      }
      // Upsert notifications
      for (const n of this.notifications || []) {
        try {
          await supabaseAdmin.from('notifications').upsert({
            id: n.id, store_id: n.storeId, customer_email: n.customerEmail,
            type: n.type, subject: n.subject, message: n.message,
            status: n.status, sent_at: n.sentAt,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {}
      }
      // Upsert order notes
      for (const n of this.orderNotes || []) {
        try {
          await supabaseAdmin.from('order_notes').upsert({
            id: n.id, order_id: n.orderId, store_id: n.storeId,
            author_id: n.authorId, author_name: n.authorName,
            note: n.note, is_internal: n.isInternal,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {}
      }
      // Upsert order timeline events
      for (const e of this.orderTimelineEvents || []) {
        try {
          await supabaseAdmin.from('order_timeline_events').upsert({
            id: e.id, order_id: e.orderId, store_id: e.storeId,
            event: e.event, actor: e.actor, metadata: e.metadata,
            created_at: e.createdAt,
          }, { onConflict: 'id' });
        } catch {}
      }
    } catch (e) {
      console.warn('[Database.syncToSupabase] warning:', e);
    }
  }

  private loadOrSeed() {
    const dbFile = path.join(DATA_DIR, "db.json");
    if (fs.existsSync(dbFile)) {
      try {
        const raw = fs.readFileSync(dbFile, "utf8");
        const parsed = JSON.parse(raw);
        this.stores = parsed.stores || [];
        this.products = parsed.products || [];
        this.orders = parsed.orders || [];
        this.leads = parsed.leads || [];
        this.agentConfigs = parsed.agentConfigs || [];
        this.reviews = parsed.reviews || [];
        this.coupons = parsed.coupons || [];
        this.categories = parsed.categories || [];
        this.customers = parsed.customers || [];
        this.recoveryTokens = parsed.recoveryTokens || [];
        this.buyerAccounts = parsed.buyerAccounts || [];
        this.customerAddresses = parsed.customerAddresses || [];
        this.supportTickets = parsed.supportTickets || [];
        this.warranties = parsed.warranties || [];
        this.customerWallets = parsed.customerWallets || [];
        this.walletTransactions = parsed.walletTransactions || [];
        this.customerReviews = parsed.customerReviews || [];
        this.consentRecords = parsed.consentRecords || [];
        this.privacyRequests = parsed.privacyRequests || [];
        this.flowRunLogs = parsed.flowRunLogs || [];
        this.collections = parsed.collections || [];
        this.shipments = parsed.shipments || [];
        this.carriers = parsed.carriers || [];
        this.shipmentItems = parsed.shipmentItems || [];
        this.shipmentTrackingEvents = parsed.shipmentTrackingEvents || [];
        this.transactions = parsed.transactions || [];
        this.payments = parsed.payments || [];
        this.payouts = parsed.payouts || [];
        this.syncLogs = parsed.syncLogs || [];
        this.themes = parsed.themes || [];
        this.themeVersions = parsed.themeVersions || [];
        this.navigations = parsed.navigations || [];
        this.pages = parsed.pages || [];
        this.analyticsEvents = parsed.analyticsEvents || [];
        this.orderItems = parsed.orderItems || [];
        this.refunds = parsed.refunds || [];
        this.notifications = parsed.notifications || [];
        this.orderNotes = parsed.orderNotes || [];
        this.orderTimelineEvents = parsed.orderTimelineEvents || [];
        this.shippingZones = parsed.shippingZones || [];
        this.fulfillmentExceptions = parsed.fulfillmentExceptions || [];
        this.externalSources = parsed.externalSources || [];
        this.externalRecords = parsed.externalRecords || [];
        this.externalSyncRuns = parsed.externalSyncRuns || [];
        this.syncConflicts = parsed.syncConflicts || [];
        this.customRoutes = parsed.customRoutes || [];
        this.customSchemas = parsed.customSchemas || [];
        this.contentEntries = parsed.contentEntries || [];
        this.storeFunctions = parsed.storeFunctions || [];
        this.functionVersions = parsed.functionVersions || [];
        this.storeHooks = parsed.storeHooks || [];
        this.hookRunLogs = parsed.hookRunLogs || [];
        this.flowRuns = parsed.flowRuns || [];
        this.flowRunSteps = parsed.flowRunSteps || [];
        this.flows = parsed.flows || [];
        this.aiLogs = parsed.aiLogs || [];
        this.aiProposals = parsed.aiProposals || [];
        this.syncQueue = parsed.syncQueue || [];
        this.editorSyncConflicts = parsed.editorSyncConflicts || [];
        this.assets = parsed.assets || [];
        this.deployments = parsed.deployments || [];
        this.deploymentSnapshots = parsed.deploymentSnapshots || [];
        this.analyticsInsights = parsed.analyticsInsights || [];

        const allowDemoSeed = process.env.ALLOW_DEMO_SEED === 'true';

        if (allowDemoSeed && (!this.buyerAccounts || this.buyerAccounts.length === 0)) {
          console.log("[Database] Seeding sovereign buyer accounts...");
          this.seedBuyerAccounts();
        }

        if (allowDemoSeed && (!this.customerAddresses || this.customerAddresses.length === 0)) {
          console.log("[Database] Seeding customer portal records (addresses, tickets, warranties, wallet, reviews)...");
          this.seedCustomerPortalData();
        }

        if (allowDemoSeed && (!this.orders || this.orders.length < 18 || !this.orders.some(o => o.orderStatus === "CANCELLED"))) {
          console.log("[Database] Reseeding orders fleet to include complete telemetry and cancelled orders...");
          this.seedOrdersFleet();
        }

        if (allowDemoSeed && (!this.customers || this.customers.length === 0)) {
          console.log("[Database] Seeding 24 high-velocity customer intelligence records...");
          this.customers = getInitialCustomers();
          this.save();
        }

        if (allowDemoSeed) {
          // Ensure store_artisan_01 has full 18-product catalog fleet only in explicit demo mode
          const artisanCount = (this.products || []).filter(p => p.storeId === "store_artisan_01").length;
          if (artisanCount < 15) {
            console.log("[Database] Seeding 18 high-velocity catalog products for ArtisanCrafts...");
            this.products = (this.products || []).filter(p => p.storeId !== "store_artisan_01").concat(artisanStoreProductsSeed);
            this.save();
          }

          if (!this.products.some(p => p.id === 'khameera' || p.handle === 'khameera')) {
            this.products.unshift({
              id: 'khameera',
              storeId: 'store_artisan_01',
              title: 'khameera',
              handle: 'khameera',
              slug: 'khameera',
              subtitle: 'Authentic Traditional Herbal Ferment Craft Essence',
              description: 'Generational Ayurvedic and artisanal botanical formulation, handcrafted in small batches using traditional brass distillers and terracotta fermentation vessels.',
              category: 'Heritage & Wellness',
              tags: ['frontpage', 'khameera', 'Ayurveda', 'Handcrafted', 'Heritage'],
              hsnCode: '30049011',
              gstRate: 12,
              images: [
                '/cdn/shop/files/khameera.jpg',
                'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=800&q=80',
              ],
              basePrice: 1850,
              baseMrp: 2400,
              costPrice: 920,
              variants: [],
              sku: 'ART-KHM-01',
              stockQuantity: 45,
              inventoryCount: 45,
              status: 'ACTIVE',
              isCodAvailable: true,
              rating: 4.95,
              reviewCount: 142,
              orderCount: 410,
              viewCount: 1820,
              isHotSelling: true,
              isPopular: true,
              createdAt: new Date().toISOString(),
            });
            this.save();
          }

          if (!this.collections || !this.collections.some(c => c.id === '646427509108' || c.handle === 'frontpage')) {
            if (!this.collections) this.collections = [];
            this.collections.unshift({
              id: '646427509108',
              storeId: 'store_artisan_01',
              title: 'Home page',
              handle: 'frontpage',
              descriptionHtml: '<p>Curated generational artisanal treasures, handcrafted brassware, and signature GI-tagged masterworks featured on the store frontpage.</p>',
              image: {
                url: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?auto=format&fit=crop&w=1200&q=80',
                altText: 'Home page collection showcase banner',
              },
              sortOrder: 'BEST_SELLING',
              templateSuffix: '',
              seo: {
                title: 'Home page · Artisan Crafts',
                description: 'Explore our signature frontpage collection of authentic handcrafted Indian artifacts, brass diyas, and generational handloom heirlooms.',
              },
              ruleSet: {
                appliedDisjunctively: false,
                rules: [
                  { column: 'tag', relation: 'equals', condition: 'frontpage' },
                ],
                excludeRules: [],
              },
              publicationsCount: 1,
              productsCount: 4,
              featured: true,
              isPublished: true,
              metafields: [
                { key: 'theme.display_style', value: 'featured_editorial' },
                { key: 'banner_overlay_opacity', value: '0.4' },
              ],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });
            this.save();
          }

          // Ensure at least 12 registered stores and their products exist only in explicit demo mode
          const needsReseed = this.stores.length < 12 || !this.stores.some(s => s.categorySlug === 'footwear');
          if (needsReseed) {
            console.log("[Database] Upgrading stores and dynamic categories to complete 12-store registered fleet...");
            this.seedDefaults();
            this.seedOrdersFleet();
            this.customers = getInitialCustomers();
            this.syncCategoriesFromStores();
            this.save();
            return;
          }
        }

        this.syncCategoriesFromStores();

        // Ensure all stores have complete telemetry, feedback, stats, geolocation, and owner details
        let updated = false;
        this.stores.forEach(s => {
          if (!s.feedback) {
            s.feedback = {
              productQuality: 4.95,
              deliveryTime: 4.90,
              valueForMoney: 4.92,
              customerSupport: 4.96,
              afterSalesService: 4.91,
              overallScore: 4.93,
              totalReviews: s.metrics?.reviewCount || 400,
              positiveFeedbackPercent: 98.9,
              onTimeDeliveryRate: 99.2,
              avgDeliveryDays: "1.8 Days",
              supportResolutionSecs: "< 12s",
              rtoRate: "0.3%",
              verifiedPurchaseCount: Math.round((s.metrics?.reviewCount || 400) * 0.96),
              lastCalculatedAt: new Date().toISOString()
            };
            updated = true;
          }
          if (this.enrichStoreMetadata(s)) {
            updated = true;
          }
        });
        this.syncCategoriesFromStores();
        if (updated) this.save();
        (this as any)._hydrationComplete = true;
        return;
      } catch (e) {
        console.warn("[Database] Corrupt db.json found, reseeding defaults...");
      }
    }
    if (process.env.ALLOW_DEMO_SEED === 'true') {
      this.seedDefaults();
      this.stores.forEach(s => this.enrichStoreMetadata(s));
      this.syncCategoriesFromStores();
    }
    // Hydrate cleanly from Supabase when configured (no dummy demo fallback)
    if (isSupabaseConfigured() && !process.env.VITEST) {
      void this.hydrateFromSupabase().catch(() => undefined);
    } else if (process.env.ALLOW_DEMO_SEED === 'true') {
      this.save();
    }
  }

  public async hydrateFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured() || process.env.VITEST) { (this as any)._hydrationComplete = true; return; }
    try {
      const [storesRes, productsRes, ordersRes, buyersRes] = await Promise.all([
        supabaseAdmin.from('stores').select('*'),
        supabaseAdmin.from('products').select('*').limit(1000),
        supabaseAdmin.from('orders').select('*').order('created_at', { ascending: false }).limit(500),
        supabaseAdmin.from('buyer_accounts').select('*'),
      ]);
      const existingStoreIds = new Set(this.stores.map((s) => s.id));
      for (const s of (storesRes.data || []) as any[]) {
        if (s?.id && !existingStoreIds.has(s.id)) {
          this.stores.push({
            id: s.id,
            name: s.name || s.slug,
            slug: s.slug || s.id,
            owner_email: s.owner_email || '',
            phone: s.phone || '',
            gstin: s.gst_number || '',
            category: s.category || 'General',
            themeConfig: s.theme_config || {},
            preferences: s.preferences || {},
            createdAt: s.created_at,
          } as any);
          existingStoreIds.add(s.id);
        }
      }
      const existingProdIds = new Set(this.products.map((p) => p.id));
      for (const p of (productsRes.data || []) as any[]) {
        if (p?.id && !existingProdIds.has(p.id)) {
          this.products.push({
            id: p.id,
            storeId: p.store_id,
            title: p.title,
            sku: p.sku,
            basePrice: p.base_price,
            baseMrp: p.base_mrp,
            stockQuantity: p.stock_quantity,
            category: p.category,
            tags: p.tags || [],
            images: p.images || [],
            videoUrl: p.video_url,
            status: p.status || 'ACTIVE',
            createdAt: p.created_at,
          } as any);
          existingProdIds.add(p.id);
        }
      }
      const existingOrderIds = new Set(this.orders.map((o) => o.id));
      for (const o of (ordersRes.data || []) as any[]) {
        if (o?.id && !existingOrderIds.has(o.id)) {
          this.orders.push({
            id: o.id,
            orderNumber: o.order_number,
            storeId: o.store_id,
            total: o.total_amount,
            totalAmount: o.total_amount,
            orderStatus: o.status,
            currency: o.currency || 'INR',
            paymentStatus: o.payment_status,
            createdAt: o.created_at,
          } as any);
          existingOrderIds.add(o.id);
        }
      }
      const existingBuyerEmails = new Set((this.buyerAccounts as any[]).map((b) => String(b.email || '').toLowerCase()));
      for (const b of (buyersRes.data || []) as any[]) {
        const em = String(b?.email || '').toLowerCase();
        if (!em) continue;
        if (!existingBuyerEmails.has(em)) {
          (this.buyerAccounts as any[]).push({
            id: b.id,
            email: em,
            name: b.full_name || 'Buyer',
            phone: b.phone || '',
            avatar: b.avatar_url || '',
            passwordHash: b.password_hash || '',
            salt: b.password_salt || '',
            isActive: b.is_verified !== false,
            createdAt: b.created_at,
          });
          existingBuyerEmails.add(em);
        } else {
          // Repair credentials on existing local rows from cloud (cold-start login)
          const local = (this.buyerAccounts as any[]).find((x) => String(x.email || '').toLowerCase() === em);
          if (local && b.password_hash && !local.passwordHash) {
            local.passwordHash = b.password_hash;
            local.salt = b.password_salt || local.salt || '';
          }
        }
      }
      // Merge into the existing db.json instead of replacing it: writing only
      // these 6 keys previously truncated every other collection on disk.
      const dbPath = path.join(DATA_DIR, "db.json");
      let existingDb: Record<string, any> = {};
      try {
        if (fs.existsSync(dbPath)) existingDb = JSON.parse(fs.readFileSync(dbPath, "utf8")) || {};
      } catch { existingDb = {}; }
      fs.writeFileSync(dbPath, JSON.stringify({
        ...existingDb,
        stores: this.stores,
        products: this.products,
        orders: this.orders,
        buyerAccounts: this.buyerAccounts,
        customers: this.customers,
        collections: this.collections,
      }, null, 2), "utf8");
      (this as any)._hydrationComplete = true;
    } catch (e) {
      console.warn('[Database.hydrateFromSupabase] warning:', e);
    }
  }

  public enrichStoreMetadata(s: Store): boolean {
    let modified = false;

    if (s.isActive === undefined) {
      s.isActive = s.status !== "SUSPENDED";
      modified = true;
    }

    const STORE_METADATA_REGISTRY: Record<string, {
      storeSince: string;
      owner: { name: string; email: string; phone: string; businessType: string; pan: string; aadhaarVerified: boolean; };
      address: { street: string; city: string; state: string; pincode: string; country: string; coordinates: { lat: number; lng: number; }; };
      kyc: { status: "VERIFIED" | "PENDING_KYC" | "SUSPENDED"; verifiedAt: string; documentType: string; documentRef: string; };
      stats: {
        totalRevenue: number;
        revenueGrowthPercent: number;
        monthlySales: number[];
        monthlyOrders: number[];
        totalPurchased: number;
        totalOrders: number;
        totalReturns: number;
        totalPending: number;
        totalTickets: number;
        totalComplaints: number;
        resolvedTickets: number;
        popularityScore: number;
        rankingPosition: number;
        likes: number;
        dislikes: number;
        positiveSentimentPercent: number;
      };
    }> = {
      store_artisan_01: {
        storeSince: "Oct 2021",
        owner: { name: "Priya Sharma", email: "priya@artisancrafts.in", phone: "+91 98765 43210", businessType: "Proprietorship", pan: "AAACP1234F", aadhaarVerified: true },
        address: { street: "14 Govind Marg, Johari Bazaar", city: "Jaipur", state: "Rajasthan", pincode: "302003", country: "India", coordinates: { lat: 26.9124, lng: 75.7873 } },
        kyc: { status: "VERIFIED", verifiedAt: "2021-10-18T10:00:00Z", documentType: "GSTIN_AND_AADHAAR", documentRef: "08AAACP1234F1Z8" },
        stats: {
          totalRevenue: 4825000,
          revenueGrowthPercent: 34.6,
          monthlySales: [280000, 310000, 340000, 390000, 420000, 450000, 410000, 470000, 520000, 560000, 610000, 680000],
          monthlyOrders: [95, 105, 115, 130, 140, 150, 135, 160, 175, 190, 205, 230],
          totalPurchased: 5420,
          totalOrders: 1870,
          totalReturns: 14,
          totalPending: 8,
          totalTickets: 24,
          totalComplaints: 1,
          resolvedTickets: 23,
          popularityScore: 99,
          rankingPosition: 1,
          likes: 14850,
          dislikes: 95,
          positiveSentimentPercent: 99.4
        }
      },
      store_apex_02: {
        storeSince: "Jan 2022",
        owner: { name: "Vikram Aditya", email: "vikram@apexkinetic.in", phone: "+91 98765 43211", businessType: "Private Limited", pan: "AABCA5678K", aadhaarVerified: true },
        address: { street: "88 Indiranagar 100ft Road, HAL 2nd Stage", city: "Bengaluru", state: "Karnataka", pincode: "560038", country: "India", coordinates: { lat: 12.9716, lng: 77.5946 } },
        kyc: { status: "VERIFIED", verifiedAt: "2022-01-20T12:00:00Z", documentType: "CIN_AND_GSTIN", documentRef: "27AABCA5678K1Z5" },
        stats: {
          totalRevenue: 7250000,
          revenueGrowthPercent: 48.2,
          monthlySales: [420000, 460000, 510000, 550000, 620000, 670000, 710000, 780000, 850000, 920000, 1010000, 1150000],
          monthlyOrders: [180, 200, 220, 240, 270, 290, 310, 340, 370, 400, 440, 500],
          totalPurchased: 8940,
          totalOrders: 3760,
          totalReturns: 38,
          totalPending: 12,
          totalTickets: 31,
          totalComplaints: 2,
          resolvedTickets: 29,
          popularityScore: 98,
          rankingPosition: 2,
          likes: 21400,
          dislikes: 140,
          positiveSentimentPercent: 99.3
        }
      },
      store_lumina_03: {
        storeSince: "Mar 2023",
        owner: { name: "Arjun Nambiar", email: "arjun@luminaspatial.in", phone: "+91 98765 43212", businessType: "LLP", pan: "AACCB1234E", aadhaarVerified: true },
        address: { street: "Cyber Gateway, Hitec City, Madhapur", city: "Hyderabad", state: "Telangana", pincode: "500081", country: "India", coordinates: { lat: 17.4474, lng: 78.3762 } },
        kyc: { status: "VERIFIED", verifiedAt: "2023-03-25T11:00:00Z", documentType: "LLP_AND_GSTIN", documentRef: "29AACCB1234E1Z3" },
        stats: {
          totalRevenue: 6190000,
          revenueGrowthPercent: 52.8,
          monthlySales: [310000, 340000, 390000, 440000, 490000, 540000, 590000, 650000, 720000, 790000, 880000, 990000],
          monthlyOrders: [90, 100, 115, 130, 145, 160, 175, 190, 210, 230, 260, 290],
          totalPurchased: 3420,
          totalOrders: 2195,
          totalReturns: 12,
          totalPending: 6,
          totalTickets: 19,
          totalComplaints: 0,
          resolvedTickets: 19,
          popularityScore: 97,
          rankingPosition: 3,
          likes: 16890,
          dislikes: 82,
          positiveSentimentPercent: 99.5
        }
      },
      store_botanica_04: {
        storeSince: "Aug 2021",
        owner: { name: "Dr. Meera Sen", email: "meera@botanicaorganics.in", phone: "+91 98765 43213", businessType: "Proprietorship", pan: "AAACB9876H", aadhaarVerified: true },
        address: { street: "24 Rajpur Road, Dalanwala", city: "Dehradun", state: "Uttarakhand", pincode: "248001", country: "India", coordinates: { lat: 30.3165, lng: 78.0322 } },
        kyc: { status: "VERIFIED", verifiedAt: "2021-08-14T09:30:00Z", documentType: "AYUSH_AND_GSTIN", documentRef: "07AAACB9876H1Z2" },
        stats: {
          totalRevenue: 3780000,
          revenueGrowthPercent: 29.5,
          monthlySales: [210000, 230000, 250000, 270000, 300000, 320000, 340000, 370000, 400000, 430000, 460000, 500000],
          monthlyOrders: [160, 175, 190, 210, 230, 245, 260, 280, 305, 330, 350, 380],
          totalPurchased: 6150,
          totalOrders: 3115,
          totalReturns: 19,
          totalPending: 9,
          totalTickets: 28,
          totalComplaints: 1,
          resolvedTickets: 27,
          popularityScore: 96,
          rankingPosition: 4,
          likes: 13240,
          dislikes: 110,
          positiveSentimentPercent: 99.2
        }
      },
      store_coffee_05: {
        storeSince: "Nov 2020",
        owner: { name: "Matt Chitharanjan", email: "matt@bluetokai.in", phone: "+91 98765 43214", businessType: "Private Limited", pan: "AABCC4321J", aadhaarVerified: true },
        address: { street: "Glenlorna Estate Road", city: "Chikmagalur", state: "Karnataka", pincode: "577101", country: "India", coordinates: { lat: 13.3153, lng: 75.7754 } },
        kyc: { status: "VERIFIED", verifiedAt: "2020-11-20T14:15:00Z", documentType: "FSSAI_AND_GSTIN", documentRef: "09AABCC4321J1Z8" },
        stats: {
          totalRevenue: 5940000,
          revenueGrowthPercent: 41.2,
          monthlySales: [350000, 380000, 420000, 460000, 500000, 540000, 590000, 640000, 700000, 770000, 840000, 950000],
          monthlyOrders: [320, 350, 390, 420, 460, 500, 540, 590, 640, 700, 760, 850],
          totalPurchased: 12480,
          totalOrders: 6520,
          totalReturns: 15,
          totalPending: 14,
          totalTickets: 22,
          totalComplaints: 0,
          resolvedTickets: 22,
          popularityScore: 95,
          rankingPosition: 5,
          likes: 19450,
          dislikes: 78,
          positiveSentimentPercent: 99.6
        }
      },
      store_kashi_06: {
        storeSince: "Sep 2019",
        owner: { name: "Rajeshwar Tiwari", email: "rajeshwar@kashisilks.in", phone: "+91 98765 43215", businessType: "Partnership", pan: "AABCB8765L", aadhaarVerified: true },
        address: { street: "12 Madanpura Handloom Lane", city: "Varanasi", state: "Uttar Pradesh", pincode: "221001", country: "India", coordinates: { lat: 25.3176, lng: 82.9739 } },
        kyc: { status: "VERIFIED", verifiedAt: "2019-09-30T16:00:00Z", documentType: "SILKMARK_AND_GSTIN", documentRef: "08AABCB8765L1Z1" },
        stats: {
          totalRevenue: 8450000,
          revenueGrowthPercent: 26.4,
          monthlySales: [520000, 560000, 610000, 650000, 700000, 750000, 800000, 860000, 930000, 1010000, 1100000, 1260000],
          monthlyOrders: [80, 85, 95, 100, 110, 120, 130, 140, 150, 165, 180, 205],
          totalPurchased: 2180,
          totalOrders: 1560,
          totalReturns: 5,
          totalPending: 4,
          totalTickets: 14,
          totalComplaints: 0,
          resolvedTickets: 14,
          popularityScore: 94,
          rankingPosition: 6,
          likes: 11200,
          dislikes: 42,
          positiveSentimentPercent: 99.6
        }
      },
      store_himalayan_07: {
        storeSince: "May 2022",
        owner: { name: "Devinder Thakur", email: "devinder@himalayan.in", phone: "+91 98765 43216", businessType: "Proprietorship", pan: "AACCB8765N", aadhaarVerified: true },
        address: { street: "Forest Ridge, Mashobra Valley", city: "Shimla", state: "Himachal Pradesh", pincode: "171007", country: "India", coordinates: { lat: 31.1048, lng: 77.1734 } },
        kyc: { status: "VERIFIED", verifiedAt: "2022-05-18T10:45:00Z", documentType: "FSSAI_ORGANIC_GSTIN", documentRef: "02AACCB8765N1Z4" },
        stats: {
          totalRevenue: 3120000,
          revenueGrowthPercent: 36.8,
          monthlySales: [180000, 195000, 215000, 235000, 260000, 285000, 310000, 340000, 375000, 410000, 450000, 505000],
          monthlyOrders: [120, 130, 145, 160, 175, 190, 210, 230, 255, 280, 305, 340],
          totalPurchased: 4890,
          totalOrders: 2540,
          totalReturns: 11,
          totalPending: 5,
          totalTickets: 16,
          totalComplaints: 1,
          resolvedTickets: 15,
          popularityScore: 93,
          rankingPosition: 7,
          likes: 10450,
          dislikes: 65,
          positiveSentimentPercent: 99.4
        }
      },
      store_gir_08: {
        storeSince: "Jul 2020",
        owner: { name: "Hasmukh Patel", email: "hasmukh@giramrit.in", phone: "+91 98765 43217", businessType: "Proprietorship", pan: "AABCP5432M", aadhaarVerified: true },
        address: { street: "Bilona Heritage Farm, Talala Road", city: "Junagadh", state: "Gujarat", pincode: "362001", country: "India", coordinates: { lat: 21.5222, lng: 70.4579 } },
        kyc: { status: "VERIFIED", verifiedAt: "2020-07-22T11:20:00Z", documentType: "FSSAI_BILONA_GSTIN", documentRef: "24AABCP5432M1Z9" },
        stats: {
          totalRevenue: 4920000,
          revenueGrowthPercent: 33.1,
          monthlySales: [290000, 320000, 350000, 380000, 420000, 460000, 500000, 540000, 590000, 640000, 700000, 780000],
          monthlyOrders: [180, 200, 220, 240, 265, 290, 315, 340, 370, 400, 440, 490],
          totalPurchased: 7850,
          totalOrders: 3750,
          totalReturns: 9,
          totalPending: 7,
          totalTickets: 21,
          totalComplaints: 0,
          resolvedTickets: 21,
          popularityScore: 92,
          rankingPosition: 8,
          likes: 12890,
          dislikes: 58,
          positiveSentimentPercent: 99.6
        }
      },
      store_malabar_09: {
        storeSince: "Jan 2020",
        owner: { name: "K. Ramanathan", email: "ramanathan@malabarspices.in", phone: "+91 98765 43218", businessType: "Partnership", pan: "AABCM9876P", aadhaarVerified: true },
        address: { street: "Plantation Estate, Kalpetta", city: "Wayanad", state: "Kerala", pincode: "673121", country: "India", coordinates: { lat: 11.6103, lng: 76.0827 } },
        kyc: { status: "VERIFIED", verifiedAt: "2020-01-15T15:30:00Z", documentType: "SPICES_BOARD_GSTIN", documentRef: "32AABCM9876P1Z6" },
        stats: {
          totalRevenue: 3840000,
          revenueGrowthPercent: 31.7,
          monthlySales: [230000, 250000, 275000, 300000, 330000, 360000, 395000, 430000, 470000, 515000, 565000, 630000],
          monthlyOrders: [210, 230, 250, 275, 300, 330, 360, 390, 430, 470, 515, 575],
          totalPurchased: 9420,
          totalOrders: 4335,
          totalReturns: 14,
          totalPending: 6,
          totalTickets: 17,
          totalComplaints: 0,
          resolvedTickets: 17,
          popularityScore: 91,
          rankingPosition: 9,
          likes: 11840,
          dislikes: 72,
          positiveSentimentPercent: 99.4
        }
      },
      store_dharohar_10: {
        storeSince: "Feb 2021",
        owner: { name: "Ramashray Prajapati", email: "ramashray@dharohar.in", phone: "+91 98765 43219", businessType: "Proprietorship", pan: "AABCP1122Q", aadhaarVerified: true },
        address: { street: "Bhathat Pottery Cluster", city: "Gorakhpur", state: "Uttar Pradesh", pincode: "273001", country: "India", coordinates: { lat: 26.7606, lng: 83.3732 } },
        kyc: { status: "VERIFIED", verifiedAt: "2021-02-10T13:45:00Z", documentType: "GI_TAGGED_GSTIN", documentRef: "09AABCP1122Q1Z7" },
        stats: {
          totalRevenue: 2650000,
          revenueGrowthPercent: 28.3,
          monthlySales: [160000, 175000, 190000, 210000, 230000, 250000, 270000, 295000, 325000, 355000, 390000, 435000],
          monthlyOrders: [110, 120, 130, 145, 160, 175, 190, 205, 225, 245, 270, 300],
          totalPurchased: 4120,
          totalOrders: 2275,
          totalReturns: 18,
          totalPending: 5,
          totalTickets: 13,
          totalComplaints: 1,
          resolvedTickets: 12,
          popularityScore: 90,
          rankingPosition: 10,
          likes: 8920,
          dislikes: 54,
          positiveSentimentPercent: 99.4
        }
      },
      store_vedic_11: {
        storeSince: "Jun 2021",
        owner: { name: "Acharya Vaidya Narain", email: "narain@vedicveda.in", phone: "+91 98765 43220", businessType: "Proprietorship", pan: "AABCN3344R", aadhaarVerified: true },
        address: { street: "Kankhal Ashram Road", city: "Haridwar", state: "Uttarakhand", pincode: "249408", country: "India", coordinates: { lat: 29.9457, lng: 78.1642 } },
        kyc: { status: "VERIFIED", verifiedAt: "2021-06-28T09:15:00Z", documentType: "AYUSH_GMP_GSTIN", documentRef: "05AABCN3344R1Z5" },
        stats: {
          totalRevenue: 3410000,
          revenueGrowthPercent: 30.5,
          monthlySales: [205000, 225000, 245000, 270000, 295000, 325000, 355000, 390000, 425000, 465000, 510000, 570000],
          monthlyOrders: [150, 165, 180, 200, 220, 240, 260, 285, 310, 340, 375, 415],
          totalPurchased: 5890,
          totalOrders: 3140,
          totalReturns: 16,
          totalPending: 7,
          totalTickets: 18,
          totalComplaints: 0,
          resolvedTickets: 18,
          popularityScore: 89,
          rankingPosition: 11,
          likes: 9840,
          dislikes: 68,
          positiveSentimentPercent: 99.3
        }
      },
      store_aura_12: {
        storeSince: "Apr 2022",
        owner: { name: "Bhavik Shah", email: "bhavik@aurasolitaire.in", phone: "+91 98765 43221", businessType: "Private Limited", pan: "AABCS5566S", aadhaarVerified: true },
        address: { street: "Ring Road Diamond Hub, Varachha", city: "Surat", state: "Gujarat", pincode: "395006", country: "India", coordinates: { lat: 21.1702, lng: 72.8311 } },
        kyc: { status: "VERIFIED", verifiedAt: "2022-04-12T11:00:00Z", documentType: "BIS_HALLMARK_GSTIN", documentRef: "24AABCS5566S1Z2" },
        stats: {
          totalRevenue: 9820000,
          revenueGrowthPercent: 44.9,
          monthlySales: [580000, 630000, 690000, 750000, 820000, 900000, 990000, 1080000, 1190000, 1310000, 1450000, 1650000],
          monthlyOrders: [60, 65, 72, 78, 85, 93, 102, 112, 124, 136, 150, 172],
          totalPurchased: 1840,
          totalOrders: 1249,
          totalReturns: 6,
          totalPending: 3,
          totalTickets: 15,
          totalComplaints: 0,
          resolvedTickets: 15,
          popularityScore: 88,
          rankingPosition: 12,
          likes: 8750,
          dislikes: 45,
          positiveSentimentPercent: 99.5
        }
      }
    };

    const reg = STORE_METADATA_REGISTRY[s.id];
    if (reg) {
      if (!s.storeSince) { s.storeSince = reg.storeSince; modified = true; }
      if (!s.owner) { s.owner = reg.owner; modified = true; }
      if (!s.address) { s.address = reg.address; modified = true; }
      if (!s.kyc) { s.kyc = reg.kyc; modified = true; }
      if (!s.stats) { s.stats = reg.stats; modified = true; }
    } else {
      // Dynamic fallback for newly registered stores
      if (!s.storeSince) { s.storeSince = "2024"; modified = true; }
      if (!s.owner) {
        s.owner = {
          name: s.name + " Merchant",
          email: `${s.slug}@sellerhub.in`,
          phone: "+91 98000 00000",
          businessType: "Proprietorship",
          pan: s.pan || "AABCP0000X",
          aadhaarVerified: true
        };
        modified = true;
      }
      if (!s.address) {
        s.address = {
          street: "Commerce Avenue",
          city: "Mumbai",
          state: "Maharashtra",
          pincode: "400001",
          country: "India",
          coordinates: { lat: 19.0760, lng: 72.8777 }
        };
        modified = true;
      }
      if (!s.kyc) {
        s.kyc = {
          status: s.status === "SUSPENDED" ? "SUSPENDED" : (s.status === "PENDING_KYC" ? "PENDING_KYC" : "VERIFIED"),
          verifiedAt: new Date().toISOString(),
          documentType: "GSTIN_STANDARD",
          documentRef: s.gstin || "27AABCP0000X1Z5"
        };
        modified = true;
      }
      if (!s.stats) {
        const sales = s.metrics?.totalSales || 1500000;
        s.stats = {
          totalRevenue: sales,
          revenueGrowthPercent: 24.5,
          monthlySales: [100000, 110000, 120000, 130000, 140000, 150000, 160000, 170000, 185000, 200000, 220000, 250000],
          monthlyOrders: [40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100, 115],
          totalPurchased: s.metrics?.totalOrders ? s.metrics.totalOrders * 2 : 1200,
          totalOrders: s.metrics?.totalOrders || 450,
          totalReturns: 10,
          totalPending: 5,
          totalTickets: 12,
          totalComplaints: 0,
          resolvedTickets: 12,
          popularityScore: 85,
          rankingPosition: this.stores.length,
          likes: 5400,
          dislikes: 35,
          positiveSentimentPercent: 99.1
        };
        modified = true;
      }
    }

    if (!s.membership) {
      const expDate = new Date();
      expDate.setFullYear(expDate.getFullYear() + 1);
      const subDate = new Date();
      subDate.setMonth(subDate.getMonth() - 2);

      const isArtisan = s.id === "store_artisan_01";
      s.membership = {
        storeId: s.id,
        planId: isArtisan ? "sovereign_enterprise" : "bharat_pro",
        planName: isArtisan ? "SellerHub Enterprise" : "Bharat Pro",
        badge: isArtisan ? "Tier 1 SellerHub" : "Pro Merchant",
        status: "ACTIVE",
        billingCycle: "ANNUAL",
        priceInr: isArtisan ? 29999 : 9999,
        subscriptionDate: subDate.toISOString().split("T")[0],
        expiryDate: expDate.toISOString().split("T")[0],
        remainingDays: Math.max(1, Math.ceil((expDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))),
        autoRenew: true,
        maxProducts: -1,
        platformFeePercent: isArtisan ? 0 : 1.5,
        aiAgentsCount: isArtisan ? 12 : 8,
        customDomainEnabled: true,
        dedicatedAccountManager: true,
        features: isArtisan
          ? ["12/12 Autonomous AI Swarms", "0% Zero Platform Brokerage", "Unlimited SKUs & Catalogs", "Custom Domain & Priority SSL", "24/7 Dedicated Account SLA", "14ms Fast Gateway Route"]
          : ["8 Autonomous AI Swarms", "1.5% Platform Brokerage", "1,000 SKUs", "Custom Domain", "Priority Chat Support"],
        history: [
          {
            action: "SUBSCRIBE",
            toPlan: isArtisan ? "SellerHub Enterprise" : "Bharat Pro",
            date: subDate.toISOString().split("T")[0],
            amountInr: isArtisan ? 29999 : 9999,
            paymentRef: `SUB_TXN_${s.id.toUpperCase()}_01`
          }
        ]
      };
      modified = true;
    }

    if (!s.googleBusiness) {
      s.googleBusiness = {
        placeId: `ChIJ_${s.slug || s.id}_google_verified`,
        businessName: s.name,
        rating: s.metrics?.rating || 4.9,
        reviewCount: s.metrics?.reviewCount || 320,
        address: s.address ? `${s.address.street}, ${s.address.city}, ${s.address.state} ${s.address.pincode}` : "Johari Bazaar, Jaipur, Rajasthan 302003",
        category: s.categoryDisplayName || "Handicrafts & Heritage Crafts Store",
        phone: s.owner?.phone || "+91 98765 43210",
        websiteUrl: `https://sellerhub.in/store/${s.slug}`,
        googleMapsUrl: `https://maps.google.com/?q=${encodeURIComponent(s.name + " " + (s.address?.city || "Jaipur"))}`,
        googleSearchUrl: `https://www.google.com/search?q=${encodeURIComponent(s.name)}`,
        verified: true,
        status: "OPEN",
        openingHours: "Mon–Sat: 9:00 AM – 8:30 PM • Sun: 10:00 AM – 6:00 PM",
        searchImpressionsWeekly: 14250,
        mapsDirectionsWeekly: 842,
        callClicksWeekly: 318,
        merchantCenterSync: {
          status: "SYNCED",
          syncedProductsCount: s.metrics?.totalOrders ? 18 : 12,
          lastSyncedAt: new Date().toISOString()
        },
        lastSyncedAt: new Date().toISOString()
      };
      modified = true;
    }

    if (!s.settings) {
      s.settings = this.generateDefaultStoreSettings(s);
      modified = true;
    }

    return modified;
  }

  public generateDefaultStoreSettings(s: Store): StoreSettings {
    const isArtisan = s.id === "store_artisan_01";
    const storeEmail = s.owner_email || s.owner?.email || `${s.slug}@sellerhub.in`;
    const storePhone = s.phone || s.owner?.phone || "+91 98223 99887";
    const storeNameClean = s.name || "Bharat Store";
    const skuCode = (s.slug || "STORE").replace(/[^a-zA-Z]/g, "").slice(0, 5).toUpperCase();

    return {
      theme: {
        activeThemeId: s.themeId || "royal-jaipur-luxe",
        primaryColor: s.themeConfig?.primaryColor || "#059669",
        secondaryColor: s.themeConfig?.secondaryColor || "#0f766e",
        fontFamily: s.themeConfig?.fontFamily || "Cinzel",
        fontSize: s.preferences?.fontSize || "standard",
        darkModeDefault: false,
        customCssEnabled: false,
        logoUrl: s.owner?.profilePhoto || "",
        bannerUrl: s.themeConfig?.bannerUrl || "",
        baseSettings: {
          logo: { logo_url: "", desktop_logo_width: 140, mobile_logo_width: 100, favicon_url: "" },
          colors: { scheme1_bg: "#ffffff", scheme1_text: "#0f172a", scheme1_primary: "#059669", scheme1_button_label: "#ffffff", scheme1_secondary_outline: "#059669", scheme1_border: "#e2e8f0", scheme1_shadow: "rgba(0,0,0,0.08)", scheme2_bg: "#f8fafc", scheme2_text: "#334155", scheme2_border: "#cbd5e1", scheme3_bg: "#fef3c7", scheme3_text: "#78350f", scheme3_accent: "#d97706", scheme4_bg: "#090d16", scheme4_text: "#f8fafc", scheme4_border: "rgba(255,255,255,0.1)", scheme5_bg: "#ffffff", scheme5_text: "#0f172a", scheme5_border: "#e2e8f0" },
          typography: { headings_font: "Cinzel", headings_scale: 100, headings_letter_spacing: 0, headings_uppercase: false, body_font: "Inter", body_scale: 100, body_weight: "400" },
          layout: { page_width: "1440px", section_spacing: "48px", grid_gap: "16px" },
          animations: { reveal_on_scroll: "fade-up", hover_zoom: "zoom-in", smooth_transitions: true },
          badges: { corner_position: "top-left", shape: "rounded-full", sale_badge_color: "#ef4444", sold_out_badge_style: "solid_gray" },
          buttons: { primary_radius: 12, primary_border_width: 0, primary_shadow: "subtle", primary_text_transform: "none", secondary_style: "outline", secondary_radius: 12, signin_button_style: "pill_capsule" },
          cart: { cart_type: "drawer", enable_cart_notes: true, free_shipping_progress: true, free_shipping_threshold: 499 },
          drawers: { drawer_bg_blur: true, drawer_corner_radius: 16, backdrop_opacity: 50 },
          icons: { stroke_width: "normal", icon_style: "outline" },
          inputs: { bg_style: "solid", border_radius: 10, border_width: 1, focus_ring_color: "#059669" },
          popovers: { corner_radius: 16, elevation_shadow: "medium", close_btn_style: "top_right_circle" },
          prices: { currency_format: "INR ₹", trailing_zeros: "hide", show_sale_price_first: true, savings_badge_display: "both" },
          product_cards: { card_frame_style: "bordered", quick_add_button: "hover_only", mobile_quick_add: "compact_pill", corner_radius: 16, inner_padding: 12, show_vendor: true, show_rating: true, image_aspect_ratio: "square" },
          search: { predictive_search: true, search_modal_type: "drawer", corner_radius: 12, placeholder_text: "Search 18 SKUs..." },
          swatches: { swatch_type: "variant_images", swatch_size: "34px", swatch_shape: "circle" },
          variant_pickers: { selector_style: "pill_buttons", low_stock_threshold: 5 },
          custom_css: { css: "" }
        }
      },
      logistics: {
        defaultCourier: "shiprocket",
        allocationMode: "fastest",
        autoRtoShield: true,
        rtoRiskThresholdPercent: 12,
        freeShippingThresholdInr: 999,
        standardShippingFeeInr: 49,
        expressDeliveryEnabled: true,
        expressDeliverySurchargeInr: 99,
        serviceablePincodesTier: "all_india",
        pickupAddressSameAsStore: true
      },
      domain: {
        subdomain: s.slug || "artisancrafts",
        customDomain: s.customDomain || (isArtisan ? "www.artisancrafts.in" : ""),
        sslStatus: "ACTIVE",
        dnsVerified: true,
        cnameTarget: "cname.sellerhub.in",
        forceHttps: true,
        hstsEnabled: true
      },
      notifications: {
        whatsappCustomerEnabled: true,
        whatsappMerchantEnabled: true,
        smsTransactionalEnabled: true,
        emailReceiptsEnabled: true,
        pushAlertsEnabled: true,
        dltSenderId: "SLRHUB",
        dltEntityId: "1101482910002",
        orderPlacedAlert: true,
        orderDispatchedAlert: true,
        orderDeliveredAlert: true,
        abandonedCartRecoveryAlert: true,
        lowStockMerchantAlert: true
      },
      offers: {
        couponsEnabled: true,
        autoApplyBestCoupon: true,
        festiveCountdownBanner: true,
        bogoRulesActive: true,
        abandonmentDiscountPercent: 10,
        minCartForDiscountInr: 1499,
        maxDiscountCapInr: 1000,
        loyaltyPointsEnabled: true
      },
      support: {
        supportEmail: storeEmail,
        whatsappHelpline: storePhone,
        slaHoursEscalation: 4,
        aiBotAutonomousResolution: true,
        returnWindowDays: 7,
        allowInstantCancellation: true,
        refundMethod: "upi"
      },
      inventory: {
        lowStockThreshold: 5,
        autoDeductOn: "ORDER_PLACED",
        outOfStockBehavior: "ALLOW_BACKORDER",
        stockLockMinutes: 15,
        skuPrefix: skuCode,
        autoSkuGeneration: true
      },
      finance: {
        bankName: s.bankDetails?.bankName || "HDFC Bank Ltd.",
        accountNumber: s.bankDetails?.accountNumber || "50200034829104",
        ifsc: s.bankDetails?.ifsc || "HDFC0001234",
        accountHolderName: s.bankDetails?.holderName || s.owner?.name || "Priya Sharma",
        upiId: s.preferences?.upi_id || "priya.artisan@okaxis",
        payoutSchedule: "INSTANT_T0",
        gstTcsApplicable: true,
        tds194OApplicable: true,
        pennyDropVerified: true,
        payoutHoldEnabled: false
      },
      socialMedia: {
        instagramShoppingConnected: true,
        instagramHandle: `@${s.slug}.in`,
        whatsappCatalogConnected: true,
        metaPixelId: "PIXEL_8849102948",
        googleAnalyticsId: "G-SLRHUB9920",
        autoSocialLeadIngestion: true
      },
      aiAgents: {
        swarmActive: true,
        autonomyMode: "FULL_AUTONOMOUS",
        confidenceThresholdPercent: 90,
        productAgentEnabled: true,
        orderAgentEnabled: true,
        logisticsAgentEnabled: true,
        marketingAgentEnabled: true,
        supportAgentEnabled: true,
        financeAgentEnabled: true,
        cartRecoveryAgentEnabled: true,
        sentimentReviewAgentEnabled: true
      },
      invoice: {
        legalBusinessName: s.owner?.name ? `${s.owner.name} (${storeNameClean})` : storeNameClean,
        gstin: s.gstin || "08AAACP1234F1Z8",
        pan: s.pan || "AAACP1234F",
        defaultHsn: "69120010",
        invoicePrefix: `${skuCode}/2026/`,
        nextInvoiceNumber: 1042,
        showUpiQrOnPrint: true,
        digitalSignatureEnabled: true,
        termsAndConditionsText: "100% Handcrafted Bharat Heritage item. Standard manufacturer warranty applies."
      },
      security: {
        twoFactorAuth: false,
        sessionTimeoutMinutes: 60,
        webhookUrl: "https://api.sellerhub.in/v1/webhook",
        webhookSecret: "whsec_" + Math.random().toString(36).substring(2, 12),
        apiKeyPreview: "sh_live_••••••••" + Math.random().toString(36).substring(2, 6)
      },
      updatedAt: new Date().toISOString()
    };
  }

  public syncCategoriesFromStores(): StoreCategory[] {
    const metaMap: Record<string, { name: string; icon: string; desc: string }> = {
      heritage: {
        name: "Heritage Crafts & Brassware",
        icon: "🏺",
        desc: "Moradabad bell metal, lost-wax Aarti lamps, Varanasi Katan silks, and unglazed terracotta pottery."
      },
      footwear: {
        name: "Streetwear & Performance Drops",
        icon: "⚡",
        desc: "Carbon-plated propulsion plate runners, flash drops, and sub-400ms UPI checkout."
      },
      tech: {
        name: "Spatial Tech & Hi-Fi Acoustics",
        icon: "🎧",
        desc: "Titanium transducers, bespoke 192kHz spatial audio, and dark obsidian interactive specs."
      },
      wellness: {
        name: "Ayurveda & Organic Living",
        icon: "🌿",
        desc: "Cold-pressed Kumkumadi serums, 8,500ft high-altitude wild honey, and Vedic Bilona Gir Cow A2 ghee."
      },
      gourmet: {
        name: "Artisan Coffee, Spices & Terroir",
        icon: "☕",
        desc: "Single-origin Chikmagalur Arabica, Malabar Tellicherry black gold, and sun-cured Amritsari pickles."
      },
      jewelry: {
        name: "Fine Jewelry & Solitaires",
        icon: "💎",
        desc: "GRA-certified VVS1 moissanite stones and hallmarked 925 sterling silver solitaires."
      }
    };

    const catMap = new Map<string, StoreCategory>();

    this.stores.forEach(s => {
      const slug = s.categorySlug || s.category || "general";
      const meta = metaMap[slug] || {
        name: s.categoryDisplayName || s.category || "General Stores",
        icon: "🛍️",
        desc: "Verified direct-to-consumer merchant catalog."
      };

      if (!catMap.has(slug)) {
        catMap.set(slug, {
          id: `cat_${slug}`,
          name: meta.name,
          slug: slug,
          icon: meta.icon,
          description: meta.desc,
          storeCount: 0,
          isTrending: false,
          isPopular: false,
          featuredStoreSlugs: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }

      const entry = catMap.get(slug)!;
      entry.storeCount += 1;
      entry.featuredStoreSlugs.push(s.slug);
      if (s.isTrending) entry.isTrending = true;
      if (s.isPopular) entry.isPopular = true;
    });

    this.categories = Array.from(catMap.values());
    return this.categories;
  }

  private seedDefaults() {
    this.stores = [];
    this.products = [];
    this.orders = [];
    this.leads = [];
    this.agentConfigs = [];
    this.reviews = [];
    this.coupons = [];

    // 1. Default Store: ArtisanCrafts by Priya
    const defaultStore: Store = {
      id: "store_artisan_01",
      name: "ArtisanCrafts by Priya",
      slug: "artisancrafts",
      category: "heritage",
      categorySlug: "heritage",
      categoryDisplayName: "🏺 Heritage & Crafts",
      isPopular: true,
      isTrending: false,
      customDomain: "artisancrafts.sellerhub.in",
      ownerId: "seller_priya_01",
      gstin: "08AAACP1234F1Z8",
      pan: "AAACP1234F",
      bankAccountVerified: true,
      status: "ACTIVE",
      themeId: "royal-jaipur-luxe",
      themeConfig: {
        primaryColor: "#10b981",
        secondaryColor: "#8b5cf6",
        fontFamily: "Space Grotesk",
        headlineFont: "Space Grotesk",
        bodyFont: "Geist",
        monoFont: "JetBrains Mono",
        fontScale: "16px",
        letterSpacing: "-0.02em",
        preset: "Neo-Grotesque",
        bannerUrl: "https://images.unsplash.com/photo-1606293926075-69a00dbfde81?auto=format&fit=crop&w=1200&q=80",
        whatsappNumber: "+919876543210"
      },
      metrics: {
        totalSales: 482500,
        totalOrders: 142,
        rating: 4.9,
        reviewCount: 428
      },
      feedback: {
        productQuality: 4.96,
        deliveryTime: 4.88,
        valueForMoney: 4.94,
        customerSupport: 4.98,
        afterSalesService: 4.92,
        overallScore: 4.94,
        totalReviews: 428,
        positiveFeedbackPercent: 99.1,
        onTimeDeliveryRate: 99.4,
        avgDeliveryDays: "1.8 Days",
        supportResolutionSecs: "< 12s",
        rtoRate: "0.3%",
        verifiedPurchaseCount: 412,
        lastCalculatedAt: new Date().toISOString()
      },
      createdAt: new Date().toISOString()
    };
    this.stores.push(defaultStore);

    // Additional Live Showcase Stores
    const showcaseStores: Store[] = [
      {
        id: "store_apex_02",
        name: "Apex Kinetic Footwear",
        slug: "apexkinetic",
        category: "footwear",
        categorySlug: "footwear",
        categoryDisplayName: "⚡ Streetwear & Performance",
        isPopular: true,
        isTrending: true,
        customDomain: "apexkinetic.sellerhub.in",
        ownerId: "seller_apex_02",
        gstin: "27AABCA5678K1Z5",
        pan: "AABCA5678K",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "neo-brutalist-hype",
        themeConfig: {
          primaryColor: "#ef4444",
          secondaryColor: "#0f172a",
          fontFamily: "Space Grotesk",
          headlineFont: "Space Grotesk",
          bodyFont: "Geist",
          whatsappNumber: "+919876543211"
        },
        metrics: { totalSales: 1250000, totalOrders: 380, rating: 4.9, reviewCount: 1420 },
        feedback: {
          productQuality: 4.92,
          deliveryTime: 4.95,
          valueForMoney: 4.89,
          customerSupport: 4.94,
          afterSalesService: 4.91,
          overallScore: 4.92,
          totalReviews: 1420,
          positiveFeedbackPercent: 98.5,
          onTimeDeliveryRate: 99.8,
          avgDeliveryDays: "1.2 Days",
          supportResolutionSecs: "< 10s",
          rtoRate: "0.5%",
          verifiedPurchaseCount: 1380,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_lumina_03",
        name: "Lumina Spatial Acoustics",
        slug: "luminaspatial",
        category: "tech",
        categorySlug: "tech",
        categoryDisplayName: "🎧 Spatial Tech & Hi-Fi",
        isPopular: false,
        isTrending: true,
        customDomain: "luminaspatial.sellerhub.in",
        ownerId: "seller_lumina_03",
        gstin: "29AACCB1234E1Z3",
        pan: "AACCB1234E",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "cyberpunk-gadgets",
        themeConfig: {
          primaryColor: "#06b6d4",
          secondaryColor: "#1e1b4b",
          fontFamily: "JetBrains Mono",
          headlineFont: "Space Grotesk",
          bodyFont: "Geist",
          whatsappNumber: "+919876543212"
        },
        metrics: { totalSales: 2190000, totalOrders: 210, rating: 5.0, reviewCount: 912 },
        feedback: {
          productQuality: 4.99,
          deliveryTime: 4.92,
          valueForMoney: 4.91,
          customerSupport: 4.97,
          afterSalesService: 4.98,
          overallScore: 4.96,
          totalReviews: 912,
          positiveFeedbackPercent: 99.6,
          onTimeDeliveryRate: 99.1,
          avgDeliveryDays: "2.0 Days",
          supportResolutionSecs: "< 15s",
          rtoRate: "0.2%",
          verifiedPurchaseCount: 890,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_botanica_04",
        name: "Botanica Organics Skincare",
        slug: "botanicaorganics",
        category: "wellness",
        categorySlug: "wellness",
        categoryDisplayName: "🌿 Ayurveda & Organics",
        isPopular: true,
        isTrending: false,
        customDomain: "botanicaorganics.sellerhub.in",
        ownerId: "seller_botanica_04",
        gstin: "07AAACB9876H1Z2",
        pan: "AAACB9876H",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "vedic-ayurveda-botanicals",
        themeConfig: {
          primaryColor: "#059669",
          secondaryColor: "#064e3b",
          fontFamily: "Outfit",
          headlineFont: "Outfit",
          bodyFont: "Geist",
          whatsappNumber: "+919876543213"
        },
        metrics: { totalSales: 780000, totalOrders: 490, rating: 4.9, reviewCount: 650 },
        feedback: {
          productQuality: 4.95,
          deliveryTime: 4.87,
          valueForMoney: 4.93,
          customerSupport: 4.96,
          afterSalesService: 4.89,
          overallScore: 4.92,
          totalReviews: 650,
          positiveFeedbackPercent: 98.7,
          onTimeDeliveryRate: 98.9,
          avgDeliveryDays: "1.9 Days",
          supportResolutionSecs: "< 14s",
          rtoRate: "0.4%",
          verifiedPurchaseCount: 630,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_coffee_05",
        name: "Blue Tokai Craft Roasters",
        slug: "bluetokai",
        category: "gourmet",
        categorySlug: "gourmet",
        categoryDisplayName: "☕ Coffee & Gourmet",
        isPopular: true,
        isTrending: true,
        customDomain: "bluetokai.sellerhub.in",
        ownerId: "seller_coffee_05",
        gstin: "09AABCC4321J1Z8",
        pan: "AABCC4321J",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "artisan-coffee-roastery",
        themeConfig: {
          primaryColor: "#d97706",
          secondaryColor: "#451a03",
          fontFamily: "Space Grotesk",
          headlineFont: "Space Grotesk",
          bodyFont: "Geist",
          whatsappNumber: "+919876543214"
        },
        metrics: { totalSales: 940000, totalOrders: 620, rating: 4.9, reviewCount: 880 },
        feedback: {
          productQuality: 4.97,
          deliveryTime: 4.96,
          valueForMoney: 4.90,
          customerSupport: 4.93,
          afterSalesService: 4.92,
          overallScore: 4.94,
          totalReviews: 880,
          positiveFeedbackPercent: 99.2,
          onTimeDeliveryRate: 99.7,
          avgDeliveryDays: "1.1 Days",
          supportResolutionSecs: "< 8s",
          rtoRate: "0.1%",
          verifiedPurchaseCount: 865,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_kashi_06",
        name: "Kashi Banarasi Handloom",
        slug: "kashisilks",
        category: "heritage",
        categorySlug: "heritage",
        categoryDisplayName: "🏺 Heritage & Handloom",
        isPopular: false,
        isTrending: false,
        customDomain: "kashisilks.sellerhub.in",
        ownerId: "seller_kashi_06",
        gstin: "08AABCB8765L1Z1",
        pan: "AABCB8765L",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "fine-jewelry-solitaire",
        themeConfig: {
          primaryColor: "#9333ea",
          secondaryColor: "#3b0764",
          fontFamily: "Playfair Display",
          headlineFont: "Playfair Display",
          bodyFont: "Geist",
          whatsappNumber: "+919876543215"
        },
        metrics: { totalSales: 3450000, totalOrders: 185, rating: 5.0, reviewCount: 310 },
        feedback: {
          productQuality: 4.98,
          deliveryTime: 4.85,
          valueForMoney: 4.95,
          customerSupport: 4.97,
          afterSalesService: 4.96,
          overallScore: 4.95,
          totalReviews: 310,
          positiveFeedbackPercent: 99.4,
          onTimeDeliveryRate: 98.5,
          avgDeliveryDays: "2.3 Days",
          supportResolutionSecs: "< 16s",
          rtoRate: "0.2%",
          verifiedPurchaseCount: 305,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_himalayan_07",
        name: "Himalayan Nectar Apiaries",
        slug: "himalayan",
        category: "wellness",
        categorySlug: "wellness",
        categoryDisplayName: "🌿 Ayurveda & Organics",
        isPopular: false,
        isTrending: true,
        customDomain: "himalayan.sellerhub.in",
        ownerId: "seller_himalayan_07",
        gstin: "02AABCH5544M1Z2",
        pan: "AABCH5544M",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "vedic-ayurveda-botanicals",
        themeConfig: {
          primaryColor: "#ea580c",
          secondaryColor: "#431407",
          fontFamily: "Outfit",
          headlineFont: "Outfit",
          bodyFont: "Geist",
          whatsappNumber: "+919876543216"
        },
        metrics: { totalSales: 620000, totalOrders: 410, rating: 4.9, reviewCount: 520 },
        feedback: {
          productQuality: 4.98,
          deliveryTime: 4.90,
          valueForMoney: 4.93,
          customerSupport: 4.95,
          afterSalesService: 4.94,
          overallScore: 4.94,
          totalReviews: 520,
          positiveFeedbackPercent: 99.4,
          onTimeDeliveryRate: 98.7,
          avgDeliveryDays: "2.1 Days",
          supportResolutionSecs: "< 15s",
          rtoRate: "0.3%",
          verifiedPurchaseCount: 508,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_zaviar_08",
        name: "Zaviar Fine Jewelry",
        slug: "zaviarjewels",
        category: "jewelry",
        categorySlug: "jewelry",
        categoryDisplayName: "💎 Fine Jewelry",
        isPopular: true,
        isTrending: false,
        customDomain: "zaviarjewels.sellerhub.in",
        ownerId: "seller_zaviar_08",
        gstin: "24AABCZ9988P1Z9",
        pan: "AABCZ9988P",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "fine-jewelry-solitaire",
        themeConfig: {
          primaryColor: "#ec4899",
          secondaryColor: "#500724",
          fontFamily: "Playfair Display",
          headlineFont: "Playfair Display",
          bodyFont: "Geist",
          whatsappNumber: "+919876543217"
        },
        metrics: { totalSales: 2890000, totalOrders: 295, rating: 5.0, reviewCount: 740 },
        feedback: {
          productQuality: 4.97,
          deliveryTime: 4.93,
          valueForMoney: 4.96,
          customerSupport: 4.97,
          afterSalesService: 4.98,
          overallScore: 4.96,
          totalReviews: 740,
          positiveFeedbackPercent: 99.5,
          onTimeDeliveryRate: 99.2,
          avgDeliveryDays: "1.6 Days",
          supportResolutionSecs: "< 10s",
          rtoRate: "0.2%",
          verifiedPurchaseCount: 728,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_chola_09",
        name: "Chola Spice Co. & Terroir",
        slug: "cholaspices",
        category: "gourmet",
        categorySlug: "gourmet",
        categoryDisplayName: "☕ Coffee & Gourmet",
        isPopular: false,
        isTrending: false,
        customDomain: "cholaspices.sellerhub.in",
        ownerId: "seller_chola_09",
        gstin: "32AABCC7766Q1Z4",
        pan: "AABCC7766Q",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "gourmet-terroir-spices",
        themeConfig: {
          primaryColor: "#b45309",
          secondaryColor: "#451a03",
          fontFamily: "Space Grotesk",
          headlineFont: "Space Grotesk",
          bodyFont: "Geist",
          whatsappNumber: "+919876543218"
        },
        metrics: { totalSales: 870000, totalOrders: 530, rating: 4.9, reviewCount: 615 },
        feedback: {
          productQuality: 4.96,
          deliveryTime: 4.94,
          valueForMoney: 4.92,
          customerSupport: 4.93,
          afterSalesService: 4.91,
          overallScore: 4.93,
          totalReviews: 615,
          positiveFeedbackPercent: 99.0,
          onTimeDeliveryRate: 99.1,
          avgDeliveryDays: "1.7 Days",
          supportResolutionSecs: "< 13s",
          rtoRate: "0.4%",
          verifiedPurchaseCount: 602,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_vedic_10",
        name: "Vedic Clay & Terracotta Living",
        slug: "vedicclay",
        category: "heritage",
        categorySlug: "heritage",
        categoryDisplayName: "🏺 Heritage & Crafts",
        isPopular: true,
        isTrending: false,
        customDomain: "vedicclay.sellerhub.in",
        ownerId: "seller_vedic_10",
        gstin: "33AABCV3322R1Z7",
        pan: "AABCV3322R",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "royal-jaipur-luxe",
        themeConfig: {
          primaryColor: "#c2410c",
          secondaryColor: "#292524",
          fontFamily: "Outfit",
          headlineFont: "Outfit",
          bodyFont: "Geist",
          whatsappNumber: "+919876543219"
        },
        metrics: { totalSales: 450000, totalOrders: 280, rating: 4.9, reviewCount: 380 },
        feedback: {
          productQuality: 4.94,
          deliveryTime: 4.89,
          valueForMoney: 4.97,
          customerSupport: 4.92,
          afterSalesService: 4.93,
          overallScore: 4.93,
          totalReviews: 380,
          positiveFeedbackPercent: 98.8,
          onTimeDeliveryRate: 98.2,
          avgDeliveryDays: "2.3 Days",
          supportResolutionSecs: "< 17s",
          rtoRate: "0.6%",
          verifiedPurchaseCount: 372,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_dhaba_11",
        name: "Amritsar Heritage Pickles & Papads",
        slug: "amritsarpickles",
        category: "gourmet",
        categorySlug: "gourmet",
        categoryDisplayName: "☕ Coffee & Gourmet",
        isPopular: false,
        isTrending: true,
        customDomain: "amritsarpickles.sellerhub.in",
        ownerId: "seller_dhaba_11",
        gstin: "03AABCD1122S1Z3",
        pan: "AABCD1122S",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "gourmet-terroir-spices",
        themeConfig: {
          primaryColor: "#f59e0b",
          secondaryColor: "#78350f",
          fontFamily: "Space Grotesk",
          headlineFont: "Space Grotesk",
          bodyFont: "Geist",
          whatsappNumber: "+919876543220"
        },
        metrics: { totalSales: 590000, totalOrders: 360, rating: 4.9, reviewCount: 490 },
        feedback: {
          productQuality: 4.95,
          deliveryTime: 4.93,
          valueForMoney: 4.95,
          customerSupport: 4.94,
          afterSalesService: 4.90,
          overallScore: 4.93,
          totalReviews: 490,
          positiveFeedbackPercent: 99.1,
          onTimeDeliveryRate: 99.0,
          avgDeliveryDays: "1.9 Days",
          supportResolutionSecs: "< 14s",
          rtoRate: "0.4%",
          verifiedPurchaseCount: 480,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      },
      {
        id: "store_satva_12",
        name: "Satva Pure Organics & A2 Ghee",
        slug: "satvaorganics",
        category: "wellness",
        categorySlug: "wellness",
        categoryDisplayName: "🌿 Ayurveda & Organics",
        isPopular: true,
        isTrending: true,
        customDomain: "satvaorganics.sellerhub.in",
        ownerId: "seller_satva_12",
        gstin: "24AABCS4455T1Z6",
        pan: "AABCS4455T",
        bankAccountVerified: true,
        status: "ACTIVE",
        themeId: "vedic-ayurveda-botanicals",
        themeConfig: {
          primaryColor: "#16a34a",
          secondaryColor: "#14532d",
          fontFamily: "Outfit",
          headlineFont: "Outfit",
          bodyFont: "Geist",
          whatsappNumber: "+919876543221"
        },
        metrics: { totalSales: 1680000, totalOrders: 540, rating: 5.0, reviewCount: 820 },
        feedback: {
          productQuality: 4.99,
          deliveryTime: 4.95,
          valueForMoney: 4.91,
          customerSupport: 4.96,
          afterSalesService: 4.95,
          overallScore: 4.95,
          totalReviews: 820,
          positiveFeedbackPercent: 99.6,
          onTimeDeliveryRate: 99.5,
          avgDeliveryDays: "1.5 Days",
          supportResolutionSecs: "< 11s",
          rtoRate: "0.2%",
          verifiedPurchaseCount: 810,
          lastCalculatedAt: new Date().toISOString()
        },
        createdAt: new Date().toISOString()
      }
    ];
    this.stores.push(...showcaseStores);

    // 2. Default Product: Royal Peacock Brass Diya
    const defaultProduct: Product = {
      id: "prod_diya_01",
      storeId: defaultStore.id,
      title: "Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku",
      subtitle: "Cast in Solid Pure Brass by Master Artisans of Moradabad & Jaipur | Weight: 1.85 kg",
      description: "Authentic handcrafted traditional Indian Aarti lamp cast in virgin bell metal brass using the centuries-old lost-wax technique. Features intricate peacock engravings, a deep oil reservoir, and an anti-tarnish protective coating.",
      category: "Brass Sculptures & Diyas",
      tags: ["Diwali", "Brassware", "Puja", "Handcrafted", "GI Tagged"],
      hsnCode: "74199990",
      gstRate: 18,
      images: [
        "https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1605007493699-ce65834f8a00?auto=format&fit=crop&w=800&q=80"
      ],
      basePrice: 2499,
      baseMrp: 3999,
      isGiTagged: true,
      isCodAvailable: true,
      rating: 4.9,
      reviewCount: 428,
      variants: [
        {
          id: "var_8in",
          name: "8 Inch (0.95 kg)",
          sku: "DIYA-8-ANTQ",
          price: 1699,
          mrp: 2799,
          weightKg: 0.95,
          stock: 45,
          attributes: { size: "8 Inch", finish: "Antique Brass" }
        },
        {
          id: "var_12in",
          name: "12 Inch (1.85 kg)",
          sku: "DIYA-12-ANTQ",
          price: 2499,
          mrp: 3999,
          weightKg: 1.85,
          stock: 62,
          attributes: { size: "12 Inch", finish: "Antique Brass" }
        },
        {
          id: "var_16in",
          name: "16 Inch (3.20 kg)",
          sku: "DIYA-16-ANTQ",
          price: 3850,
          mrp: 5999,
          weightKg: 3.2,
          stock: 18,
          attributes: { size: "16 Inch", finish: "Antique Brass" }
        }
      ],
      aiMetadata: {
        seoTitle: "Buy Royal Peacock Brass Diya 12 Inch Online India - Authentic GI Tagged",
        seoDescription: "Shop authentic handcrafted Royal Peacock Brass Diya in solid virgin brass. Fast express delivery via Shiprocket, COD available, official GST tax invoice.",
        sentimentSummary: "96% positive sentiment across 428 buyer reviews. Customers praise solid heavy weight, fine peacock detail, and secure packaging.",
        generatedAt: new Date().toISOString()
      },
      createdAt: new Date().toISOString()
    };
    // Seed all 18 artisan products for ArtisanCrafts
    this.products.push(...artisanStoreProductsSeed);

    // Products for All 11 Additional Registered Stores
    const additionalProducts: Product[] = [
      {
        id: "prod_apex_01",
        storeId: "store_apex_02",
        title: "Apex Carbon Propulsion Alpha Runner - Midnight Volt",
        subtitle: "Full-Length 3K Curved Carbon Fiber Plate with Dual Density NitroFoam",
        description: "Engineered for elite marathoners and street drops. Features engineered jacquard mesh, sub-185g race weight, and high-traction Bharat grip outsole.",
        category: "Performance Footwear",
        tags: ["Running", "Carbon Plated", "Marathon", "Streetwear"],
        hsnCode: "64041190",
        gstRate: 18,
        images: [
          "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 12499,
        baseMrp: 18999,
        isGiTagged: false,
        isCodAvailable: true,
        rating: 4.9,
        reviewCount: 1420,
        variants: [
          { id: "var_apex_uk8", name: "UK 8 / EU 42", sku: "APEX-RUN-UK8", price: 12499, mrp: 18999, weightKg: 0.38, stock: 35, attributes: { size: "UK 8", color: "Volt Red" } },
          { id: "var_apex_uk9", name: "UK 9 / EU 43", sku: "APEX-RUN-UK9", price: 12499, mrp: 18999, weightKg: 0.40, stock: 50, attributes: { size: "UK 9", color: "Volt Red" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_lumina_01",
        storeId: "store_lumina_03",
        title: "Lumina S-1 Titanium Spatial Headphones (Lossless 192kHz)",
        subtitle: "40mm Beryllium-Coated Drivers with Active Spatial Acoustic Vitrine Matrix",
        description: "Studio-grade lossless spatial headphones with active noise cancellation, handcrafted memory foam lambskin pads, and aircraft-grade aluminum chassis.",
        category: "Studio Acoustics & Hi-Fi",
        tags: ["Spatial Audio", "Lossless", "Audiophile", "Hi-Res"],
        hsnCode: "85183000",
        gstRate: 18,
        images: [
          "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 22999,
        baseMrp: 29999,
        isGiTagged: false,
        isCodAvailable: true,
        rating: 5.0,
        reviewCount: 912,
        variants: [
          { id: "var_lum_obsidian", name: "Obsidian Black", sku: "LUM-S1-OBS", price: 22999, mrp: 29999, weightKg: 0.32, stock: 28, attributes: { color: "Obsidian Black" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_botanica_01",
        storeId: "store_botanica_04",
        title: "24k Gold Saffron Kumkumadi Miraculous Elixir (30ml)",
        subtitle: "Farm-to-Face Pure Kashmiri Mongra Saffron & 26 Ayurvedic Botanicals",
        description: "Formulated in authentic taila-paka vidhi. Cold-pressed virgin sesame oil infused with Grade-A Kashmiri saffron, Indian sandalwood, and lotus stamens for radiant skin glow.",
        category: "Ayurveda Wellness",
        tags: ["Ayurveda", "Kumkumadi", "Organic", "Cruelty Free"],
        hsnCode: "33049910",
        gstRate: 18,
        images: [
          "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 1899,
        baseMrp: 2499,
        isGiTagged: true,
        isCodAvailable: true,
        rating: 4.9,
        reviewCount: 650,
        variants: [
          { id: "var_bot_30ml", name: "30 ml Glass Dropper", sku: "BOT-KUM-30", price: 1899, mrp: 2499, weightKg: 0.12, stock: 85, attributes: { volume: "30ml" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_coffee_01",
        storeId: "store_coffee_05",
        title: "Chikmagalur Estate Reserve Arabica Beans (500g)",
        subtitle: "Single-Origin 100% Arabica, Shade-Grown at 4,200ft, Medium Dark Roast",
        description: "Notes of roasted almond, bittersweet cocoa, and caramelized orange peel. Roasted fresh-to-order with nitrogen-sealed one-way degassing valve bags.",
        category: "Specialty Coffee",
        tags: ["Coffee", "Arabica", "Single Origin", "Roast to Order"],
        hsnCode: "09012190",
        gstRate: 5,
        images: [
          "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 650,
        baseMrp: 850,
        isGiTagged: true,
        isCodAvailable: true,
        rating: 4.9,
        reviewCount: 880,
        variants: [
          { id: "var_cof_whole", name: "Whole Beans 500g", sku: "COF-CHK-WHL", price: 650, mrp: 850, weightKg: 0.52, stock: 120, attributes: { grind: "Whole Bean" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_kashi_01",
        storeId: "store_kashi_06",
        title: "Antique Gold Zari Pure Katan Silk Saree - Royal Crimson",
        subtitle: "Authentic Varanasi Master Karigar Handloom | Silk Mark & GI Tag Certified",
        description: "Handcrafted pure mulberry silk with real gold zari floral kadwa bootis across the body, grand pallu, and matching unstitched blouse piece. Woven over 28 continuous days.",
        category: "Heritage Handloom",
        tags: ["Banarasi", "Silk Mark", "Handloom", "Wedding"],
        hsnCode: "50072010",
        gstRate: 5,
        images: [
          "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 24500,
        baseMrp: 35000,
        isGiTagged: true,
        isCodAvailable: false,
        rating: 5.0,
        reviewCount: 310,
        variants: [
          { id: "var_kashi_crimson", name: "Royal Crimson Red", sku: "KSH-KTN-RED", price: 24500, mrp: 35000, weightKg: 0.85, stock: 12, attributes: { color: "Crimson Red" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_honey_01",
        storeId: "store_himalayan_07",
        title: "Wild High-Altitude Himalayan Forest Honey (500g)",
        subtitle: "Unheated, Unpasteurized Monofloral Raw Honey harvested at 8,500+ Feet",
        description: "Pristine wild forest honey collected from high-altitude Apis Laboriosa hives in Himachal valleys. Naturally rich in active bee pollen, enzymes, and antioxidants.",
        category: "Superfoods & Honey",
        tags: ["Honey", "Raw", "Himalayan", "Wild Forest"],
        hsnCode: "04090000",
        gstRate: 5,
        images: [
          "https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 899,
        baseMrp: 1299,
        isGiTagged: false,
        isCodAvailable: true,
        rating: 4.9,
        reviewCount: 520,
        variants: [
          { id: "var_hny_500g", name: "500g Glass Jar", sku: "HNY-WLD-500", price: 899, mrp: 1299, weightKg: 0.65, stock: 80, attributes: { size: "500g" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_zaviar_01",
        storeId: "store_zaviar_08",
        title: "2-Carat VVS1 Moissanite 925 Sterling Solitaire Ring",
        subtitle: "GRA Certified Hearts & Arrows Cut, Rhodium Plated Solid 925 Silver",
        description: "Brilliant 8.0mm ideal-cut moissanite stone possessing more optical fire than diamond. Comes with individual GRA certificate, card of authenticity, and luxury LED box.",
        category: "Fine Jewelry",
        tags: ["Moissanite", "Solitaire", "GRA Certified", "Silver"],
        hsnCode: "71131120",
        gstRate: 3,
        images: [
          "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 7899,
        baseMrp: 12500,
        isGiTagged: false,
        isCodAvailable: true,
        rating: 5.0,
        reviewCount: 740,
        variants: [
          { id: "var_zav_size7", name: "Size 7 (14mm)", sku: "ZAV-SLT-SZ7", price: 7899, mrp: 12500, weightKg: 0.08, stock: 25, attributes: { ringSize: "US 7" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_chola_01",
        storeId: "store_chola_09",
        title: "Tellicherry Bold TGSEB Extra-Large Peppercorns (250g)",
        subtitle: "Single-Estate Malabar Coast Whole Black Pepper, 4.75mm+ Berry Diameter",
        description: "The gold standard of world pepper. Hand-harvested when vine-ripened, sun-dried on bamboo mats in Wayanad highlands, delivering deep resinous warmth and citrus notes.",
        category: "Single-Origin Spices",
        tags: ["Spices", "Tellicherry", "Black Pepper", "GI Origin"],
        hsnCode: "09041110",
        gstRate: 5,
        images: [
          "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 550,
        baseMrp: 750,
        isGiTagged: true,
        isCodAvailable: true,
        rating: 4.9,
        reviewCount: 615,
        variants: [
          { id: "var_cho_250g", name: "250g Vacuum Tin", sku: "CHO-PEP-250", price: 550, mrp: 750, weightKg: 0.30, stock: 150, attributes: { weight: "250g" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_clay_01",
        storeId: "store_vedic_10",
        title: "Deep Earthen Handi with Steam Lid 3L (Lead-Free Terracotta)",
        subtitle: "Wheel-Thrown Natural Thanjavur Clay, Pre-Seasoned with Organic Rice Starch",
        description: "100% alkaline and porous earthen pot that naturally circulates heat and neutralizes acidity in slow-cooked dals, curries, and biryanis. No glazes or chemicals.",
        category: "Earthen Cookware",
        tags: ["Clay", "Terracotta", "Handmade", "Healthy Cooking"],
        hsnCode: "69120010",
        gstRate: 12,
        images: [
          "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 899,
        baseMrp: 1499,
        isGiTagged: false,
        isCodAvailable: true,
        rating: 4.9,
        reviewCount: 380,
        variants: [
          { id: "var_cly_3l", name: "3 Litre Handi", sku: "CLY-HND-3L", price: 899, mrp: 1499, weightKg: 1.6, stock: 40, attributes: { capacity: "3L" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_pickle_01",
        storeId: "store_dhaba_11",
        title: "Sun-Cured Ramkela Mustard Mango Avakaya (1kg Stone Jar)",
        subtitle: "Traditional Amritsari Recipe with Cold-Pressed Mustard Oil & Fenugreek",
        description: "Prepared from firm sour Ramkela mangoes, sun-ripened on open Punjabi terraces over 21 days. Immersed in pure kachi ghani mustard oil with hand-pounded spices.",
        category: "Artisanal Foods",
        tags: ["Pickle", "Mango", "Amritsari", "Sun-Cured"],
        hsnCode: "20019000",
        gstRate: 12,
        images: [
          "https://images.unsplash.com/photo-1589135233689-d58674d75d31?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 499,
        baseMrp: 699,
        isGiTagged: false,
        isCodAvailable: true,
        rating: 4.9,
        reviewCount: 490,
        variants: [
          { id: "var_pck_1kg", name: "1kg Ceramic Jar", sku: "PCK-MNG-1KG", price: 499, mrp: 699, weightKg: 1.2, stock: 110, attributes: { netWeight: "1kg" } }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: "prod_ghee_01",
        storeId: "store_satva_12",
        title: "Vedic Bilona Churned Gir Cow A2 Cultured Ghee (1 Litre Glass Jar)",
        subtitle: "Handcrafted from Whole Curd of Free-Grazing Desi Gir Cows in Saurashtra",
        description: "Prepared via ancient 5-stage Bilona process: whole grass-fed A2 milk is curdled, churned with wooden bilona in clockwise & anticlockwise motion, and gently simmered on dung fire.",
        category: "Organic Dairy",
        tags: ["A2 Ghee", "Bilona", "Gir Cow", "FSSAI Organic"],
        hsnCode: "04059020",
        gstRate: 12,
        images: [
          "https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=800&q=80"
        ],
        basePrice: 2199,
        baseMrp: 2899,
        isGiTagged: false,
        isCodAvailable: true,
        rating: 5.0,
        reviewCount: 820,
        variants: [
          { id: "var_ghe_1l", name: "1000ml Glass Jar", sku: "GHE-A2-1L", price: 2199, mrp: 2899, weightKg: 1.25, stock: 140, attributes: { volume: "1000ml" } }
        ],
        createdAt: new Date().toISOString()
      }
    ];
    this.products.push(...additionalProducts);

    // 3. Default Social Leads
    this.leads.push(
      {
        id: "lead_wa_01",
        storeId: defaultStore.id,
        channel: "WHATSAPP",
        customerName: "Priya Ananya",
        customerPhone: "+919876543211",
        query: "Wants customized Brass Diya set 10pcs for Diwali celebration",
        intent: "HIGH",
        score: 96,
        status: "NEW",
        assignedAgent: "Lead Agent",
        tags: ["High Intent", "Diwali Bulk"],
        createdAt: new Date(Date.now() - 4 * 60 * 1000).toISOString()
      },
      {
        id: "lead_ig_01",
        storeId: defaultStore.id,
        channel: "INSTAGRAM",
        customerName: "Vikram Mehta",
        customerHandle: "@vikram_mumbai",
        query: "Inquired about Kashmiri Silk Saree bulk pricing for boutique in Bangalore",
        intent: "BULK_B2B",
        score: 89,
        status: "NEW",
        assignedAgent: "Social Media Agent",
        tags: ["Bulk Order", "Silk"],
        createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString()
      },
      {
        id: "lead_fb_01",
        storeId: defaultStore.id,
        channel: "FACEBOOK",
        customerName: "Sunita Rao",
        customerPhone: "+919812345678",
        query: "Submitted bridal jewelry form for temple necklace set",
        intent: "MEDIUM",
        score: 74,
        status: "CONTACTED",
        assignedAgent: "Lead Agent",
        tags: ["Catalog Sent"],
        createdAt: new Date(Date.now() - 42 * 60 * 1000).toISOString()
      },
      {
        id: "lead_li_01",
        storeId: defaultStore.id,
        channel: "LINKEDIN",
        customerName: "Rajesh Verma",
        customerHandle: "in/rajesh-verma-corp",
        query: "Corporate gifting inquiry for 50 terracotta pots with company logo etching",
        intent: "BULK_B2B",
        score: 92,
        status: "NEW",
        assignedAgent: "Social Media Agent",
        tags: ["B2B Inquiry", "Corporate Gifting"],
        createdAt: new Date(Date.now() - 65 * 60 * 1000).toISOString()
      }
    );

    // 4. Default Orders
    this.orders.push({
      id: "ord_101",
      orderNumber: "ODR-2024-8841",
      storeId: defaultStore.id,
      customer: {
        name: "Aarav Deshmukh",
        phone: "+919822011223",
        email: "aarav@gmail.com",
        address: "Flat 402, Lotus Towers, Andheri West",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400053"
      },
      items: [
        {
          productId: defaultProduct.id,
          variantId: "var_12in",
          title: "Royal Peacock Brass Diya (12 Inch)",
          quantity: 1,
          unitPrice: 2499,
          gstAmount: 381.2,
          totalPrice: 2499
        }
      ],
      subtotal: 2499,
      discount: 0,
      shippingFee: 0,
      taxAmount: 381.2,
      totalAmount: 2499,
      paymentMethod: "UPI",
      paymentStatus: "PAID",
      orderStatus: "PROCESSING",
      fraudScore: {
        score: 12,
        reasons: ["Verified UPI payment", "Legitimate phone number"],
        isApproved: true
      },
      logistics: {
        carrier: "BlueDart Air",
        awbNumber: "BD992817462",
        trackingUrl: "https://shiprocket.co/tracking/BD992817462",
        estimatedDelivery: "2 Days",
        status: "Dispatch Ready"
      },
      gstInvoice: {
        invoiceNumber: "INV-2024-8841",
        irn: "98a123fbc09d8e411b0024921938fa",
        cgst: 190.6,
        sgst: 190.6,
        igst: 0,
        generatedAt: new Date().toISOString()
      },
      createdAt: new Date().toISOString()
    });

    // 5. Default 12 Agent Configs (Universal Defaults + Local ArtisanCrafts)
    const agentNames = [
      { name: "ProductAgent", label: "Product Agent (Catalog & Vernacular SEO)", model: "gemini-1.5-flash" },
      { name: "OrderAgent", label: "Order & Fraud Agent (COD & RTO Check)", model: "gemini-1.5-pro" },
      { name: "LogisticsAgent", label: "Logistics & Tracking Agent (Shiprocket SLA)", model: "gemini-1.5-flash" },
      { name: "SocialMediaAgent", label: "Social Media & Inbound Leads Agent", model: "gemini-1.5-flash" },
      { name: "MarketingAgent", label: "Marketing & Festive Campaigns Agent", model: "gemini-1.5-pro" },
      { name: "SupportAgent", label: "Support & Warranty Agent (24/7 RAG Bot)", model: "gemini-1.5-flash" },
      { name: "UserBehaviorAgent", label: "User Behaviour & Recommender Agent", model: "gemini-1.5-flash" },
      { name: "FinanceAgent", label: "Finance & GST Agent (IRN Invoices & Escrow)", model: "gemini-1.5-pro" },
      { name: "NotificationAgent", label: "Email, SMS & WhatsApp Dispatcher Agent", model: "gemini-1.5-flash" },
      { name: "CartAgent", label: "Cart Recovery Agent (WhatsApp & SMS)", model: "gemini-1.5-flash" },
      { name: "OfferAgent", label: "Offer, Promo & Affiliate Agent", model: "gemini-1.5-pro" },
      { name: "ReviewAgent", label: "Review & Sentiment Moderation Agent", model: "gemini-1.5-pro" }
    ];

    for (const ag of agentNames) {
      this.agentConfigs.push({
        agentName: ag.name,
        displayName: ag.label,
        scope: "LOCAL",
        storeId: defaultStore.id,
        enabled: true,
        model: ag.model as any,
        temperature: 0.2,
        rules: {
          autoApprove: true,
          alertThreshold: 80,
          language: "Hinglish"
        },
        telemetry: {
          invocationsToday: Math.floor(Math.random() * 50) + 10,
          successRate: 98.4,
          lastExecutedAt: new Date().toISOString()
        }
      });
    }

    // 6. Default Reviews
    this.reviews.push({
      id: "rev_01",
      storeId: defaultStore.id,
      productId: defaultProduct.id,
      customerName: "Kavita Sundaram",
      customerCity: "Bengaluru",
      rating: 5,
      comment: "Arrived in 2 days via Delhivery in bulletproof thermocol packaging. The peacock detail is magnificent, truly solid heavy brass!",
      sentiment: "POSITIVE",
      sentimentScore: 0.98,
      verifiedPurchase: true,
      isApproved: true,
      createdAt: new Date().toISOString()
    });

    // 7. Default Coupon
    this.coupons.push({
      code: "DIWALI30",
      storeId: defaultStore.id,
      discountType: "PERCENTAGE",
      discountValue: 30,
      minOrderValue: 999,
      maxDiscount: 1500,
      validTill: "2026-11-15T00:00:00Z",
      usedCount: 84
    });
  }

  public seedOrdersFleet(): boolean {
    const defaultStoreId = 'store_artisan_01';
    const existing = this.orders.filter(o => o.storeId === defaultStoreId);
    if (existing.length >= 20 && existing.some(o => o.orderStatus === "CANCELLED")) return false;

    console.log('[Database] Seeding 18 high-velocity orders for ' + defaultStoreId + ' across 6 regions...');
    const ordersToSeed = [
      {
        "id": "ord_101",
        "orderNumber": "ODR-2024-8841",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "WEST",
        "customer": {
          "name": "Aarav Deshmukh",
          "phone": "+919822011223",
          "email": "aarav@gmail.com",
          "address": "Flat 402, Lotus Towers, Andheri West",
          "city": "Mumbai",
          "state": "Maharashtra",
          "region": "WEST",
          "pincode": "400053"
        },
        "items": [
          {
            "productId": "prod_brass_diya",
            "title": "Royal Peacock Brass Diya (12 Inch)",
            "quantity": 1,
            "unitPrice": 2499,
            "gstAmount": 381.2,
            "totalPrice": 2499
          }
        ],
        "subtotal": 2499,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 381.2,
        "totalAmount": 2499,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "PROCESSING",
        "fraudScore": {
          "score": 12,
          "reasons": [
            "Verified UPI payment",
            "Legitimate phone number"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD992817462",
          "trackingUrl": "https://shiprocket.co/tracking/BD992817462",
          "estimatedDelivery": "2 Days",
          "status": "Ready for Pickup",
          "currentLocation": "Jaipur Fulfillment Hub",
          "weightKg": 0.85,
          "zone": "Metro",
          "shippingRate": 68,
          "slaAdherence": "URGENT_PICKUP",
          "trackingTimeline": [
            {
              "status": "CONFIRMED",
              "title": "Order Confirmed",
              "location": "Jaipur Hub",
              "timestamp": "2026-10-31T07:30:00.000Z",
              "note": "Payment verified via Razorpay UPI"
            },
            {
              "status": "PACKED",
              "title": "Quality Audited & Packed",
              "location": "Jaipur Warehouse B-12",
              "timestamp": "2026-10-31T08:30:00.000Z",
              "note": "Weight: 0.85kg volumetric verified"
            },
            {
              "status": "AWB_GENERATED",
              "title": "Air Waybill Generated",
              "location": "Shiprocket Dispatch Node",
              "timestamp": "2026-10-31T09:15:00.000Z",
              "note": "BlueDart Air flight routing reserved"
            }
          ]
        },
        "gstInvoice": {
          "invoiceNumber": "INV-2024-8841",
          "irn": "98a123fbc09d8e411b0024921938fa",
          "cgst": 190.6,
          "sgst": 190.6,
          "igst": 0,
          "generatedAt": "2026-10-31T09:15:00.000Z"
        },
        "createdAt": "2026-10-31T07:30:00.000Z"
      },
      {
        "id": "ord_102",
        "orderNumber": "ODR-2024-8842",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "WEST",
        "customer": {
          "name": "Sneha Kulkarni",
          "phone": "+919871122334",
          "email": "sneha.kulkarni@outlook.com",
          "address": "B-704, Rohan Mithila, Viman Nagar",
          "city": "Pune",
          "state": "Maharashtra",
          "region": "WEST",
          "pincode": "411014"
        },
        "items": [
          {
            "productId": "prod_kashi_saree",
            "title": "Kashi Pure Katan Silk Handloom Saree (Crimson Red)",
            "quantity": 1,
            "unitPrice": 24500,
            "gstAmount": 1166.6,
            "totalPrice": 24500
          }
        ],
        "subtotal": 24500,
        "discount": 500,
        "shippingFee": 0,
        "taxAmount": 1166.6,
        "totalAmount": 24000,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "SHIPPED",
        "fraudScore": {
          "score": 8,
          "reasons": [
            "Repeat premium customer",
            "UPI verified ID"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Delhivery Express",
          "carrierCode": "DELHIVERY",
          "awbNumber": "DEL339182741",
          "trackingUrl": "https://shiprocket.co/tracking/DEL339182741",
          "estimatedDelivery": "Tomorrow 2 PM",
          "status": "In Transit",
          "currentLocation": "Pune Central Sort Facility",
          "weightKg": 0.95,
          "zone": "Zone A",
          "shippingRate": 48,
          "slaAdherence": "ON_TIME",
          "trackingTimeline": [
            {
              "status": "CONFIRMED",
              "title": "Order Verified",
              "location": "Jaipur Hub",
              "timestamp": "2026-10-30T10:00:00.000Z"
            },
            {
              "status": "DISPATCHED",
              "title": "Departed Origin Hub",
              "location": "Jaipur Sort Center",
              "timestamp": "2026-10-30T15:00:00.000Z"
            },
            {
              "status": "IN_TRANSIT",
              "title": "Arrived at Transit Hub",
              "location": "Pune Central Sort Facility",
              "timestamp": "2026-10-31T04:00:00.000Z",
              "note": "Sorted for morning delivery run"
            }
          ]
        },
        "gstInvoice": {
          "invoiceNumber": "INV-2024-8842",
          "irn": "12b456fbc09d8e411b0024921938fa",
          "cgst": 583.3,
          "sgst": 583.3,
          "igst": 0,
          "generatedAt": "2026-10-30T10:30:00.000Z"
        },
        "createdAt": "2026-10-30T10:00:00.000Z"
      },
      {
        "id": "ord_103",
        "orderNumber": "ODR-2024-8843",
        "storeId": "store_artisan_01",
        "channel": "ONDC",
        "region": "SOUTH",
        "customer": {
          "name": "Rajesh Nair",
          "phone": "+919845122910",
          "email": "rajesh.nair@corp.com",
          "address": "42, 12th Main Road, Indiranagar",
          "city": "Bengaluru",
          "state": "Karnataka",
          "region": "SOUTH",
          "pincode": "560038"
        },
        "items": [
          {
            "productId": "prod_terracotta",
            "title": "Handcrafted Terracotta Dinner Set (16 Pcs)",
            "quantity": 1,
            "unitPrice": 4850,
            "gstAmount": 582,
            "totalPrice": 4850
          }
        ],
        "subtotal": 4850,
        "discount": 0,
        "shippingFee": 150,
        "taxAmount": 582,
        "totalAmount": 5000,
        "paymentMethod": "COD",
        "paymentStatus": "PENDING",
        "orderStatus": "OUT_FOR_DELIVERY",
        "fraudScore": {
          "score": 18,
          "reasons": [
            "ONDC Network verified buyer",
            "COD IVR confirmed"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Shadowfax Hyperlocal",
          "carrierCode": "SHADOWFAX",
          "awbNumber": "SFX881290334",
          "trackingUrl": "https://shiprocket.co/tracking/SFX881290334",
          "estimatedDelivery": "Today by 5:30 PM",
          "status": "Out for Delivery",
          "currentLocation": "Bengaluru Indiranagar Station",
          "weightKg": 2.4,
          "zone": "Metro",
          "shippingRate": 62,
          "slaAdherence": "ON_TIME",
          "driverName": "Santosh Gowda",
          "driverPhone": "+91 98451 90812",
          "trackingTimeline": [
            {
              "status": "CONFIRMED",
              "title": "ONDC Order Broadcast Received",
              "location": "Jaipur Hub",
              "timestamp": "2026-10-31T08:00:00.000Z"
            },
            {
              "status": "DISPATCHED",
              "title": "Handed to Air Linehaul",
              "location": "Delhi Airport Hub",
              "timestamp": "2026-10-31T10:30:00.000Z"
            },
            {
              "status": "OUT_FOR_DELIVERY",
              "title": "Out for Delivery with Courier Rider",
              "location": "Indiranagar Local Station",
              "timestamp": "2026-10-31T12:58:00.000Z",
              "note": "Delivery Executive: Santosh Gowda (+91 98451 90812)"
            }
          ]
        },
        "createdAt": "2026-10-31T08:00:00.000Z"
      },
      {
        "id": "ord_104",
        "orderNumber": "ODR-2024-8844",
        "storeId": "store_artisan_01",
        "channel": "WHATSAPP",
        "region": "EAST",
        "customer": {
          "name": "Ananya Sen",
          "phone": "+919830044556",
          "email": "ananya.sen@kolkata.org",
          "address": "77 Ballygunge Circular Road, 3rd Floor",
          "city": "Kolkata",
          "state": "West Bengal",
          "region": "EAST",
          "pincode": "700019"
        },
        "items": [
          {
            "productId": "prod_sandalwood",
            "title": "Mysore Sandalwood Carved Elephant Figurine (6 Inch)",
            "quantity": 1,
            "unitPrice": 3200,
            "gstAmount": 384,
            "totalPrice": 3200
          }
        ],
        "subtotal": 3200,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 384,
        "totalAmount": 3200,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "DELIVERED",
        "fraudScore": {
          "score": 6,
          "reasons": [
            "WhatsApp chatbot authenticated",
            "Instant UPI txn"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD448192039",
          "trackingUrl": "https://shiprocket.co/tracking/BD448192039",
          "estimatedDelivery": "Delivered in 1.4 Days",
          "status": "Delivered",
          "currentLocation": "Kolkata Ballygunge Delivery Unit",
          "weightKg": 0.45,
          "zone": "Zone B",
          "shippingRate": 64,
          "slaAdherence": "ON_TIME",
          "deliveredAt": "2026-10-30T16:22:00.000Z",
          "trackingTimeline": [
            {
              "status": "PICKED_UP",
              "title": "Picked up from Artisan Workshop",
              "location": "Jaipur Hub",
              "timestamp": "2026-10-29T11:00:00.000Z"
            },
            {
              "status": "IN_TRANSIT",
              "title": "Airport Linehaul Transfer",
              "location": "Kolkata Airport Cargo Hub",
              "timestamp": "2026-10-30T06:00:00.000Z"
            },
            {
              "status": "DELIVERED",
              "title": "Successfully Delivered to Customer",
              "location": "Kolkata Consignee Address",
              "timestamp": "2026-10-30T16:22:00.000Z",
              "note": "Signed by: Ananya Sen (OTP: 8841)"
            }
          ]
        },
        "createdAt": "2026-10-29T10:30:00.000Z"
      },
      {
        "id": "ord_105",
        "orderNumber": "ODR-2024-8845",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "NORTH",
        "customer": {
          "name": "Mohit Aggarwal",
          "phone": "+919818833445",
          "email": "mohit.agg@techfirm.in",
          "address": "Villa 14, DLF Phase 1, Sector 26",
          "city": "Gurugram",
          "state": "Haryana",
          "region": "NORTH",
          "pincode": "122002"
        },
        "items": [
          {
            "productId": "prod_zari_shawl",
            "title": "Banarasi Zari Silk Dupatta & Brocade Shawl",
            "quantity": 1,
            "unitPrice": 6700,
            "gstAmount": 804,
            "totalPrice": 6700
          }
        ],
        "subtotal": 6700,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 804,
        "totalAmount": 6700,
        "paymentMethod": "COD",
        "paymentStatus": "PENDING",
        "orderStatus": "NDR_PENDING",
        "fraudScore": {
          "score": 32,
          "reasons": [
            "COD order",
            "First-time buyer"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Xpressbees",
          "carrierCode": "XPRESSBEES",
          "awbNumber": "XPB771920381",
          "trackingUrl": "https://shiprocket.co/tracking/XPB771920381",
          "estimatedDelivery": "Pending Re-attempt",
          "status": "NDR: Delivery Attempt Failed",
          "currentLocation": "Gurugram Sector 26 Hub",
          "weightKg": 0.65,
          "zone": "Metro",
          "shippingRate": 42,
          "slaAdherence": "DELAYED",
          "trackingTimeline": [
            {
              "status": "OUT_FOR_DELIVERY",
              "title": "Out for Delivery",
              "location": "Gurugram Delivery Unit",
              "timestamp": "2026-10-31T09:00:00.000Z"
            },
            {
              "status": "NDR_RAISED",
              "title": "Delivery Failed - Consignee Unavailable",
              "location": "Consignee Gate",
              "timestamp": "2026-10-31T11:30:00.000Z",
              "note": "Door locked. Auto-WhatsApp verification triggered."
            }
          ],
          "ndrDetails": {
            "reason": "Consignee unavailable at address (Door locked)",
            "reportedAt": "2026-10-31T11:30:00.000Z",
            "attemptsCount": 1,
            "actionStatus": "PENDING_SELLER_ACTION",
            "nextAttemptDate": "2026-11-01T10:00:00.000Z"
          }
        },
        "createdAt": "2026-10-31T06:00:00.000Z"
      },
      {
        "id": "ord_106",
        "orderNumber": "ODR-2024-8846",
        "storeId": "store_artisan_01",
        "channel": "INSTAGRAM",
        "region": "NORTH",
        "customer": {
          "name": "Vikramaditya Verma",
          "phone": "+919415011992",
          "email": "vikram.verma@lawfirm.in",
          "address": "4/18 Gomti Nagar, Near Manoj Pandey Chauraha",
          "city": "Lucknow",
          "state": "Uttar Pradesh",
          "region": "NORTH",
          "pincode": "226010"
        },
        "items": [
          {
            "productId": "prod_dhokra_art",
            "title": "Brass Dhokra Tribal Art Wall Frame",
            "quantity": 1,
            "unitPrice": 5400,
            "gstAmount": 648,
            "totalPrice": 5400
          }
        ],
        "subtotal": 5400,
        "discount": 200,
        "shippingFee": 0,
        "taxAmount": 648,
        "totalAmount": 5200,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "PROCESSING",
        "fraudScore": {
          "score": 10,
          "reasons": [
            "Instagram D2C verified",
            "UPI payment confirmed"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Delhivery Express",
          "carrierCode": "DELHIVERY",
          "awbNumber": "DEL901827462",
          "trackingUrl": "https://shiprocket.co/tracking/DEL901827462",
          "estimatedDelivery": "2 Days",
          "status": "Ready for Pickup",
          "currentLocation": "Jaipur Fulfillment Hub",
          "weightKg": 1.1,
          "zone": "Zone A",
          "shippingRate": 46,
          "slaAdherence": "ON_TIME",
          "trackingTimeline": [
            {
              "status": "PACKED",
              "title": "Packaged & Manifested",
              "location": "Jaipur Hub",
              "timestamp": "2026-10-28T14:00:00.000Z",
              "note": "Manifest #MNF-9921 generated"
            }
          ]
        },
        "createdAt": "2026-10-28T10:30:00.000Z"
      },
      {
        "id": "ord_107",
        "orderNumber": "ODR-2024-8847",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "SOUTH",
        "customer": {
          "name": "Meera Nambiar",
          "phone": "+919447012345",
          "email": "meera.nambiar@kerala.org",
          "address": "18 Panampilly Nagar Main Road",
          "city": "Kochi",
          "state": "Kerala",
          "region": "SOUTH",
          "pincode": "682036"
        },
        "items": [
          {
            "productId": "prod_teak_coasters",
            "title": "Nilambur Teakwood Hand-carved Coaster Set (6 Pcs)",
            "quantity": 1,
            "unitPrice": 1850,
            "gstAmount": 222,
            "totalPrice": 1850
          }
        ],
        "subtotal": 1850,
        "discount": 0,
        "shippingFee": 100,
        "taxAmount": 222,
        "totalAmount": 1950,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "SHIPPED",
        "fraudScore": {
          "score": 14,
          "reasons": [
            "Direct Storefront buyer",
            "Verified UPI"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "DTDC Express",
          "carrierCode": "DTDC",
          "awbNumber": "DTD882910293",
          "trackingUrl": "https://shiprocket.co/tracking/DTD882910293",
          "estimatedDelivery": "Tomorrow 4 PM",
          "status": "In Transit",
          "currentLocation": "Ernakulam Express Hub",
          "weightKg": 0.5,
          "zone": "Zone B",
          "shippingRate": 52,
          "slaAdherence": "ON_TIME"
        },
        "createdAt": "2026-10-27T12:00:00.000Z"
      },
      {
        "id": "ord_108",
        "orderNumber": "ODR-2024-8848",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "NORTH",
        "customer": {
          "name": "Harpreet Singh",
          "phone": "+919814099881",
          "email": "harpreet.s@punjab.in",
          "address": "72 Model Town Extension",
          "city": "Ludhiana",
          "state": "Punjab",
          "region": "NORTH",
          "pincode": "141002"
        },
        "items": [
          {
            "productId": "prod_phulkari_stole",
            "title": "Phulkari Hand-Embroidered Silk Stole",
            "quantity": 1,
            "unitPrice": 3950,
            "gstAmount": 474,
            "totalPrice": 3950
          }
        ],
        "subtotal": 3950,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 474,
        "totalAmount": 3950,
        "paymentMethod": "COD",
        "paymentStatus": "PAID",
        "orderStatus": "DELIVERED",
        "fraudScore": {
          "score": 16,
          "reasons": [
            "OTP Doorstep Verified"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD992844102",
          "trackingUrl": "https://shiprocket.co/tracking/BD992844102",
          "estimatedDelivery": "Delivered in 1.2 Days",
          "status": "Delivered",
          "currentLocation": "Ludhiana Model Town Unit",
          "weightKg": 0.4,
          "zone": "Zone A",
          "shippingRate": 66,
          "slaAdherence": "ON_TIME",
          "deliveredAt": "2026-10-27T14:10:00.000Z"
        },
        "createdAt": "2026-10-26T15:40:00.000Z"
      },
      {
        "id": "ord_109",
        "orderNumber": "ODR-2024-8849",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "NORTH",
        "customer": {
          "name": "Rohini Chhabra",
          "phone": "+919876044321",
          "email": "rohini.c@chandigarh.org",
          "address": "House 512, Sector 18-B",
          "city": "Chandigarh",
          "state": "Chandigarh",
          "region": "NORTH",
          "pincode": "160018"
        },
        "items": [
          {
            "productId": "prod_mirrorwork_art",
            "title": "Kutch Embroidered Mirrorwork Wall Hanging",
            "quantity": 1,
            "unitPrice": 4100,
            "gstAmount": 492,
            "totalPrice": 4100
          }
        ],
        "subtotal": 4100,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 492,
        "totalAmount": 4100,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "SHIPPED",
        "fraudScore": {
          "score": 11,
          "reasons": [
            "Fast UPI confirmation"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Delhivery Express",
          "carrierCode": "DELHIVERY",
          "awbNumber": "DEL449182374",
          "trackingUrl": "https://shiprocket.co/tracking/DEL449182374",
          "estimatedDelivery": "Tomorrow 11 AM",
          "status": "In Transit",
          "currentLocation": "Ambala Northern Linehaul Hub",
          "weightKg": 0.8,
          "zone": "Zone A",
          "shippingRate": 44,
          "slaAdherence": "ON_TIME"
        },
        "createdAt": "2026-10-25T11:20:00.000Z"
      },
      {
        "id": "ord_110",
        "orderNumber": "ODR-2024-8850",
        "storeId": "store_artisan_01",
        "channel": "ONDC",
        "region": "NORTH_EAST",
        "customer": {
          "name": "Deepanker Roy",
          "phone": "+919864011223",
          "email": "deepanker.roy@assam.gov.in",
          "address": "B-12 Zoo Road, Tiniali, Near State Bank",
          "city": "Guwahati",
          "state": "Assam",
          "region": "NORTH_EAST",
          "pincode": "781024"
        },
        "items": [
          {
            "productId": "prod_muga_silk",
            "title": "Authentic Assam Muga Golden Silk Stole",
            "quantity": 1,
            "unitPrice": 7800,
            "gstAmount": 936,
            "totalPrice": 7800
          }
        ],
        "subtotal": 7800,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 936,
        "totalAmount": 7800,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "NDR_PENDING",
        "fraudScore": {
          "score": 15,
          "reasons": [
            "ONDC Network Order",
            "UPI paid"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD551928374",
          "trackingUrl": "https://shiprocket.co/tracking/BD551928374",
          "estimatedDelivery": "Pending Address Clarification",
          "status": "NDR: Landmark Incomplete",
          "currentLocation": "Guwahati Hub",
          "weightKg": 0.4,
          "zone": "Zone C",
          "shippingRate": 85,
          "slaAdherence": "DELAYED",
          "ndrDetails": {
            "reason": "Landmark missing / Road inaccessible for delivery van",
            "reportedAt": "2026-10-25T11:00:00.000Z",
            "attemptsCount": 1,
            "actionStatus": "PENDING_SELLER_ACTION",
            "nextAttemptDate": "2026-10-26T10:00:00.000Z"
          }
        },
        "createdAt": "2026-10-24T09:50:00.000Z"
      },
      {
        "id": "ord_111",
        "orderNumber": "ODR-2024-8851",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "SOUTH",
        "customer": {
          "name": "Fatima Sheikh",
          "phone": "+919849011928",
          "email": "fatima.sheikh@hyderabad.in",
          "address": "Plot 88, Road No. 36, Jubilee Hills",
          "city": "Hyderabad",
          "state": "Telangana",
          "region": "SOUTH",
          "pincode": "500033"
        },
        "items": [
          {
            "productId": "prod_bidriware_vase",
            "title": "Bidriware Silver Inlay Floral Vase (10 Inch)",
            "quantity": 1,
            "unitPrice": 8900,
            "gstAmount": 1068,
            "totalPrice": 8900
          }
        ],
        "subtotal": 8900,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 1068,
        "totalAmount": 8900,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "PROCESSING",
        "fraudScore": {
          "score": 7,
          "reasons": [
            "Prepaid UPI",
            "High-trust customer profile"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD662918274",
          "trackingUrl": "https://shiprocket.co/tracking/BD662918274",
          "estimatedDelivery": "2 Days",
          "status": "Ready for Pickup",
          "currentLocation": "Jaipur Fulfillment Hub",
          "weightKg": 1.3,
          "zone": "Metro",
          "shippingRate": 72,
          "slaAdherence": "ON_TIME"
        },
        "createdAt": "2026-10-31T13:00:00.000Z"
      },
      {
        "id": "ord_112",
        "orderNumber": "ODR-2024-8852",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "WEST",
        "customer": {
          "name": "Suresh Patel",
          "phone": "+919825012345",
          "email": "suresh.patel@gujarat.com",
          "address": "401 Shivam Arcade, Bodakdev",
          "city": "Ahmedabad",
          "state": "Gujarat",
          "region": "WEST",
          "pincode": "380054"
        },
        "items": [
          {
            "productId": "prod_patola_scarf",
            "title": "Patan Patola Double Ikat Silk Scarf",
            "quantity": 1,
            "unitPrice": 11500,
            "gstAmount": 1380,
            "totalPrice": 11500
          }
        ],
        "subtotal": 11500,
        "discount": 500,
        "shippingFee": 0,
        "taxAmount": 1380,
        "totalAmount": 11000,
        "paymentMethod": "NET_BANKING",
        "paymentStatus": "PAID",
        "orderStatus": "SHIPPED",
        "fraudScore": {
          "score": 9,
          "reasons": [
            "Corporate Net Banking paid"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Delhivery Express",
          "carrierCode": "DELHIVERY",
          "awbNumber": "DEL772918364",
          "trackingUrl": "https://shiprocket.co/tracking/DEL772918364",
          "estimatedDelivery": "Tomorrow 1 PM",
          "status": "In Transit",
          "currentLocation": "Ahmedabad Ring Road Sort Center",
          "weightKg": 0.5,
          "zone": "Zone A",
          "shippingRate": 45,
          "slaAdherence": "ON_TIME"
        },
        "createdAt": "2026-10-22T17:10:00.000Z"
      },
      {
        "id": "ord_113",
        "orderNumber": "ODR-2024-8853",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "SOUTH",
        "customer": {
          "name": "Kavita Reddy",
          "phone": "+919840019283",
          "email": "kavita.reddy@chennai.org",
          "address": "14 TTK Road, Alwarpet",
          "city": "Chennai",
          "state": "Tamil Nadu",
          "region": "SOUTH",
          "pincode": "600018"
        },
        "items": [
          {
            "productId": "prod_tanjore_lakshmi",
            "title": "Tanjore 22K Gold Foil Painting (Goddess Lakshmi)",
            "quantity": 1,
            "unitPrice": 18000,
            "gstAmount": 2160,
            "totalPrice": 18000
          }
        ],
        "subtotal": 18000,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 2160,
        "totalAmount": 18000,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "DELIVERED",
        "fraudScore": {
          "score": 5,
          "reasons": [
            "Verified High-Value Transaction",
            "Insured Cargo"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD882910394",
          "trackingUrl": "https://shiprocket.co/tracking/BD882910394",
          "estimatedDelivery": "Delivered in 1.3 Days",
          "status": "Delivered",
          "currentLocation": "Chennai Alwarpet Station",
          "weightKg": 2.8,
          "zone": "Metro",
          "shippingRate": 110,
          "slaAdherence": "ON_TIME",
          "deliveredAt": "2026-10-22T18:05:00.000Z"
        },
        "createdAt": "2026-10-20T16:00:00.000Z"
      },
      {
        "id": "ord_114",
        "orderNumber": "ODR-2024-8854",
        "storeId": "store_artisan_01",
        "channel": "WHATSAPP",
        "region": "EAST",
        "customer": {
          "name": "Alok Mishra",
          "phone": "+919431019283",
          "email": "alok.mishra@bihar.org",
          "address": "Flat 201, Kankarbagh Main Road",
          "city": "Patna",
          "state": "Bihar",
          "region": "EAST",
          "pincode": "800020"
        },
        "items": [
          {
            "productId": "prod_madhubani_saree",
            "title": "Madhubani Hand-Painted Tussar Silk Saree",
            "quantity": 1,
            "unitPrice": 9200,
            "gstAmount": 1104,
            "totalPrice": 9200
          }
        ],
        "subtotal": 9200,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 1104,
        "totalAmount": 9200,
        "paymentMethod": "COD",
        "paymentStatus": "PENDING",
        "orderStatus": "RTO_INITIATED",
        "fraudScore": {
          "score": 74,
          "reasons": [
            "Customer refused delivery at doorstep",
            "COD payment declined"
          ],
          "isApproved": false
        },
        "logistics": {
          "carrier": "Xpressbees",
          "carrierCode": "XPRESSBEES",
          "awbNumber": "XPB991827364",
          "trackingUrl": "https://shiprocket.co/tracking/XPB991827364",
          "estimatedDelivery": "RTO in Transit",
          "status": "RTO Initiated",
          "currentLocation": "Patna Central Hub",
          "weightKg": 0.9,
          "zone": "Zone B",
          "shippingRate": 46,
          "slaAdherence": "DELAYED"
        },
        "createdAt": "2026-10-18T10:45:00.000Z"
      },
      {
        "id": "ord_115",
        "orderNumber": "ODR-2024-8855",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "NORTH",
        "customer": {
          "name": "Pooja Shekhawat",
          "phone": "+919414012389",
          "email": "pooja.s@jaipur.in",
          "address": "12 C-Scheme, Ashok Nagar",
          "city": "Jaipur",
          "state": "Rajasthan",
          "region": "NORTH",
          "pincode": "302001"
        },
        "items": [
          {
            "productId": "prod_blue_pottery",
            "title": "Jaipur Blue Pottery Decorative Plate (10 Inch)",
            "quantity": 2,
            "unitPrice": 1450,
            "gstAmount": 348,
            "totalPrice": 2900
          }
        ],
        "subtotal": 2900,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 348,
        "totalAmount": 2900,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "DELIVERED",
        "fraudScore": {
          "score": 4,
          "reasons": [
            "Intra-city local verified order",
            "Prepaid UPI"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Shadowfax Hyperlocal",
          "carrierCode": "SHADOWFAX",
          "awbNumber": "SFX119283746",
          "trackingUrl": "https://shiprocket.co/tracking/SFX119283746",
          "estimatedDelivery": "Delivered in 3 Hours",
          "status": "Delivered",
          "currentLocation": "Jaipur Ashok Nagar Local",
          "weightKg": 1.2,
          "zone": "Intra-City",
          "shippingRate": 40,
          "slaAdherence": "ON_TIME",
          "deliveredAt": "2026-10-15T15:20:00.000Z"
        },
        "createdAt": "2026-10-15T11:00:00.000Z"
      },
      {
        "id": "ord_116",
        "orderNumber": "ODR-2024-8856",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "CENTRAL",
        "customer": {
          "name": "Nitin Malviya",
          "phone": "+919826019283",
          "email": "nitin.malviya@indore.in",
          "address": "88 Vijay Nagar Main Road",
          "city": "Indore",
          "state": "Madhya Pradesh",
          "region": "CENTRAL",
          "pincode": "452010"
        },
        "items": [
          {
            "productId": "prod_chanderi_saree",
            "title": "Chanderi Zari Border Pure Silk Saree",
            "quantity": 1,
            "unitPrice": 7400,
            "gstAmount": 888,
            "totalPrice": 7400
          }
        ],
        "subtotal": 7400,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 888,
        "totalAmount": 7400,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "DELIVERED",
        "fraudScore": {
          "score": 9,
          "reasons": [
            "Prepaid UPI verified",
            "Active customer"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Delhivery Express",
          "carrierCode": "DELHIVERY",
          "awbNumber": "DEL559182736",
          "trackingUrl": "https://shiprocket.co/tracking/DEL559182736",
          "estimatedDelivery": "Delivered in 1.8 Days",
          "status": "Delivered",
          "currentLocation": "Indore Vijay Nagar Delivery Unit",
          "weightKg": 0.6,
          "zone": "Zone A",
          "shippingRate": 45,
          "slaAdherence": "ON_TIME",
          "deliveredAt": "2026-10-14T12:30:00.000Z"
        },
        "createdAt": "2026-10-12T14:30:00.000Z"
      },
      {
        "id": "ord_117",
        "orderNumber": "ODR-2024-8857",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "CENTRAL",
        "customer": {
          "name": "Ritu Saxena",
          "phone": "+919425019284",
          "email": "ritu.saxena@bhopal.gov.in",
          "address": "E-4 Arera Colony",
          "city": "Bhopal",
          "state": "Madhya Pradesh",
          "region": "CENTRAL",
          "pincode": "462016"
        },
        "items": [
          {
            "productId": "prod_bell_metal",
            "title": "Bastar Bell Metal Handcrafted Candle Stand",
            "quantity": 1,
            "unitPrice": 3100,
            "gstAmount": 372,
            "totalPrice": 3100
          }
        ],
        "subtotal": 3100,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 372,
        "totalAmount": 3100,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "DELIVERED",
        "fraudScore": {
          "score": 6,
          "reasons": [
            "Verified Government Employee ID / UPI"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD772819203",
          "trackingUrl": "https://shiprocket.co/tracking/BD772819203",
          "estimatedDelivery": "Delivered in 1.4 Days",
          "status": "Delivered",
          "currentLocation": "Bhopal Arera Colony Unit",
          "weightKg": 0.7,
          "zone": "Zone A",
          "shippingRate": 64,
          "slaAdherence": "ON_TIME",
          "deliveredAt": "2026-10-09T17:15:00.000Z"
        },
        "createdAt": "2026-10-08T09:15:00.000Z"
      },
      {
        "id": "ord_118",
        "orderNumber": "ODR-2024-8858",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "NORTH_EAST",
        "customer": {
          "name": "Biplab Debbarma",
          "phone": "+919436012938",
          "email": "biplab.d@tripura.in",
          "address": "Colonel Chowmuhani, Palace Compound",
          "city": "Agartala",
          "state": "Tripura",
          "region": "NORTH_EAST",
          "pincode": "799001"
        },
        "items": [
          {
            "productId": "prod_bamboo_craft",
            "title": "Tripura Bamboo Cane Handwoven Basket & Fruit Bowl",
            "quantity": 2,
            "unitPrice": 1200,
            "gstAmount": 288,
            "totalPrice": 2400
          }
        ],
        "subtotal": 2400,
        "discount": 0,
        "shippingFee": 100,
        "taxAmount": 288,
        "totalAmount": 2500,
        "paymentMethod": "UPI",
        "paymentStatus": "PAID",
        "orderStatus": "DELIVERED",
        "fraudScore": {
          "score": 8,
          "reasons": [
            "Verified Prepaid Transaction"
          ],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD339182746",
          "trackingUrl": "https://shiprocket.co/tracking/BD339182746",
          "estimatedDelivery": "Delivered in 2.1 Days",
          "status": "Delivered",
          "currentLocation": "Agartala Central Air Delivery Node",
          "weightKg": 1.1,
          "zone": "Zone C",
          "shippingRate": 88,
          "slaAdherence": "ON_TIME",
          "deliveredAt": "2026-10-07T16:00:00.000Z"
        },
        "createdAt": "2026-10-05T13:20:00.000Z"
      },
      {
        "id": "ord_119",
        "orderNumber": "ODR-2024-8859",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "NORTH",
        "customer": {
          "name": "Vikramaditya Singhania",
          "phone": "+919811223344",
          "email": "vikram.singhania@heritagecorp.in",
          "address": "42, Hazratganj Civil Lines",
          "city": "Lucknow",
          "state": "Uttar Pradesh",
          "region": "NORTH",
          "pincode": "226001"
        },
        "items": [
          {
            "productId": "prod_diya_01",
            "title": "Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku",
            "quantity": 1,
            "unitPrice": 2499,
            "gstAmount": 450,
            "totalPrice": 2499
          }
        ],
        "subtotal": 2499,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 450,
        "totalAmount": 2499,
        "paymentMethod": "UPI",
        "paymentStatus": "REFUNDED",
        "orderStatus": "CANCELLED",
        "fraudScore": {
          "score": 12,
          "reasons": ["Prepaid UPI Authenticated"],
          "isApproved": true
        },
        "logistics": {
          "carrier": "BlueDart Air",
          "carrierCode": "BLUEDART",
          "awbNumber": "BD884910283",
          "trackingUrl": "https://shiprocket.co/tracking/BD884910283",
          "estimatedDelivery": "Cancelled Before Dispatch",
          "status": "Cancelled",
          "currentLocation": "Jaipur Origin Fulfillment Hub",
          "weightKg": 1.85,
          "zone": "Zone A",
          "shippingRate": 0,
          "slaAdherence": "ON_TIME"
        },
        "cancellationDetails": {
          "cancelledAt": "2026-10-31T09:15:00.000Z",
          "cancelledBy": "CUSTOMER",
          "reason": "CUSTOMER_REQUEST",
          "customReason": "Customer placed duplicate order by mistake during Diwali flash sale",
          "refundStatus": "COMPLETED",
          "refundAmount": 2499,
          "refundMode": "UPI_INSTANT",
          "refundReference": "UPI-REF-992819",
          "restocked": true,
          "restockedAt": "2026-10-31T09:16:00.000Z",
          "customerNotified": true
        },
        "createdAt": "2026-10-30T18:40:00.000Z"
      },
      {
        "id": "ord_120",
        "orderNumber": "ODR-2024-8860",
        "storeId": "store_artisan_01",
        "channel": "AMAZON_IN",
        "region": "WEST",
        "customer": {
          "name": "Shalini Deshmukh",
          "phone": "+919822998877",
          "email": "shalini.deshmukh@techpune.com",
          "address": "B-404, Kalyani Nagar",
          "city": "Pune",
          "state": "Maharashtra",
          "region": "WEST",
          "pincode": "411006"
        },
        "items": [
          {
            "productId": "prod_tanjore_01",
            "title": "Tanjore 22K Gold Foil Painting - Lord Ganesha",
            "quantity": 1,
            "unitPrice": 18500,
            "gstAmount": 2220,
            "totalPrice": 18500
          }
        ],
        "subtotal": 18500,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 2220,
        "totalAmount": 18500,
        "paymentMethod": "CREDIT_CARD",
        "paymentStatus": "REFUNDED",
        "orderStatus": "CANCELLED",
        "fraudScore": {
          "score": 15,
          "reasons": ["Card 3D Secure Verified"],
          "isApproved": true
        },
        "logistics": {
          "carrier": "Delhivery Express",
          "carrierCode": "DELHIVERY",
          "awbNumber": "DEL992837461",
          "trackingUrl": "https://shiprocket.co/tracking/DEL992837461",
          "estimatedDelivery": "Cancelled Before Courier Pickup",
          "status": "Cancelled",
          "currentLocation": "Jaipur Origin Fulfillment Hub",
          "weightKg": 3.2,
          "zone": "Zone B",
          "shippingRate": 0,
          "slaAdherence": "ON_TIME"
        },
        "cancellationDetails": {
          "cancelledAt": "2026-10-30T17:40:00.000Z",
          "cancelledBy": "SELLER",
          "reason": "OUT_OF_STOCK",
          "customReason": "Master artisan framing teakwood shortage delayed production SLA",
          "refundStatus": "COMPLETED",
          "refundAmount": 18500,
          "refundMode": "ORIGINAL_SOURCE",
          "refundReference": "PG-REF-847291",
          "restocked": false,
          "customerNotified": true
        },
        "createdAt": "2026-10-29T14:15:00.000Z"
      }
    ];

    this.orders = this.orders.filter(o => o.storeId !== defaultStoreId);
    this.orders.push(...(ordersToSeed as any));
    return true;
  }

  public seedCustomersFleet(): boolean {
    this.customers = getInitialCustomers();
    this.save();
    return true;
  }

  public getStoreProducts(storeId: string = "store_artisan_01"): Product[] {
    return this.products.filter(p => p.storeId === storeId);
  }

  public getProductById(id: string): Product | undefined {
    return this.products.find(p => p.id === id);
  }

  public addProduct(product: Product): Product {
    if (!product.id) {
      product.id = "prod_" + Date.now();
    }
    if (!product.createdAt) {
      product.createdAt = new Date().toISOString();
    }
    this.products.unshift(product);
    this.save();
    return product;
  }

  public updateProduct(id: string, updates: Partial<Product>): Product | null {
    const idx = this.products.findIndex(p => p.id === id);
    if (idx === -1) return null;
    this.products[idx] = {
      ...this.products[idx],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.save();
    return this.products[idx];
  }

  public deleteProduct(id: string): boolean {
    const initialLen = this.products.length;
    this.products = this.products.filter(p => p.id !== id);
    if (this.products.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  public toggleProductBlock(id: string): Product | null {
    const p = this.products.find(x => x.id === id);
    if (!p) return null;
    p.status = (p.status === "BLOCKED") ? "ACTIVE" : "BLOCKED";
    p.updatedAt = new Date().toISOString();
    this.save();
    return p;
  }


  public cancelOrder(orderId: string, payload: CancelOrderPayload): Order | null {
    const order = this.orders.find(o => o.id === orderId || o.orderNumber === orderId);
    if (!order) return null;

    order.orderStatus = "CANCELLED";
    order.paymentStatus = "REFUNDED";
    order.updatedAt = new Date().toISOString();

    const refundAmount = payload.refundAmount !== undefined ? payload.refundAmount : order.totalAmount;
    const refundMode = payload.refundMode || (order.paymentMethod === "COD" ? "WALLET_STORE_CREDIT" : "UPI_INSTANT");

    order.cancellationDetails = {
      cancelledAt: new Date().toISOString(),
      cancelledBy: payload.cancelledBy || "SELLER",
      reason: payload.reason || "CUSTOMER_REQUEST",
      customReason: payload.customReason || "Cancelled via Seller Order Management Cockpit",
      refundStatus: refundMode === "WALLET_STORE_CREDIT" ? "CREDITED_TO_WALLET" : "INITIATED",
      refundAmount: refundAmount,
      refundMode: refundMode,
      refundReference: "REF-" + Math.floor(100000 + Math.random() * 900000),
      restocked: Boolean(payload.autoRestock !== false),
      restockedAt: payload.autoRestock !== false ? new Date().toISOString() : undefined,
      customerNotified: Boolean(payload.notifyCustomer !== false)
    };

    // Auto-restock product inventory if enabled
    if (payload.autoRestock !== false && Array.isArray(order.items)) {
      for (const item of order.items) {
        if (!item.productId) continue;
        const prod = this.products.find(p => p.id === item.productId || p.sku === item.productId);
        if (prod) {
          prod.stockQuantity = (prod.stockQuantity || 0) + (item.quantity || 1);
          if (prod.status === "OUT_OF_STOCK" && (prod.stockQuantity ?? 0) > (prod.lowStockThreshold ?? 5)) {
            prod.status = "ACTIVE";
          }
          if (prod.burnRatePerDay && prod.burnRatePerDay > 0) {
            prod.daysOfStockRemaining = Math.max(1, Math.round(prod.stockQuantity / prod.burnRatePerDay));
          }
          prod.updatedAt = new Date().toISOString();
        }
      }
    }

    this.save();
    return order;
  }

  public restockProduct(productId: string, quantityToAdd: number, note?: string): Product | null {
    const prod = this.products.find(p => p.id === productId || p.sku === productId);
    if (!prod) return null;

    prod.stockQuantity = (prod.stockQuantity || 0) + quantityToAdd;
    if (prod.status === "OUT_OF_STOCK" && (prod.stockQuantity ?? 0) > (prod.lowStockThreshold ?? 5)) {
      prod.status = "ACTIVE";
    }
    const burnRate = prod.burnRatePerDay || 1.4;
    prod.burnRatePerDay = burnRate;
    prod.daysOfStockRemaining = Math.max(1, Math.round(prod.stockQuantity / burnRate));
    prod.updatedAt = new Date().toISOString();

    this.save();
    return prod;
  }

  public getLowStockProducts(storeId: string = "store_artisan_01"): Product[] {
    return this.products.filter(p => p.storeId === storeId && ((p.stockQuantity ?? 0) <= (p.lowStockThreshold ?? 5) || p.status === "OUT_OF_STOCK"));
  }

  public getCancelledOrders(storeId: string = "store_artisan_01"): Order[] {
    return this.orders.filter(o => o.storeId === storeId && o.orderStatus === "CANCELLED");
  }

  public seedCustomerPortalData(): void {
    const defaultEmail = "ananya.deshmukh@craftindia.in";
    const demoEmail = "priya.sharma@example.com";
    const guestEmail = "guest.shopper@bharat.in";

    // 1. Customer Addresses (Supporting Save, Edit, and Delete)
    this.customerAddresses = [
      {
        id: "addr_artisan_01",
        storeId: "store_artisan_01",
        customerEmail: defaultEmail,
        customerName: "Ananya Deshmukh",
        recipientName: "Ananya Deshmukh",
        customerPhone: "+91 98290 12345",
        phone: "+91 98290 12345",
        label: "Home",
        addressLine1: "Plot 42, Amer Road, Heritage Colony",
        addressLine2: "Near Jal Mahal Viewpoint",
        landmark: "Opp. Amber Fort Heritage Arc",
        city: "Jaipur",
        state: "Rajasthan",
        pincode: "302001",
        addressType: "HOME",
        isDefault: true,
        createdAt: "2026-10-15T10:00:00Z",
        updatedAt: "2026-10-15T10:00:00Z"
      },
      {
        id: "addr_artisan_02",
        storeId: "store_artisan_01",
        customerEmail: defaultEmail,
        customerName: "Ananya Deshmukh",
        recipientName: "Ananya Deshmukh",
        customerPhone: "+91 98290 12345",
        phone: "+91 98290 12345",
        label: "Office",
        addressLine1: "Flat 1204, Lodha Bellissimo, Tower B",
        addressLine2: "NM Joshi Marg, Lower Parel West",
        landmark: "Near Currey Road Station",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400013",
        addressType: "OFFICE",
        isDefault: false,
        createdAt: "2026-10-18T14:30:00Z",
        updatedAt: "2026-10-18T14:30:00Z"
      },
      {
        id: "addr_artisan_03",
        storeId: "store_artisan_01",
        customerEmail: demoEmail,
        customerName: "Priya Sharma",
        recipientName: "Priya Sharma",
        customerPhone: "+91 98765 43210",
        phone: "+91 98765 43210",
        label: "Home",
        addressLine1: "14 Govind Marg, Johari Bazaar",
        addressLine2: "Heritage Craft Quarter",
        landmark: "Near Hawa Mahal Gate 2",
        city: "Jaipur",
        state: "Rajasthan",
        pincode: "302003",
        addressType: "HOME",
        isDefault: true,
        createdAt: "2026-09-01T08:00:00Z",
        updatedAt: "2026-09-01T08:00:00Z"
      },
      {
        id: "addr_artisan_04",
        storeId: "store_artisan_01",
        customerEmail: guestEmail,
        customerName: "Bharat Shopper",
        recipientName: "Bharat Shopper",
        customerPhone: "+91 98111 22334",
        phone: "+91 98111 22334",
        label: "Home",
        addressLine1: "74-B Green Park Main",
        addressLine2: "South Delhi District",
        landmark: "Near Uphaar Complex",
        city: "New Delhi",
        state: "Delhi",
        pincode: "110016",
        addressType: "HOME",
        isDefault: true,
        createdAt: "2026-10-20T11:00:00Z",
        updatedAt: "2026-10-20T11:00:00Z"
      },
      {
        id: "addr_artisan_05",
        storeId: "store_artisan_01",
        customerEmail: "arjun.sharma@example.com",
        customerName: "Arjun Sharma",
        recipientName: "Arjun Sharma",
        customerPhone: "+91 98765 43210",
        phone: "+91 98765 43210",
        label: "Home",
        addressLine1: "402, Lotus Grand, 100 Feet Road",
        addressLine2: "Indiranagar Stage 1",
        landmark: "Near BDA Complex & Indiranagar Metro",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560038",
        addressType: "HOME",
        isDefault: true,
        createdAt: "2026-10-20T10:00:00Z",
        updatedAt: "2026-10-20T10:00:00Z"
      }
    ];

    // 2. Customer Support & Tickets
    this.supportTickets = [
      {
        id: "tck_artisan_01",
        ticketNumber: "TCK-JPR-8821",
        storeId: "store_artisan_01",
        orderNumber: "ORD-2026-8812",
        customerEmail: defaultEmail,
        customerName: "Ananya Deshmukh",
        subject: "GI Tag Authenticity Verification & Digital Hallmark Certificate",
        description: "Customer requested verification of the GI registry number and certificate download.",
        category: "WARRANTY",
        priority: "HIGH",
        status: "RESOLVED",
        slaHours: 24,
        aiHandled: true,
        messages: [
          {
            id: "msg_tck_1",
            sender: "CUSTOMER",
            senderName: "Ananya Deshmukh",
            content: "Hello Priya and team, I received my Royal Peacock Brass Diya yesterday. How do I verify the Govt GI Tag certificate number online?",
            text: "Hello Priya and team, I received my Royal Peacock Brass Diya yesterday. How do I verify the Govt GI Tag certificate number online?",
            sentAt: "2026-10-28T10:14:00Z",
            timestamp: "2026-10-28T10:14:00Z"
          },
          {
            id: "msg_tck_2",
            sender: "AI_ASSISTANT",
            senderName: "Bharat OS AI Support",
            content: "Namaste Ananya! Your Royal Peacock Brass Diya carries Govt Registry #GI-RAJ-BR-2024-8841. You can scan the micro-engraved QR code on the diya's pedestal or verify it in your Post-Sale & Warranty Vault on this portal.",
            text: "Namaste Ananya! Your Royal Peacock Brass Diya carries Govt Registry #GI-RAJ-BR-2024-8841. You can scan the micro-engraved QR code on the diya's pedestal or verify it in your Post-Sale & Warranty Vault on this portal.",
            sentAt: "2026-10-28T10:14:38Z",
            timestamp: "2026-10-28T10:14:38Z"
          },
          {
            id: "msg_tck_3",
            sender: "SUPPORT_AGENT",
            senderName: "Priya Sharma (Founder)",
            content: "Confirmed! We also included the embossed physical warranty card in the velvet pouch. Wishing you an auspicious Diwali!",
            text: "Confirmed! We also included the embossed physical warranty card in the velvet pouch. Wishing you an auspicious Diwali!",
            sentAt: "2026-10-28T11:02:15Z",
            timestamp: "2026-10-28T11:02:15Z"
          }
        ],
        createdAt: "2026-10-28T10:14:00Z",
        updatedAt: "2026-10-28T11:02:15Z"
      },
      {
        id: "tck_artisan_02",
        ticketNumber: "TCK-JPR-9104",
        storeId: "store_artisan_01",
        orderNumber: "ORD-2026-9042",
        customerEmail: defaultEmail,
        customerName: "Ananya Deshmukh",
        subject: "Custom brass engraving request for corporate Diwali hampers",
        description: "Inquiry regarding bulk ordering and engraving turnaround time.",
        category: "CUSTOMIZATION",
        priority: "MEDIUM",
        status: "OPEN",
        slaHours: 12,
        aiHandled: false,
        messages: [
          {
            id: "msg_tck_4",
            sender: "CUSTOMER",
            senderName: "Ananya Deshmukh",
            content: "We want to order 20 additional Peacock Diyas with our foundation crest engraved. Can this be dispatched by Friday?",
            text: "We want to order 20 additional Peacock Diyas with our foundation crest engraved. Can this be dispatched by Friday?",
            sentAt: "2026-10-31T09:30:00Z",
            timestamp: "2026-10-31T09:30:00Z"
          },
          {
            id: "msg_tck_5",
            sender: "SUPPORT_AGENT",
            senderName: "Priya Sharma (Founder)",
            content: "Yes absolutely Ananya! Our master engraver Narendra ji is currently preparing the digital mock for your sign-off.",
            text: "Yes absolutely Ananya! Our master engraver Narendra ji is currently preparing the digital mock for your sign-off.",
            sentAt: "2026-10-31T10:05:00Z",
            timestamp: "2026-10-31T10:05:00Z"
          }
        ],
        createdAt: "2026-10-31T09:30:00Z",
        updatedAt: "2026-10-31T10:05:00Z"
      }
    ];

    // 3. Post-Sale & Warranty Vault
    this.warranties = [
      {
        id: "war_artisan_01",
        warrantyCode: "WAR-GI-2026-JPR-001",
        storeId: "store_artisan_01",
        orderNumber: "ORD-2026-8812",
        productTitle: "Royal Peacock Brass Diya (Jaipur Heritage Collection)",
        customerEmail: defaultEmail,
        customerName: "Ananya Deshmukh",
        giCertified: true,
        giCertificateNumber: "GI-RAJ-BR-2024-8841",
        coverageMonths: 24,
        validUntil: "2028-10-28T00:00:00Z",
        status: "ACTIVE",
        claimsCount: 0,
        claimsHistory: [],
        createdAt: "2026-10-28T10:00:00Z"
      },
      {
        id: "war_artisan_02",
        warrantyCode: "WAR-GI-2026-JPR-002",
        storeId: "store_artisan_01",
        orderNumber: "ORD-2026-7734",
        productTitle: "Handcrafted Blue Pottery Ceramic Vase (12-inch Indigo)",
        customerEmail: defaultEmail,
        customerName: "Ananya Deshmukh",
        giCertified: true,
        giCertificateNumber: "GI-RAJ-CER-2023-1102",
        coverageMonths: 12,
        validUntil: "2027-04-15T00:00:00Z",
        status: "ACTIVE",
        claimsCount: 0,
        claimsHistory: [],
        createdAt: "2026-04-15T12:00:00Z"
      }
    ];

    // 4. Customer Wallets
    this.customerWallets = [
      {
        id: "wal_artisan_01",
        customerEmail: defaultEmail,
        storeId: "store_artisan_01",
        balance: 1450,
        cashbackEarned: 850,
        loyaltyTier: "SOVEREIGN_GOLD",
        spendingHistory: [
          { month: "May 26", spent: 4500, cashback: 450 },
          { month: "Jun 26", spent: 3200, cashback: 320 },
          { month: "Jul 26", spent: 6800, cashback: 680 },
          { month: "Aug 26", spent: 5100, cashback: 510 },
          { month: "Sep 26", spent: 8900, cashback: 890 },
          { month: "Oct 26", spent: 12400, cashback: 1240 }
        ],
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-10-28T10:15:00Z"
      },
      {
        id: "wal_artisan_02",
        customerEmail: demoEmail,
        storeId: "store_artisan_01",
        balance: 3200,
        cashbackEarned: 1650,
        loyaltyTier: "SOVEREIGN_ROYAL",
        spendingHistory: [
          { month: "May 26", spent: 6500, cashback: 650 },
          { month: "Jun 26", spent: 7800, cashback: 780 },
          { month: "Jul 26", spent: 9200, cashback: 920 },
          { month: "Aug 26", spent: 8400, cashback: 840 },
          { month: "Sep 26", spent: 11000, cashback: 1100 },
          { month: "Oct 26", spent: 18500, cashback: 1850 }
        ],
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-10-25T14:20:00Z"
      },
      {
        id: "wal_artisan_03",
        customerEmail: guestEmail,
        storeId: "store_artisan_01",
        balance: 500,
        cashbackEarned: 250,
        loyaltyTier: "SOVEREIGN_SILVER",
        spendingHistory: [
          { month: "Sep 26", spent: 2500, cashback: 250 },
          { month: "Oct 26", spent: 4500, cashback: 450 }
        ],
        createdAt: "2026-09-01T00:00:00Z",
        updatedAt: "2026-10-20T11:00:00Z"
      }
    ];

    // 5. Wallet Transactions
    this.walletTransactions = [
      {
        id: "tx_wal_01",
        walletId: "wal_artisan_01",
        customerEmail: defaultEmail,
        storeId: "store_artisan_01",
        type: "CASHBACK",
        amount: 249,
        description: "10% SellerHub Festive Cashback on Royal Peacock Diya",
        orderId: "ORD-2026-8812",
        utrRef: "UTR-CB-99120",
        createdAt: "2026-10-28T10:15:00Z"
      },
      {
        id: "tx_wal_02",
        walletId: "wal_artisan_01",
        customerEmail: defaultEmail,
        storeId: "store_artisan_01",
        type: "TOPUP",
        amount: 1000,
        description: "Instant UPI SellerHub Wallet Top-Up",
        utrRef: "UPI-42881920",
        createdAt: "2026-10-25T14:20:00Z"
      },
      {
        id: "tx_wal_03",
        walletId: "wal_artisan_01",
        customerEmail: defaultEmail,
        storeId: "store_artisan_01",
        type: "ORDER_REDEMPTION",
        amount: -299,
        description: "Redeemed SellerHub Credits on Order ORD-2026-7734",
        orderId: "ORD-2026-7734",
        utrRef: "ORD-2026-7734",
        createdAt: "2026-04-15T18:00:00Z"
      },
      {
        id: "tx_wal_04",
        walletId: "wal_artisan_01",
        customerEmail: defaultEmail,
        storeId: "store_artisan_01",
        type: "CREDIT",
        amount: 500,
        description: "SellerHub Gold Welcome VIP Gift Credit",
        utrRef: "VIP-CREDIT-01",
        createdAt: "2026-01-01T00:00:00Z"
      }
    ];

    // 6. Customer Reviews & Feedback
    this.customerReviews = [
      {
        id: "rev_artisan_01",
        storeId: "store_artisan_01",
        productId: "prod_diya_01",
        orderId: "ORD-2026-8812",
        customerName: "Ananya Deshmukh",
        customerEmail: defaultEmail,
        overallRating: 5,
        productQuality: 5,
        deliveryTime: 5,
        valueForMoney: 4.9,
        customerSupport: 5,
        title: "Exceptional Heritage Brass Quality & Verified GI Tag",
        comment: "The Royal Peacock Diya exceeded all expectations. Solid heavy brass casting with exquisite peacock feather engraving. Fast delivery in beautiful eco-friendly packaging with GI Tag certification booklet.",
        verifiedPurchase: true,
        status: "APPROVED",
        createdAt: "2026-10-29T16:00:00Z"
      },
      {
        id: "rev_artisan_02",
        storeId: "store_artisan_01",
        productId: "prod_vase_02",
        orderId: "ORD-2026-7734",
        customerName: "Vikram Singhania",
        customerEmail: "vikram.s@delhitech.in",
        overallRating: 4.9,
        productQuality: 5,
        deliveryTime: 4.8,
        valueForMoney: 5,
        customerSupport: 4.9,
        title: "Master craftsmanship, authentic Jaipur blue pottery",
        comment: "Flawless glaze and authentic cobalt blue cobalt pigmentation. Safely delivered via air cargo with double bubble wrap.",
        verifiedPurchase: true,
        status: "APPROVED",
        createdAt: "2026-04-18T11:20:00Z"
      }
    ];

    this.save();
  }

  public seedBuyerAccounts(): void {
    const hash = (pwd: string) => crypto.createHash("sha256").update(pwd).digest("hex");
    this.buyerAccounts = [
      {
        id: "buyer_arjun_01",
        email: "arjun.sharma@example.com",
        phone: "+91 98765 43210",
        name: "Arjun Sharma",
        passwordHash: hash("password123"),
        defaultAddressId: "addr_artisan_05",
        isVerified: true,
        createdAt: "2026-10-01T10:00:00Z",
        updatedAt: "2026-10-01T10:00:00Z"
      },
      {
        id: "buyer_ananya_01",
        email: "ananya.deshmukh@craftindia.in",
        phone: "+91 98290 12345",
        name: "Ananya Deshmukh",
        passwordHash: hash("password123"),
        defaultAddressId: "addr_artisan_01",
        isVerified: true,
        createdAt: "2026-09-15T10:00:00Z",
        updatedAt: "2026-09-15T10:00:00Z"
      },
      {
        id: "buyer_priya_01",
        email: "priya.sharma@example.com",
        phone: "+91 98765 43210",
        name: "Priya Sharma",
        passwordHash: hash("password123"),
        defaultAddressId: "addr_artisan_03",
        isVerified: true,
        createdAt: "2026-09-01T10:00:00Z",
        updatedAt: "2026-09-01T10:00:00Z"
      }
    ];
    this.save();
  }
}

export const db = new Database();
