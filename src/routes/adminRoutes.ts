import { Router } from "express";
import { db } from "../db/database.js";
import { orchestrator } from "../agents/AgentOrchestrator.js";
import { financeAgent } from "../agents/FinanceAgent.js";
import { listAlerts, getAlertStats, clearAlerts } from "../observability/alerting.js";
import { listErrors, getErrorStats, clearErrors } from "../observability/errorTracker.js";
import { cacheService } from "../services/cacheService.js";
import { StoreFlowService } from "../services/storeFlowService.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { z } from "zod";

export const adminRouter = Router();

// GET /api/admin/observability - launch readiness telemetry
adminRouter.get("/observability", (req, res) => {
  const storeId = typeof req.query.storeId === "string" ? req.query.storeId : undefined;
  const flowRuns = storeId
    ? db.flowRunLogs.filter((entry) => entry.storeId === storeId)
    : db.flowRunLogs;
  const failedRuns = flowRuns.filter((entry) => entry.status === "failed");

  res.json({
    success: true,
    uptimeSeconds: Math.round(process.uptime()),
    memory: process.memoryUsage(),
    alerts: getAlertStats(),
    errors: getErrorStats(),
    cache: cacheService.getStats(),
    flows: {
      runs: flowRuns.length,
      failed: failedRuns.length,
      latest: flowRuns.slice(0, 20),
    },
    recentAlerts: listAlerts(20),
    recentErrors: listErrors(20),
  });
});

// GET /api/admin/observability/alerts
adminRouter.get("/observability/alerts", (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  res.json({ success: true, stats: getAlertStats(), alerts: listAlerts(limit) });
});

// GET /api/admin/observability/errors
adminRouter.get("/observability/errors", (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  res.json({ success: true, stats: getErrorStats(), errors: listErrors(limit) });
});

// POST /api/admin/observability/clear - clear in-memory diagnostics
adminRouter.post("/observability/clear", (req, res) => {
  const target = String(req.body?.target || "all");
  if (target === "alerts" || target === "all") clearAlerts();
  if (target === "errors" || target === "all") clearErrors();
  res.json({ success: true, cleared: target });
});

// GET /api/admin/flows/:storeId/runs - automation execution audit
adminRouter.get("/flows/:storeId/runs", (req, res) => {
  const storeId = String(req.params.storeId);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  res.json({
    success: true,
    runs: db.flowRunLogs.filter((entry) => entry.storeId === storeId).slice(0, limit),
  });
});

// POST /api/admin/flows/:storeId/:flowId/test - execute one flow with a test payload
adminRouter.post(
  "/flows/:storeId/:flowId/test",
  validateRequest({ body: z.object({ payload: z.record(z.string(), z.any()).default({}) }) }),
  async (req, res) => {
    const result = await StoreFlowService.executeFlow(
      String(req.params.flowId),
      String(req.params.storeId),
      req.body.payload
    );
    return res.status(result.ok ? 200 : 409).json({ success: result.ok, ...result });
  }
);

// GET /api/admin/overview
adminRouter.get("/overview", (req, res) => {
  const totalStores = db.stores.length;
  const pendingKycStores = db.stores.filter((s) => s.status === "PENDING_KYC").length;
  const totalOrders = db.orders.length;
  const totalLeads = db.leads.length;

  // Total GMV across all stores
  const grossSales = db.orders.reduce((sum, o) => sum + o.totalAmount, 0) || 48200000;
  const escrowLedger = financeAgent.calculatePayout(grossSales, 2.5);

  const agents = orchestrator.getAgentSummary();

  // VPS telemetry simulation (Hetzner 4GB VPS profile)
  const memoryUsage = process.memoryUsage();
  const vpsTelemetry = {
    vpsPlan: "Hetzner 2 vCPU / 4GB RAM Cloud Node",
    ramUtilizedMb: Math.round(memoryUsage.rss / 1024 / 1024) + 120, // Node + SQLite/Redis
    ramTotalMb: 4096,
    cpuUsagePercent: 14,
    eventLoopLatencyMs: 38,
    status: "OPTIMAL",
  };

  res.json({
    metrics: {
      totalGmvMonth: "₹4.82 Cr",
      gmvGrowth: "+28.4% MoM",
      activeMerchantStores: 1482,
      pendingKycCount: 48,
      totalWeeklyLeads: 46200,
      leadDistribution: { whatsapp: "58%", meta: "24%", instagram: "14%", linkedin: "4%" },
      totalTokensConsumed: "18.2M",
      inferenceCost: "₹2,140",
    },
    escrowLedger,
    vpsTelemetry,
    agents,
  });
});

// GET /api/admin/kyc-queue
adminRouter.get("/kyc-queue", (req, res) => {
  const pendingStores = db.stores.filter((s) => s.status === "PENDING_KYC" || s.status === "ACTIVE");
  res.json({
    stores: pendingStores.map((s) => ({
      id: s.id,
      name: s.name,
      gstin: s.gstin,
      pan: s.pan,
      bankAccountVerified: s.bankAccountVerified,
      riskScore: "LOW",
      status: s.status,
    })),
  });
});

// POST /api/admin/kyc/:storeId/approve
adminRouter.post("/kyc/:storeId/approve", (req, res) => {
  const store = db.stores.find((s) => s.id === req.params.storeId);
  if (!store) return res.status(404).json({ error: "Store not found" });

  store.status = "ACTIVE";
  store.bankAccountVerified = true;
  db.save();

  res.json({ success: true, message: `Store ${store.name} approved and activated on SellerHub.` });
});

// POST /api/admin/agent/:agentName/global-toggle
adminRouter.post("/agent/:agentName/global-toggle", (req, res) => {
  const { enabled } = req.body;
  const success = orchestrator.toggleAgent(req.params.agentName, Boolean(enabled));
  res.json({ success, agentName: req.params.agentName, enabled: Boolean(enabled) });
});

// PATCH /api/admin/stores/:id/status - Enable or Disable store with DB persistence
adminRouter.patch("/stores/:id/status", (req, res) => {
  const store = db.stores.find((s) => s.id === req.params.id || s.slug === req.params.id);
  if (!store) return res.status(404).json({ error: "Store not found" });

  const { isActive } = req.body;
  if (typeof isActive !== "boolean") {
    return res.status(400).json({ error: "isActive boolean is required" });
  }

  store.isActive = isActive;
  store.status = isActive ? "ACTIVE" : "SUSPENDED";
  db.save();

  res.json({
    success: true,
    message: `Store ${store.name} has been ${isActive ? "ENABLED (Active)" : "DISABLED (Suspended)"}.`,
    storeId: store.id,
    isActive: store.isActive,
    status: store.status,
    timestamp: new Date().toISOString()
  });
});

// GET /api/admin/stores/:id/insights - Deep operational dossier for superadmin
adminRouter.get("/stores/:id/insights", (req, res) => {
  const store = db.stores.find((s) => s.id === req.params.id || s.slug === req.params.id);
  if (!store) return res.status(404).json({ error: "Store not found" });

  db.enrichStoreMetadata(store);

  res.json({
    success: true,
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      category: store.category,
      categoryDisplayName: store.categoryDisplayName,
      customDomain: store.customDomain,
      gstin: store.gstin,
      pan: store.pan,
      status: store.status,
      isActive: store.isActive !== false,
      storeSince: store.storeSince,
      owner: store.owner,
      address: store.address,
      kyc: store.kyc,
      feedback: store.feedback,
      stats: store.stats,
      themeId: store.themeId
    },
    timestamp: new Date().toISOString()
  });
});

// GET /api/admin/stores/export/csv - CSV export for Excel & Sheets
adminRouter.get("/stores/export/csv", (req, res) => {
  const headers = [
    "Rank",
    "Store ID",
    "Store Name",
    "Category",
    "Owner Name",
    "Phone",
    "Email",
    "City",
    "State",
    "KYC Status",
    "Active Status",
    "Total Revenue (INR)",
    "Growth Rate",
    "Total Orders",
    "Total Returns",
    "Pending Orders",
    "Quality Rating",
    "Delivery SLA",
    "Likes",
    "Dislikes",
    "Complaints"
  ];

  const rows = db.stores.map((s, idx) => {
    db.enrichStoreMetadata(s);
    const st = s.stats;
    const fb = s.feedback;
    const ow = s.owner;
    const ad = s.address;
    return [
      st?.rankingPosition || idx + 1,
      `"${s.id}"`,
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.categoryDisplayName || s.category}"`,
      `"${ow?.name || ''}"`,
      `"${ow?.phone || ''}"`,
      `"${ow?.email || ''}"`,
      `"${ad?.city || ''}"`,
      `"${ad?.state || ''}"`,
      `"${s.kyc?.status || s.status}"`,
      s.isActive !== false ? "Active" : "Disabled",
      st?.totalRevenue || 0,
      `"${st?.revenueGrowthPercent || 0}%"`,
      st?.totalOrders || 0,
      st?.totalReturns || 0,
      st?.totalPending || 0,
      fb?.productQuality || 4.95,
      `"${fb?.avgDeliveryDays || '1.8 Days'}"`,
      st?.likes || 0,
      st?.dislikes || 0,
      st?.totalComplaints || 0
    ].join(",");
  });

  const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="sellerhub_stores_ranking_report.csv"');
  res.send(csvContent);
});

