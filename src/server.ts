import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { config, assertProductionConfig } from "./config/env.js";
import { isSupabaseConfigured } from "./services/supabaseService.js";
import { orchestrator } from "./agents/AgentOrchestrator.js";
import { storeRouter } from "./routes/storeRoutes.js";
import { sellerRouter } from "./routes/sellerRoutes.js";
import { adminRouter } from "./routes/adminRoutes.js";
import { leadRouter } from "./routes/leadRoutes.js";
import { freeResourceRouter } from "./routes/freeResourceRoutes.js";
import { themeRouter } from "./routes/themeRoutes.js";
import { geoRouter } from "./routes/geoRoutes.js";
import { builderRouter } from "./routes/builderRoutes.js";
import { customSchemaRouter } from "./routes/customSchemaRoutes.js";
import { apiRoutes } from "./routes/apiRoutes.js";
import { onboardingRoutes } from "./routes/onboardingRoutes.js";
import { storeSelectionRoutes } from "./routes/storeSelectionRoutes.js";
import { dashboardRoutes } from "./routes/dashboardRoutes.js";
import { productRoutes } from "./routes/productRoutes.js";
import { catalogRoutes } from "./routes/catalogRoutes.js";
import { externalIngestionRoutes } from "./routes/externalIngestionRoutes.js";
import { customerRoutes } from "./routes/customerRoutes.js";
import { transactionRoutes } from "./routes/transactionRoutes.js";
import { externalSyncRoutes } from "./routes/externalSyncRoutes.js";
import { editorRoutes } from "./routes/editorRoutes.js";
import { collectionRoutes } from "./routes/collectionRoutes.js";
import { storefrontRoutes } from "./routes/storefrontRoutes.js";
import { analyticsRouter } from "./routes/analyticsRoutes.js";
import { complianceRouter } from "./routes/complianceRoutes.js";
import { StoreFlowService } from "./services/storeFlowService.js";
import { CustomerService } from "./services/customerService.js";
import { StorefrontRenderingService } from "./services/storefrontRenderingService.js";
import { AnalyticsService } from "./services/analyticsService.js";
import { translateSingle, batchTranslate } from "./services/translationService.js";
import { securityHeadersMiddleware, corsMiddleware } from "./middleware/securityHeaders.js";
import { requestContextMiddleware, apiNotFoundHandler, errorHandler } from "./middleware/requestContext.js";
import { publicApiLimiter, sellerApiLimiter, authLimiter, webhookLimiter } from "./middleware/rateLimit.js";
import { invalidatePublicCacheOnWrite } from "./middleware/responseCache.js";
import { adminAuthMiddleware } from "./middleware/adminAuth.js";
import { captureRawBody } from "./security/webhookSignature.js";
import { secureUploadsMiddleware } from "./security/storagePolicy.js";
import { isAdminRequestAuthenticated } from "../lib/auth/admin-auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DESIGNS_DIR = path.join(__dirname, "../stitch-designs");
const UPLOADS_DIR = path.join(process.cwd(), "uploads");

// Ensure local uploads storage directories exist
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(path.join(UPLOADS_DIR, "products"))) {
  fs.mkdirSync(path.join(UPLOADS_DIR, "products"), { recursive: true });
}
if (!fs.existsSync(path.join(UPLOADS_DIR, "slips"))) {
  fs.mkdirSync(path.join(UPLOADS_DIR, "slips"), { recursive: true });
}

function sendDesign(res: express.Response, fileName: string, injectConsent = false, embedAdmin = false): void {
  const filePath = path.join(DESIGNS_DIR, fileName);
  if (!injectConsent && !embedAdmin) {
    res.sendFile(filePath);
    return;
  }

  fs.readFile(filePath, "utf8", (err, html) => {
    if (err) {
      res.status(500).send("Page unavailable");
      return;
    }
    let body = html;
    if (injectConsent && !body.includes("cookie-consent.js")) {
      const snippet = '<script src="/static/cookie-consent.js" defer></script>';
      body = body.replace(/<\/body>/i, `${snippet}\n</body>`);
    }
    if (embedAdmin) {
      const embedHeadCss = `\n    <style id="admin-embed-style">\n      html { overflow-x: clip !important; overflow-y: auto !important; height: auto !important; }\n      body > header, body > footer { display: none !important; }\n      body { padding-top: 0 !important; overflow-x: clip !important; overflow-y: visible !important; min-height: 0 !important; height: auto !important; }\n    </style>`;
      body = body.replace(/<\/head>/i, `${embedHeadCss}\n</head>`);
    }
    res.setHeader("Cache-Control", "no-cache");
    res.type("html").send(body);
  });
}

export function createApp() {
  assertProductionConfig();
  const app = express();

  app.set("trust proxy", config.app.trustProxy);
  app.disable("x-powered-by");
  app.use(securityHeadersMiddleware);
  app.use(corsMiddleware);
  app.use(requestContextMiddleware);

  const uploadJson = express.json({ limit: "50mb", verify: captureRawBody });
  const standardJson = express.json({ limit: "5mb", verify: captureRawBody });
  const largeJsonPrefixes = ["/api/seller", "/api/builder", "/api/admin", "/api/store", "/api/stores", "/api/custom", "/api/flows", "/api/functions", "/api/hooks", "/api/schemas", "/api/routes", "/api/customers", "/api/transactions", "/api/v1/sync", "/api/v1/ingest", "/api/editor"];
  app.use((req, res, next) => {
    const parser = largeJsonPrefixes.some((prefix) => req.path.startsWith(prefix)) ? uploadJson : standardJson;
    parser(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // Static local uploads: sensitive folders/extensions are never served
  app.use("/uploads", secureUploadsMiddleware(UPLOADS_DIR));

  // Initialize the 12 Autonomous Agents & Event Bus
  orchestrator.initializeAll();
  StoreFlowService.init();
  CustomerService.init();
  StorefrontRenderingService.init();
  AnalyticsService.init();

  // Any successful API write invalidates cached public GET responses
  app.use("/api", invalidatePublicCacheOnWrite);

  // Mount API Endpoints
  app.use(
    ["/api/storefront", "/storefront"],
    publicApiLimiter,
    storefrontRoutes
  );
  app.use(
    ["/api/store", "/api/stores", "/api/checkout", "/api/customer", "/api/buyer"],
    publicApiLimiter,
    storeRouter
  );
  app.use("/api/seller", sellerApiLimiter, sellerRouter);
  app.use("/api/admin", authLimiter, adminAuthMiddleware, adminRouter);
  app.use(["/api/webhooks", "/api/events"], webhookLimiter, leadRouter);
  app.use("/api/free-resources", publicApiLimiter, freeResourceRouter);
  app.use("/api/themes", publicApiLimiter, themeRouter);
  app.use("/api/geo", publicApiLimiter, geoRouter);
  app.use("/api/builder", publicApiLimiter, builderRouter);
  app.use("/api/custom", publicApiLimiter, customSchemaRouter);
  app.use("/api/compliance", complianceRouter);

  // Universal Real-Time Translation API Endpoint (100% Free)
  app.post("/api/translate", publicApiLimiter, async (req, res) => {
    try {
      const { texts, text, targetLang } = req.body;
      const target = (targetLang || "en").toLowerCase();

      if (text && typeof text === "string") {
        const translated = await translateSingle(text, target);
        return res.json({ original: text, translated, targetLang: target });
      }

      if (texts && Array.isArray(texts)) {
        const translations = await batchTranslate(texts, target);
        return res.json({ translations, targetLang: target });
      }

      return res.status(400).json({ error: "Missing 'text' or 'texts' parameter" });
    } catch (err: any) {
      console.error("[TranslationAPI] Error:", err);
      return res.status(500).json({ error: "Translation error", details: err?.message });
    }
  });

  // Serve Stitch-Designed HTML Views
  app.use("/static", express.static(DESIGNS_DIR));

  // 1. SellerHub SaaS Platform Landing Page
  app.get(["/", "/home", "/landing"], (req, res) => {
    sendDesign(res, "landing_page.html", true);
  });

  // 1b. Exclusive Features Showcase Page
  app.get(["/features", "/exclusive-features"], (req, res) => {
    const embedAdmin = req.query.embed === "admin";
    sendDesign(res, "exclusive_features.html", !embedAdmin, embedAdmin);
  });

  // 1c. Public Themes & Templates Showcase Gallery (Showcase Only)
  app.get(["/themes", "/theme", "/templates"], (req, res) => {
    const embedAdmin = req.query.embed === "admin";
    sendDesign(res, "themes_showcase.html", !embedAdmin, embedAdmin);
  });

  // 1d. Verified Registered D2C Stores Directory & Telemetry Page
  app.get(["/registered-stores", "/registered-store", "/stores"], (req, res) => {
    const embedAdmin = req.query.embed === "admin";
    sendDesign(res, "registered_stores.html", !embedAdmin, embedAdmin);
  });

  // 1e. SellerHub Store Ranking & Performance Leaderboard Page
  app.get(["/store-ranking", "/stores/ranking", "/ranking", "/leaderboard"], (req, res) => {
    sendDesign(res, "store_ranking.html", true);
  });

  // 2. Consumer Storefront Home
  app.get(["/store", "/store/:slug"], (req, res) => {
    sendDesign(res, "storefront_home.html", true);
  });

  // 3. High-Conversion Product Detail Page (PDP)
  app.get(["/product/:id", "/store/:slug/product/:id"], (req, res) => {
    sendDesign(res, "product_detail_page.html", true);
  });

  // 4. Merchant / Seller Dashboard
  app.get(["/seller", "/seller/dashboard"], (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "seller_dashboard.html"));
  });

  // 4b. Seller Orders & Omnichannel Logistics Hub
  app.get(["/seller/orders", "/seller/order", "/orders"], (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "seller_orders.html"));
  });

  // 4c. Seller Customer Intelligence & CRM Hub
  app.get(["/seller/customers", "/seller/customer", "/customers"], (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "seller_customers.html"));
  });

  // 4d. Seller Products Catalog & Inventory Intelligence
  app.get(["/seller/catalog", "/seller/products", "/seller/inventory", "/catalog", "/products"], (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "seller_catalog.html"));
  });

  // 4e. Shopify Collection Detail & Management Page
  app.get([
    "/seller/collections",
    "/seller/collections/:collectionId",
    "/store/:storeHandle/collections",
    "/store/:storeHandle/collections/:collectionId"
  ], (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "seller_catalog.html"));
  });

  // 5. Seller Typography, Fonts & Appearance Studio
  app.get(["/seller/typography", "/seller/appearance", "/seller/fonts"], (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "seller_typography.html"));
  });

  // 5b. Seller Theme Engine & Template Studio (20 Themes)
  app.get(["/seller/themes", "/seller/templates", "/theme-studio"], (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "theme_studio.html"));
  });

  // 5c. AI Hybrid Store Builder
  app.get(["/seller/build-store", "/seller/builder"], (req, res) => {
    res.redirect("/seller#settings-theme");
  });

  // 6. SuperAdmin Console & Root Auth Gateway (Guarded)
  const isExpressAdminAuthed = (req: express.Request): boolean =>
    isAdminRequestAuthenticated({
      headers: {
        get: (name: string) => {
          const val = req.headers[name.toLowerCase()];
          return Array.isArray(val) ? val[0] || null : val ? String(val) : null;
        },
      },
    });

  app.get("/admin/login", (req, res) => {
    if (isExpressAdminAuthed(req)) {
      res.redirect("/admin");
      return;
    }
    res.sendFile(path.join(DESIGNS_DIR, "admin_login.html"));
  });

  app.get(["/admin", "/admin/console"], (req, res) => {
    if (!isExpressAdminAuthed(req)) {
      res.redirect(`/admin/login?next=${encodeURIComponent(req.originalUrl || "/admin")}`);
      return;
    }
    res.sendFile(path.join(DESIGNS_DIR, "superadmin_console.html"));
  });

  // 7. Multi-Agent AI Studio & Workflow Orchestrator
  app.get(["/studio", "/agents"], (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "multi_agent_studio.html"));
  });

  // 8. SellerHub User / Buyer Dashboard & Live Order Tracking
  app.get(["/user/dashboard", "/customer/dashboard", "/user", "/customer", "/my-orders", "/orders/track"], (req, res) => {
    sendDesign(res, "user_dashboard.html", true);
  });

  // Health check endpoint for VPS / Docker monitoring
  app.get("/health", publicApiLimiter, (req, res) => {
    const mem = process.memoryUsage();
    res.json({
      status: "UP",
      app: "SellerHub Bharat OS",
      uptime: process.uptime(),
      memoryRssMb: Math.round(mem.rss / 1024 / 1024),
      agentsActive: orchestrator.getAgentSummary().filter((a) => a.enabled).length,
      supabase: isSupabaseConfigured()
    });
  });

  app.get("/logistics", (req, res) => {
    res.sendFile(path.join(DESIGNS_DIR, "logistics.html"));
  });

  app.use("/", onboardingRoutes);
  app.use("/", storeSelectionRoutes);
  app.use("/", dashboardRoutes);
  app.use("/", catalogRoutes);
  app.use("/", collectionRoutes);
  app.use("/", externalIngestionRoutes);
  app.use("/api", customerRoutes);
  app.use("/api", transactionRoutes);
  app.use("/api", externalSyncRoutes);
  app.use("/api", editorRoutes);
  app.use("/api", analyticsRouter);
  app.use("/api", apiRoutes);
  app.use(apiNotFoundHandler);
  app.use(errorHandler);

  return app;
}

if (process.argv[1]?.includes("server.ts") || process.argv[1]?.includes("server.js")) {
  const app = createApp();
  app.listen(config.port, "0.0.0.0", () => {
    console.log(`================================================================`);
    console.log(`🚀 SellerHub Multi-Agent E-Commerce Platform Online!`);
    console.log(`📍 Port: http://localhost:${config.port}`);
    console.log(`🌐 Landing Page:       http://localhost:${config.port}/`);
    console.log(`🛍️ Storefront:        http://localhost:${config.port}/store/artisancrafts`);
    console.log(`📦 Product Detail:    http://localhost:${config.port}/product/prod_diya_01`);
    console.log(`💼 Seller Dashboard:  http://localhost:${config.port}/seller`);
    console.log(`🎨 Typography Studio: http://localhost:${config.port}/seller/typography`);
    console.log(`🎭 20-Theme Studio:  http://localhost:${config.port}/seller/themes`);
    console.log(`🛡️ SuperAdmin Console: http://localhost:${config.port}/admin`);
    console.log(`🤖 Multi-Agent Studio: http://localhost:${config.port}/studio`);
    console.log(`⚡ Free Dev APIs:     http://localhost:${config.port}/api/free-resources`);
    console.log(`🔌 MCP Server:        npm run mcp`);
    console.log(`================================================================`);
  });
}

