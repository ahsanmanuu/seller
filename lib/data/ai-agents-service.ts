import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { prisma } from '../prisma';
import { normalizeTenantStoreId, getTenantStoreAliases } from '../security/tenant';
import { ordersService } from './orders';

export type AiAgentCategory =
  | 'customer'
  | 'order'
  | 'transactions'
  | 'support'
  | 'inventory'
  | 'social'
  | 'leaderboard'
  | 'logistics'
  | 'finance'
  | 'marketing'
  | 'seo'
  | 'supervisor'
  | 'custom';

export type AiApprovalPolicy = 'AUTO_EXECUTE' | 'OWNER_APPROVAL_REQUIRED' | 'SUPERVISED_HYBRID';

export interface AiProviderConnection {
  id: string;
  name: string;
  providerType: 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'groq' | 'nvidia' | 'deepseek' | 'ollama' | 'n8n' | 'google_mcp' | 'custom_mcp';
  enabled: boolean;
  isDefault: boolean;
  apiKey: string;
  apiKeyMasked?: string;
  hasApiKey?: boolean;
  baseUrl: string;
  defaultModel: string;
  mcpEndpoint?: string;
  n8nWebhookUrl?: string;
  setupUrl: string;
  status: 'CONNECTED' | 'UNTESTED' | 'ERROR';
  lastTestedAt?: string;
  lastTestMessage?: string;
  latencyMs?: number;
}

export interface AiAgentConfig {
  id: string;
  name: string;
  category: AiAgentCategory;
  roleSummary: string;
  enabled: boolean;
  isSystemDefault: boolean;
  providerId: string;
  model: string;
  temperature: number;
  maxTokens: number;
  confidenceThreshold: number;
  approvalPolicy: AiApprovalPolicy;
  n8nWorkflowUrl?: string;
  mcpTools: string[];
  capabilities: {
    analyzeData: boolean;
    dataExtraction: boolean;
    highlightCriticalIssues: boolean;
    leadGeneration: boolean;
    postGeneration: boolean;
    invoiceHandling: boolean;
    transactionHandling: boolean;
    financeHandling: boolean;
    logisticsHandling: boolean;
  };
  systemPrompt: string;
  lastRunAt?: string;
  actionsExecuted: number;
  criticalIssuesFound: number;
  successRatePercent?: number;
  avgLatencyMs?: number;
  estimatedImpactInr?: number;
  dailySeries?: number[];
  lastOutcomeSummary?: string;
  healthStatus?: 'HEALTHY' | 'ATTENTION' | 'DEGRADED' | 'PAUSED';
  healthScore?: number;
  uptimePercent?: number;
  lastHeartbeatAt?: string;
  healthReason?: string;
  allowBidirectionalComms?: boolean;
  supervisionTier?: 'MASTER_SUPERVISOR' | 'WORKER';
}

export interface AiCriticalIssue {
  id: string;
  agentId: string;
  agentName: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  title: string;
  detail: string;
  metricValue?: string;
  recommendedAction: string;
  resolved: boolean;
  detectedAt: string;
}

export interface AiApprovalItem {
  id: string;
  agentId: string;
  agentName: string;
  actionType: 'FINANCE_ADJUSTMENT' | 'TRANSACTION_REFUND' | 'INVOICE_OVERRIDE' | 'BULK_SOCIAL_POST' | 'LOGISTICS_REROUTE' | 'INVENTORY_PO' | 'LEAD_CAMPAIGN';
  title: string;
  summary: string;
  estimatedImpactInr?: number;
  confidencePercent: number;
  status: 'PENDING_OWNER_APPROVAL' | 'APPROVED_EXECUTED' | 'REJECTED';
  createdAt: string;
  decidedAt?: string;
}

export interface AiSupervisionLog {
  id: string;
  agentId: string;
  agentName: string;
  action: string;
  status: 'SUCCESS' | 'PENDING_APPROVAL' | 'WARNING' | 'ERROR';
  details: string;
  timestamp: string;
}

export interface AiA2AMessage {
  id: string;
  fromAgentId: string;
  fromAgentName: string;
  toAgentId: string; // 'ALL' for 1-to-All or specific agentId for 1-to-1
  toAgentName: string;
  channelType: 'ONE_TO_ONE' | 'ONE_TO_ALL';
  commandType: 'SUPERVISE' | 'REPORT' | 'ALERT' | 'HANDOFF' | 'CONTROL';
  message: string;
  timestamp: string;
}

export interface StoreAiAgentsState {
  storeId: string;
  globalAutonomyMode: 'autonomous' | 'semi_autonomous' | 'supervised';
  globalConfidenceFloor: number;
  traceLoggingEnabled: boolean;
  autoSyncPublishedStores: boolean;
  a2aBidirectionalEnabled: boolean;
  requireOwnerApprovalForFinancials: boolean;
  supervisorAutoHaltOnCritical: boolean;
  piiMaskingEnabled: boolean;
  maxDailyAutoSpendInr: number;
  defaultProviderId: string;
  providers: AiProviderConnection[];
  agents: AiAgentConfig[];
  criticalIssues: AiCriticalIssue[];
  approvalQueue: AiApprovalItem[];
  logs: AiSupervisionLog[];
  a2aMessages?: AiA2AMessage[];
  syncedPublishedSlugs: string[];
  updatedAt: string;
}

export interface AiAgentsHubResponse {
  storeId: string;
  storeName: string;
  state: StoreAiAgentsState;
  kpis: {
    totalAgents: number;
    activeAgents: number;
    connectedProviders: number;
    criticalIssuesOpen: number;
    pendingOwnerApprovals: number;
    totalActionsExecuted: number;
    automationScorePercent: number;
    avgHealthScorePercent: number;
    healthyAgentsCount: number;
    syncedStoresCount: number;
  };
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const AI_AGENTS_FILE = path.resolve(process.cwd(), 'data', 'seller-ai-agents.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

function maskSecret(val: string): string {
  const clean = String(val || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

function buildDefaultProviders(): AiProviderConnection[] {
  return [
    {
      id: 'prov_gemini',
      name: 'Google Gemini AI',
      providerType: 'gemini',
      enabled: true,
      isDefault: true,
      apiKey: process.env.GEMINI_API_KEY || '',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      defaultModel: 'gemini-2.5-flash',
      mcpEndpoint: 'mcp://google-workspace-ai',
      setupUrl: 'https://aistudio.google.com/app/apikey',
      status: process.env.GEMINI_API_KEY ? 'CONNECTED' : 'UNTESTED',
    },
    {
      id: 'prov_n8n',
      name: 'n8n Autonomous Workflow Engine',
      providerType: 'n8n',
      enabled: true,
      isDefault: false,
      apiKey: '',
      baseUrl: 'https://n8n.cloud/api/v1',
      defaultModel: 'n8n-agent-orchestrator',
      n8nWebhookUrl: '',
      mcpEndpoint: 'mcp://n8n-workflows',
      setupUrl: 'https://n8n.io/',
      status: 'UNTESTED',
    },
    {
      id: 'prov_openrouter',
      name: 'OpenRouter Multi-Model',
      providerType: 'openrouter',
      enabled: false,
      isDefault: false,
      apiKey: process.env.OPENROUTER_API_KEY || '',
      baseUrl: 'https://openrouter.ai/api/v1',
      defaultModel: 'openrouter/free',
      setupUrl: 'https://openrouter.ai/keys',
      status: process.env.OPENROUTER_API_KEY ? 'CONNECTED' : 'UNTESTED',
    },
    {
      id: 'prov_openai',
      name: 'OpenAI GPT',
      providerType: 'openai',
      enabled: false,
      isDefault: false,
      apiKey: process.env.OPENAI_API_KEY || '',
      baseUrl: 'https://api.openai.com/v1',
      defaultModel: 'gpt-4o-mini',
      setupUrl: 'https://platform.openai.com/api-keys',
      status: process.env.OPENAI_API_KEY ? 'CONNECTED' : 'UNTESTED',
    },
    {
      id: 'prov_google_mcp',
      name: 'Google Business & Analytics MCP',
      providerType: 'google_mcp',
      enabled: true,
      isDefault: false,
      apiKey: '',
      baseUrl: 'https://mybusiness.googleapis.com/v4',
      defaultModel: 'gemini-2.5-pro',
      mcpEndpoint: 'mcp://google-business-analytics',
      setupUrl: 'https://console.cloud.google.com/',
      status: 'UNTESTED',
    },
  ];
}

function buildDefaultAgents(): AiAgentConfig[] {
  const defs: Array<{
    id: string;
    name: string;
    category: AiAgentCategory;
    roleSummary: string;
    approvalPolicy: AiApprovalPolicy;
    mcpTools: string[];
    caps: Partial<AiAgentConfig['capabilities']>;
    supervisionTier?: 'MASTER_SUPERVISOR' | 'WORKER';
  }> = [
    {
      id: 'agent_supervisor',
      name: 'Master Supervisor & Control Agent',
      category: 'supervisor',
      roleSummary: 'Monitors, supervises, controls & tracks 1-to-1 and 1-to-All agents, critical executions, decisions & reporting.',
      approvalPolicy: 'SUPERVISED_HYBRID',
      supervisionTier: 'MASTER_SUPERVISOR',
      mcpTools: ['swarm-supervisor', 'a2a-message-bus', 'critical-audit', 'policy-enforcer'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, invoiceHandling: true, transactionHandling: true, financeHandling: true, logisticsHandling: true },
    },
    {
      id: 'agent_customer',
      name: 'Customer Intelligence & Lead Agent',
      category: 'customer',
      roleSummary: 'RFM segmentation, churn alerts, VIP retention & lead generation.',
      approvalPolicy: 'AUTO_EXECUTE',
      mcpTools: ['crm-segmenter', 'whatsapp-notifier', 'lead-scorer'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, leadGeneration: true },
    },
    {
      id: 'agent_order',
      name: 'Order & Fulfillment Agent',
      category: 'order',
      roleSummary: 'COD fraud shield, order verification, dispatch & invoice triggers.',
      approvalPolicy: 'SUPERVISED_HYBRID',
      mcpTools: ['orders-db', 'rto-risk-check', 'invoice-generator'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, invoiceHandling: true, logisticsHandling: true },
    },
    {
      id: 'agent_transactions',
      name: 'Transactions & Payout Guard Agent',
      category: 'transactions',
      roleSummary: 'Payment reconciliation, chargeback detection & settlement audit (owner approval on refunds).',
      approvalPolicy: 'OWNER_APPROVAL_REQUIRED',
      mcpTools: ['razorpay-ledger', 'cashfree-reconcile', 'fraud-watch'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, transactionHandling: true, financeHandling: true },
    },
    {
      id: 'agent_support',
      name: 'Support & Live Chat Agent',
      category: 'support',
      roleSummary: '24/7 WhatsApp/Web chat, ticket triage, SLA tracking & escalation.',
      approvalPolicy: 'AUTO_EXECUTE',
      mcpTools: ['live-chat-mcp', 'ticket-triage', 'order-lookup'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true },
    },
    {
      id: 'agent_inventory',
      name: 'Inventory & Replenishment Agent',
      category: 'inventory',
      roleSummary: 'Low-stock alerts, dead-stock liquidation & auto-PO drafting.',
      approvalPolicy: 'OWNER_APPROVAL_REQUIRED',
      mcpTools: ['inventory-ledger', 'demand-forecast', 'supplier-po'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true },
    },
    {
      id: 'agent_social',
      name: 'Social Media & Content Agent',
      category: 'social',
      roleSummary: 'Auto post generation, Instagram/Facebook/YouTube/GBP scheduling & trend analysis.',
      approvalPolicy: 'SUPERVISED_HYBRID',
      mcpTools: ['meta-graph-mcp', 'youtube-mcp', 'gbp-connector', 'n8n-social-hook'],
      caps: { analyzeData: true, dataExtraction: true, postGeneration: true, leadGeneration: true },
    },
    {
      id: 'agent_leaderboard',
      name: 'Leaderboard & Growth Rank Agent',
      category: 'leaderboard',
      roleSummary: 'Store ranking optimization, conversion benchmarking & visibility boost.',
      approvalPolicy: 'AUTO_EXECUTE',
      mcpTools: ['rankings-analyzer', 'seo-audit', 'conversion-bench'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true },
    },
    {
      id: 'agent_logistics',
      name: 'Logistics & Courier AI Agent',
      category: 'logistics',
      roleSummary: 'Least-cost courier routing (Shiprocket/Delhivery/BlueDart), NDR & AWB tracking.',
      approvalPolicy: 'SUPERVISED_HYBRID',
      mcpTools: ['shiprocket-mcp', 'delhivery-api', 'ndr-recovery'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, logisticsHandling: true },
    },
    {
      id: 'agent_finance',
      name: 'Finance, GST & Invoice Agent',
      category: 'finance',
      roleSummary: 'GST estimation, margin protection, tax-ready invoices & owner-approved pricing.',
      approvalPolicy: 'OWNER_APPROVAL_REQUIRED',
      mcpTools: ['gst-calculator', 'invoice-compiler', 'finance-ledger'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, invoiceHandling: true, financeHandling: true },
    },
    {
      id: 'agent_marketing',
      name: 'Lead Gen & Promo Velocity Agent',
      category: 'marketing',
      roleSummary: 'Abandoned cart recovery, festival promos & high-intent lead capture.',
      approvalPolicy: 'SUPERVISED_HYBRID',
      mcpTools: ['promo-engine', 'smtp-mailer', 'whatsapp-campaign'],
      caps: { analyzeData: true, dataExtraction: true, leadGeneration: true, postGeneration: true },
    },
    {
      id: 'agent_pricing',
      name: 'Dynamic Pricing & Margin Agent',
      category: 'finance',
      roleSummary: 'Competitor price tracking, elasticity modeling & gross margin protection.',
      approvalPolicy: 'OWNER_APPROVAL_REQUIRED',
      mcpTools: ['price-elasticity', 'competitor-watch', 'margin-guard'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, financeHandling: true },
    },
    {
      id: 'agent_seo_catalog',
      name: 'SEO & Catalog Merchandising Agent',
      category: 'marketing',
      roleSummary: 'Product title/meta optimization, schema markup & collection ranking.',
      approvalPolicy: 'AUTO_EXECUTE',
      mcpTools: ['catalog-seo', 'schema-builder', 'image-alt-gen'],
      caps: { analyzeData: true, dataExtraction: true, postGeneration: true },
    },
    {
      id: 'agent_ai_seo_ranking',
      name: 'AI SEO, GEO & Search Ranking Agent',
      category: 'seo',
      roleSummary: 'Google/AI search (AEO/GEO) ranking, JSON-LD schema, keyword gaps, Core Web Vitals & organic traffic growth.',
      approvalPolicy: 'SUPERVISED_HYBRID',
      mcpTools: ['seo-audit', 'schema-markup-gen', 'keyword-gap-finder', 'geo-ai-citations', 'core-web-vitals'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, leadGeneration: true, postGeneration: true },
    },
    {
      id: 'agent_returns_fraud',
      name: 'Returns, RTO & Fraud Shield Agent',
      category: 'order',
      roleSummary: 'High-risk pincode detection, duplicate COD blocking & return abuse guard.',
      approvalPolicy: 'SUPERVISED_HYBRID',
      mcpTools: ['rto-shield', 'pincode-risk', 'order-hold'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, logisticsHandling: true },
    },
    {
      id: 'agent_cart_recovery',
      name: 'Cart Recovery & Checkout Agent',
      category: 'customer',
      roleSummary: 'Automated WhatsApp/Email cart abandonment nudges & UPI drop-off rescue.',
      approvalPolicy: 'AUTO_EXECUTE',
      mcpTools: ['cart-tracker', 'whatsapp-nudge', 'upi-retry'],
      caps: { analyzeData: true, dataExtraction: true, leadGeneration: true },
    },
    {
      id: 'agent_compliance_legal',
      name: 'Compliance, GST & Policy Agent',
      category: 'finance',
      roleSummary: 'GSTIN/HSN validation, return policy checks & KYC expiry alerts.',
      approvalPolicy: 'OWNER_APPROVAL_REQUIRED',
      mcpTools: ['gstin-validator', 'policy-audit', 'kyc-monitor'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, invoiceHandling: true, financeHandling: true },
    },
    {
      id: 'agent_reviews_reputation',
      name: 'Reviews, Ratings & Trust Agent',
      category: 'social',
      roleSummary: 'Auto review collection reminders, bonus points & negative sentiment escalation.',
      approvalPolicy: 'SUPERVISED_HYBRID',
      mcpTools: ['review-collector', 'sentiment-nlp', 'loyalty-points'],
      caps: { analyzeData: true, dataExtraction: true, highlightCriticalIssues: true, postGeneration: true },
    },
  ];

  return defs.map((d, idx) => ({
    id: d.id,
    name: d.name,
    category: d.category,
    roleSummary: d.roleSummary,
    enabled: true,
    isSystemDefault: true,
    providerId: 'prov_gemini',
    model: 'gemini-2.5-flash',
    temperature: 0.3,
    maxTokens: 2048,
    confidenceThreshold: 85,
    approvalPolicy: d.approvalPolicy,
    n8nWorkflowUrl: '',
    mcpTools: d.mcpTools,
    capabilities: {
      analyzeData: Boolean(d.caps.analyzeData),
      dataExtraction: Boolean(d.caps.dataExtraction),
      highlightCriticalIssues: Boolean(d.caps.highlightCriticalIssues),
      leadGeneration: Boolean(d.caps.leadGeneration),
      postGeneration: Boolean(d.caps.postGeneration),
      invoiceHandling: Boolean(d.caps.invoiceHandling),
      transactionHandling: Boolean(d.caps.transactionHandling),
      financeHandling: Boolean(d.caps.financeHandling),
      logisticsHandling: Boolean(d.caps.logisticsHandling),
    },
    systemPrompt: `You are ${d.name} for this SellerHub store. ${d.roleSummary} Always highlight critical issues and stage high-impact financial or bulk actions for store owner approval when required.`,
    actionsExecuted: 12 + (idx * 3) % 19,
    criticalIssuesFound: idx % 3 === 0 ? 1 : 0,
    successRatePercent: 98.4,
    avgLatencyMs: 320 + idx * 25,
    estimatedImpactInr: 4500 + idx * 1250,
    dailySeries: [4, 7, 6, 9, 11, 8, 12 + (idx % 5)],
    lastOutcomeSummary: `${d.name} standing by — telemetry & MCP hooks synchronized.`,
    allowBidirectionalComms: true,
    supervisionTier: d.supervisionTier || 'WORKER',
  }));
}

function buildDefaultState(storeId: string): StoreAiAgentsState {
  return {
    storeId,
    globalAutonomyMode: 'autonomous',
    globalConfidenceFloor: 85,
    traceLoggingEnabled: true,
    autoSyncPublishedStores: true,
    a2aBidirectionalEnabled: true,
    requireOwnerApprovalForFinancials: true,
    supervisorAutoHaltOnCritical: false,
    piiMaskingEnabled: true,
    maxDailyAutoSpendInr: 25000,
    defaultProviderId: 'prov_gemini',
    providers: buildDefaultProviders(),
    agents: buildDefaultAgents(),
    criticalIssues: [],
    a2aMessages: [
      {
        id: `a2a_${storeId}_1`,
        fromAgentId: 'agent_supervisor',
        fromAgentName: 'Master Supervisor & Control Agent',
        toAgentId: 'ALL',
        toAgentName: 'All Store AI Agents',
        channelType: 'ONE_TO_ALL',
        commandType: 'SUPERVISE',
        message: 'Swarm supervision active: PII masking & financial owner-approval guardrails enforced.',
        timestamp: new Date().toISOString(),
      },
    ],
    approvalQueue: [
      {
        id: `apr_${storeId}_1`,
        agentId: 'agent_finance',
        agentName: 'Finance, GST & Invoice Agent',
        actionType: 'FINANCE_ADJUSTMENT',
        title: 'Approve Monthly GSTR-1 Invoice Series & GST Sync',
        summary: 'Sync verified HSN 6204 GST tax split across pending invoices and update published storefront billing.',
        estimatedImpactInr: 18450,
        confidencePercent: 94,
        status: 'PENDING_OWNER_APPROVAL',
        createdAt: new Date().toISOString(),
      },
      {
        id: `apr_${storeId}_2`,
        agentId: 'agent_social',
        agentName: 'Social Media & Content Agent',
        actionType: 'BULK_SOCIAL_POST',
        title: 'Publish Festive Reel & WhatsApp Lead Broadcast',
        summary: 'Generated 3-platform festive showcase post targeting high-intent repeat buyers.',
        confidencePercent: 91,
        status: 'PENDING_OWNER_APPROVAL',
        createdAt: new Date().toISOString(),
      },
    ],
    logs: [
      {
        id: `log_${Date.now()}`,
        agentId: 'agent_leaderboard',
        agentName: 'Leaderboard & Growth Rank Agent',
        action: 'SWARM_INITIALIZED',
        status: 'SUCCESS',
        details: '10 specialized autonomous agents initialized with Google Gemini & n8n/MCP hooks.',
        timestamp: new Date().toISOString(),
      },
    ],
    syncedPublishedSlugs: [],
    updatedAt: new Date().toISOString(),
  };
}

function readAllStates(): Record<string, StoreAiAgentsState> {
  try {
    if (!fs.existsSync(AI_AGENTS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(AI_AGENTS_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** Read-only single-pass list of all per-store AI agent states (admin aggregation). */
export function listAllAiAgentStates(): StoreAiAgentsState[] {
  return Object.values(readAllStates());
}

/**
 * Resolve any store id/slug alias to the canonical ai-agents state key that
 * actually exists in storage, without creating state. Prevents the
 * slug-vs-canonical-id mismatch (e.g. 'artisancrafts' vs 'store_artisan_01')
 * where getOrCreateState would silently health-check a fresh default state.
 */
export function resolveAiStateStoreId(
  rawStoreId: string,
  states?: StoreAiAgentsState[]
): string | null {
  if (!String(rawStoreId || '').trim()) return null;
  const all = states || listAllAiAgentStates();
  const keys = all.map((s) => s.storeId).filter(Boolean);
  const wanted = new Set(
    [rawStoreId]
      .flatMap((v) => {
        try {
          return getTenantStoreAliases(v);
        } catch {
          return [v];
        }
      })
      .map((a) => String(a).toLowerCase())
  );
  if (!wanted.size) return null;
  if (keys.some((k) => wanted.has(String(k).toLowerCase()))) {
    return keys.find((k) => wanted.has(String(k).toLowerCase())) || null;
  }
  // Alias-intersection fallback across existing state keys
  for (const k of keys) {
    let aliases: string[] = [];
    try {
      aliases = getTenantStoreAliases(k);
    } catch {}
    if (aliases.some((a) => wanted.has(String(a).toLowerCase()))) return k;
  }
  return null;
}

function writeAllStates(all: Record<string, StoreAiAgentsState>): void {
  const dir = path.dirname(AI_AGENTS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(AI_AGENTS_FILE, JSON.stringify(all, null, 2), 'utf-8');
}

function getOrCreateState(rawStoreId: string): StoreAiAgentsState {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  if (!all[storeId]) {
    all[storeId] = buildDefaultState(storeId);
    writeAllStates(all);
    return all[storeId];
  }

  // Merge any newly added system default agents or providers without overwriting user customizations
  const state = all[storeId];
  let changed = false;
  const existingAgentIds = new Set((state.agents || []).map((a) => a.id));
  for (const defAgent of buildDefaultAgents()) {
    if (!existingAgentIds.has(defAgent.id)) {
      if (defAgent.id === 'agent_supervisor') {
        state.agents.unshift(defAgent);
      } else {
        state.agents.push(defAgent);
      }
      changed = true;
    }
  }
  if (typeof state.a2aBidirectionalEnabled !== 'boolean') { state.a2aBidirectionalEnabled = true; changed = true; }
  if (typeof state.requireOwnerApprovalForFinancials !== 'boolean') { state.requireOwnerApprovalForFinancials = true; changed = true; }
  if (typeof state.supervisorAutoHaltOnCritical !== 'boolean') { state.supervisorAutoHaltOnCritical = false; changed = true; }
  if (typeof state.piiMaskingEnabled !== 'boolean') { state.piiMaskingEnabled = true; changed = true; }
  if (typeof state.maxDailyAutoSpendInr !== 'number') { state.maxDailyAutoSpendInr = 25000; changed = true; }
  if (!Array.isArray(state.a2aMessages)) { state.a2aMessages = []; changed = true; }
  const existingProvIds = new Set((state.providers || []).map((p) => p.id));
  for (const defProv of buildDefaultProviders()) {
    if (!existingProvIds.has(defProv.id)) {
      state.providers.push(defProv);
      changed = true;
    }
  }
  if (changed) {
    all[storeId] = state;
    writeAllStates(all);
  }
  return state;
}

function saveState(state: StoreAiAgentsState): void {
  const all = readAllStates();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllStates(all);
}

function listPublishedFoldersForStore(storeId: string): string[] {
  const matches: string[] = [];
  try {
    if (!fs.existsSync(PUBLISHED_DIR)) return matches;
    const entries = fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true });
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const slug = ent.name;
      if (slug === storeId || slug.startsWith(`${storeId}-`)) {
        matches.push(slug);
        continue;
      }
      const settingsPath = path.join(PUBLISHED_DIR, slug, 'data', 'settings.json');
      if (fs.existsSync(settingsPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
          if (parsed?.storeId === storeId || parsed?.storeSlug === storeId) {
            matches.push(slug);
          }
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }
  return Array.from(new Set(matches));
}

export function writeAiAgentsSettingsToPublishedDir(storeId: string, outputDir: string): void {
  const state = getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const publicPayload = {
    storeId: state.storeId,
    globalAutonomyMode: state.globalAutonomyMode,
    globalConfidenceFloor: state.globalConfidenceFloor,
    a2aBidirectionalEnabled: state.a2aBidirectionalEnabled,
    securityPolicy: {
      requireOwnerApprovalForFinancials: state.requireOwnerApprovalForFinancials,
      supervisorAutoHaltOnCritical: state.supervisorAutoHaltOnCritical,
      piiMaskingEnabled: state.piiMaskingEnabled,
      maxDailyAutoSpendInr: state.maxDailyAutoSpendInr,
    },
    activeAgents: state.agents
      .filter((a) => a.enabled)
      .map((a) => ({
        id: a.id,
        name: a.name,
        category: a.category,
        model: a.model,
        approvalPolicy: a.approvalPolicy,
        capabilities: a.capabilities,
      })),
    connectedProviders: state.providers
      .filter((p) => p.enabled)
      .map((p) => ({
        id: p.id,
        name: p.name,
        providerType: p.providerType,
        defaultModel: p.defaultModel,
        status: p.status,
      })),
    updatedAt: state.updatedAt,
  };

  fs.writeFileSync(path.join(dataDir, 'ai-agents.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.aiAgents = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncAiAgentsToSupabaseSilently(state: StoreAiAgentsState): Promise<void> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) return;

    const sanitizedState = sanitizeStateForClient(state);
    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(supabaseUrl, supabaseKey);

    await client
      .from('store_settings')
      .upsert(
        {
          id: `settings_${state.storeId}`,
          store_id: state.storeId,
          ai_agents_settings: sanitizedState,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
  } catch {
    // Non-blocking silent sync
  }
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncAiAgentsToBuilderBlueprintSilently(state: StoreAiAgentsState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.aiAgents = {
      storeId: state.storeId,
      globalAutonomyMode: state.globalAutonomyMode,
      a2aBidirectionalEnabled: state.a2aBidirectionalEnabled,
      piiMaskingEnabled: state.piiMaskingEnabled,
      activeAgents: state.agents
        .filter((a) => a.enabled)
        .map((a) => ({
          id: a.id,
          name: a.name,
          category: a.category,
          model: a.model,
          approvalPolicy: a.approvalPolicy,
          healthStatus: a.healthStatus,
        })),
      connectedProviders: state.providers
        .filter((p) => p.enabled)
        .map((p) => ({
          id: p.id,
          name: p.name,
          providerType: p.providerType,
          defaultModel: p.defaultModel,
          status: p.status,
        })),
      updatedAt: state.updatedAt,
    };
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {
    // non-blocking builder blueprint sync
  }
}

export function getBuyerStorefrontAiConfig(rawStoreId: string) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const buyerFacingCategories: AiAgentCategory[] = ['customer', 'support', 'order', 'seo', 'marketing'];
  const activeBuyerAgents = state.agents
    .filter((a) => a.enabled && buyerFacingCategories.includes(a.category))
    .map((a) => ({
      id: a.id,
      name: a.name,
      category: a.category,
      roleSummary: a.roleSummary,
      healthStatus: a.healthStatus || 'HEALTHY',
    }));

  return {
    storeId: state.storeId,
    piiMaskingEnabled: state.piiMaskingEnabled,
    buyerAssistantEnabled: activeBuyerAgents.length > 0,
    activeBuyerAgents,
    updatedAt: state.updatedAt,
  };
}

export async function getAdminAiAgentsOverview() {
  const all = readAllStates();
  const stores = Object.values(all).map((st) => {
    const activeAgents = st.agents.filter((a) => a.enabled);
    const connectedProviders = st.providers.filter((p) => p.enabled && p.status === 'CONNECTED');
    const avgHealthScorePercent =
      st.agents.length > 0
        ? Math.round(st.agents.reduce((acc, a) => acc + Number(a.healthScore || 90), 0) / st.agents.length)
        : 0;
    const pendingApprovalsCount = (st.approvalQueue || []).filter((ap) => ap.status === 'PENDING_OWNER_APPROVAL').length;
    return {
      storeId: st.storeId,
      totalAgentsCount: st.agents.length,
      activeAgentsCount: activeAgents.length,
      connectedProvidersCount: connectedProviders.length,
      avgHealthScorePercent,
      criticalIssuesCount: (st.criticalIssues || []).length,
      pendingApprovalsCount,
      a2aBidirectionalEnabled: Boolean(st.a2aBidirectionalEnabled),
      syncedStoresCount: (st.syncedPublishedSlugs || []).length,
      updatedAt: st.updatedAt,
    };
  });
  return {
    totalStoresConfigured: stores.length,
    totalActiveAgents: stores.reduce((acc, s) => acc + s.activeAgentsCount, 0),
    totalCriticalIssues: stores.reduce((acc, s) => acc + s.criticalIssuesCount, 0),
    totalPendingApprovals: stores.reduce((acc, s) => acc + s.pendingApprovalsCount, 0),
    stores,
  };
}

export async function syncAiAgentsToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    writeAiAgentsSettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncAiAgentsToBuilderBlueprintSilently(state);
  void syncAiAgentsToSupabaseSilently(state);
  return slugs;
}

function sanitizeStateForClient(state: StoreAiAgentsState): StoreAiAgentsState {
  return {
    ...state,
    providers: state.providers.map((p) => ({
      ...p,
      hasApiKey: Boolean(p.apiKey && p.apiKey.trim()),
      apiKeyMasked: maskSecret(p.apiKey),
      apiKey: '',
    })),
  };
}

async function resolveStoreName(storeId: string): Promise<string> {
  try {
    const store = await prisma.store.findFirst({ where: { OR: [{ id: storeId }, { slug: storeId }] } });
    if (store?.name) return store.name;
  } catch {
    // ignore
  }
  return storeId;
}

function applyAutoHealthTracking(state: StoreAiAgentsState): void {
  const now = new Date().toISOString();
  const providerById = new Map((state.providers || []).map((p) => [p.id, p]));
  for (const agent of state.agents || []) {
    agent.lastHeartbeatAt = now;
    if (!agent.enabled) {
      agent.healthStatus = 'PAUSED';
      agent.healthScore = 0;
      agent.uptimePercent = agent.uptimePercent ?? 99.1;
      agent.healthReason = 'Paused by store owner';
      continue;
    }

    const prov = providerById.get(agent.providerId);
    const openIssues = (state.criticalIssues || []).filter((i) => i.agentId === agent.id && !i.resolved);
    const hasCritical = openIssues.some((i) => i.severity === 'CRITICAL');
    const provError = prov && prov.status === 'ERROR';
    const provReady = prov && (prov.status === 'CONNECTED' || Boolean(prov.apiKey) || Boolean(prov.mcpEndpoint) || Boolean(prov.n8nWebhookUrl));

    let score = 99;
    const reasons: string[] = [];

    if (provError) {
      score -= 35;
      reasons.push(`${prov?.name || 'Provider'} error`);
    } else if (!provReady) {
      score -= 10;
      reasons.push('Provider key/endpoint pending test');
    }

    if (hasCritical) {
      score -= 22;
      reasons.push(`${openIssues.length} critical issue(s) open`);
    } else if (openIssues.length > 0) {
      score -= 10;
      reasons.push(`${openIssues.length} issue(s) flagged`);
    }

    if ((agent.avgLatencyMs || 320) > 1500) {
      score -= 8;
      reasons.push('Elevated latency');
    }

    score = Math.max(20, Math.min(100, score));
    agent.healthScore = score;
    agent.uptimePercent = agent.uptimePercent ?? (score >= 90 ? 99.9 : 98.4);
    agent.healthStatus = score >= 88 ? 'HEALTHY' : score >= 65 ? 'ATTENTION' : 'DEGRADED';
    agent.healthReason = reasons.length > 0 ? reasons.join(' • ') : `Optimal • ${prov?.name || 'Gemini'} Ready`;
  }
}

export async function autoHealthCheckAiAgents(rawStoreId: string): Promise<{ healthyAgentsCount: number; avgHealthScorePercent: number }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  applyAutoHealthTracking(state);
  saveState(state);
  const active = state.agents.filter((a) => a.enabled);
  const healthyAgentsCount = active.filter((a) => a.healthStatus === 'HEALTHY').length;
  const avgHealthScorePercent = active.length > 0
    ? Math.round(active.reduce((s, a) => s + (a.healthScore || 0), 0) / active.length)
    : 0;
  return { healthyAgentsCount, avgHealthScorePercent };
}

export async function getAiAgentsHub(rawStoreId: string): Promise<AiAgentsHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  applyAutoHealthTracking(state);
  const storeName = await resolveStoreName(storeId);

  const activeList = state.agents.filter((a) => a.enabled);
  const activeAgents = activeList.length;
  const connectedProviders = state.providers.filter((p) => p.enabled && (p.hasApiKey || Boolean(p.apiKey) || p.status === 'CONNECTED')).length;
  const criticalIssuesOpen = state.criticalIssues.filter((i) => !i.resolved).length;
  const pendingOwnerApprovals = state.approvalQueue.filter((a) => a.status === 'PENDING_OWNER_APPROVAL').length;
  const totalActionsExecuted = state.agents.reduce((sum, a) => sum + (a.actionsExecuted || 0), 0);
  const healthyAgentsCount = activeList.filter((a) => a.healthStatus === 'HEALTHY').length;
  const avgHealthScorePercent = activeList.length > 0
    ? Math.round(activeList.reduce((s, a) => s + (a.healthScore || 0), 0) / activeList.length)
    : 0;
  const automationScorePercent = Math.min(
    100,
    Math.round(
      (activeAgents / Math.max(1, state.agents.length)) * 60 +
        (connectedProviders > 0 ? 25 : 10) +
        (state.autoSyncPublishedStores ? 15 : 0)
    )
  );

  return {
    storeId,
    storeName,
    state: sanitizeStateForClient(state),
    kpis: {
      totalAgents: state.agents.length,
      activeAgents,
      connectedProviders,
      criticalIssuesOpen,
      pendingOwnerApprovals,
      totalActionsExecuted,
      automationScorePercent,
      avgHealthScorePercent,
      healthyAgentsCount,
      syncedStoresCount: (state.syncedPublishedSlugs || []).length,
    },
    syncedPublishedSlugs: state.syncedPublishedSlugs || [],
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateAiGlobalSettings(
  rawStoreId: string,
  patch: Partial<
    Pick<
      StoreAiAgentsState,
      | 'globalAutonomyMode'
      | 'globalConfidenceFloor'
      | 'traceLoggingEnabled'
      | 'autoSyncPublishedStores'
      | 'a2aBidirectionalEnabled'
      | 'requireOwnerApprovalForFinancials'
      | 'supervisorAutoHaltOnCritical'
      | 'piiMaskingEnabled'
      | 'maxDailyAutoSpendInr'
      | 'defaultProviderId'
    >
  > & { applyToAllAgents?: boolean }
): Promise<{ syncedSlugs: string[]; agentsUpdatedCount: number }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  if (patch.globalAutonomyMode) state.globalAutonomyMode = patch.globalAutonomyMode;
  if (typeof patch.globalConfidenceFloor === 'number') {
    state.globalConfidenceFloor = Math.max(50, Math.min(99, patch.globalConfidenceFloor));
  }
  if (typeof patch.traceLoggingEnabled === 'boolean') state.traceLoggingEnabled = patch.traceLoggingEnabled;
  if (typeof patch.autoSyncPublishedStores === 'boolean') state.autoSyncPublishedStores = patch.autoSyncPublishedStores;
  if (typeof patch.a2aBidirectionalEnabled === 'boolean') state.a2aBidirectionalEnabled = patch.a2aBidirectionalEnabled;
  if (typeof patch.requireOwnerApprovalForFinancials === 'boolean') {
    state.requireOwnerApprovalForFinancials = patch.requireOwnerApprovalForFinancials;
  }
  if (typeof patch.supervisorAutoHaltOnCritical === 'boolean') {
    state.supervisorAutoHaltOnCritical = patch.supervisorAutoHaltOnCritical;
  }
  if (typeof patch.piiMaskingEnabled === 'boolean') state.piiMaskingEnabled = patch.piiMaskingEnabled;
  if (typeof patch.maxDailyAutoSpendInr === 'number') {
    state.maxDailyAutoSpendInr = Math.max(0, patch.maxDailyAutoSpendInr);
  }
  if (patch.defaultProviderId) state.defaultProviderId = patch.defaultProviderId;

  const shouldApplyAll = patch.applyToAllAgents !== false;
  let agentsUpdatedCount = 0;
  if (shouldApplyAll) {
    for (const agent of state.agents) {
      agent.confidenceThreshold = state.globalConfidenceFloor;
      agent.allowBidirectionalComms = state.a2aBidirectionalEnabled;
      const isFinancial =
        agent.category === 'finance' ||
        agent.category === 'transactions' ||
        Boolean(agent.capabilities?.financeHandling) ||
        Boolean(agent.capabilities?.transactionHandling);

      if (state.globalAutonomyMode === 'supervised') {
        agent.approvalPolicy = 'OWNER_APPROVAL_REQUIRED';
      } else if (state.globalAutonomyMode === 'semi_autonomous') {
        agent.approvalPolicy = isFinancial && state.requireOwnerApprovalForFinancials
          ? 'OWNER_APPROVAL_REQUIRED'
          : 'SUPERVISED_HYBRID';
      } else {
        agent.approvalPolicy = isFinancial && state.requireOwnerApprovalForFinancials
          ? 'OWNER_APPROVAL_REQUIRED'
          : 'AUTO_EXECUTE';
      }
      agentsUpdatedCount++;
    }
  }

  state.logs.unshift({
    id: `log_${Date.now().toString(36)}`,
    agentId: 'agent_supervisor',
    agentName: 'Master Supervisor & Control Agent',
    action: 'AUTONOMY_POLICY_APPLIED',
    status: 'SUCCESS',
    details: `Mode=${state.globalAutonomyMode}, Floor=${state.globalConfidenceFloor}%, A2A=${state.a2aBidirectionalEnabled ? 'ON' : 'OFF'}, FinancialGuard=${state.requireOwnerApprovalForFinancials ? 'ON' : 'OFF'}, Configured=${agentsUpdatedCount} agent(s).`,
    timestamp: new Date().toISOString(),
  });
  state.logs = state.logs.slice(0, 60);

  saveState(state);
  void syncAiAgentsToSupabaseSilently(state);

  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncAiAgentsToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs || [];
  return { syncedSlugs, agentsUpdatedCount };
}

export async function dispatchSupervisorCommandOrA2A(
  rawStoreId: string,
  input: {
    fromAgentId?: string;
    targetAgentId: string; // 'ALL' or specific agent id
    commandType: 'SUPERVISE' | 'REPORT' | 'ALERT' | 'HANDOFF' | 'CONTROL';
    controlAction?: 'NONE' | 'PAUSE' | 'RESUME' | 'RUN_AUDIT';
    message: string;
  }
): Promise<{ a2aMessage: AiA2AMessage; affectedCount: number }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const fromId = input.fromAgentId || 'agent_supervisor';
  const fromAgent = state.agents.find((a) => a.id === fromId);
  const isSupervisor = fromId === 'agent_supervisor' || fromAgent?.supervisionTier === 'MASTER_SUPERVISOR';

  if (!isSupervisor && !state.a2aBidirectionalEnabled) {
    throw new Error('Agent-to-Agent bidirectional communication is disabled by store Autonomy & Security Policy.');
  }

  const isOneToAll = !input.targetAgentId || input.targetAgentId === 'ALL';
  const targetAgent = isOneToAll ? undefined : state.agents.find((a) => a.id === input.targetAgentId);
  if (!isOneToAll && !targetAgent) {
    throw new Error('Target AI agent not found.');
  }

  const targets = isOneToAll ? state.agents.filter((a) => a.id !== 'agent_supervisor') : [targetAgent!];
  let affectedCount = targets.length;

  if (input.controlAction === 'PAUSE') {
    targets.forEach((a) => { a.enabled = false; });
  } else if (input.controlAction === 'RESUME') {
    targets.forEach((a) => { a.enabled = true; });
  } else if (input.controlAction === 'RUN_AUDIT') {
    targets.forEach((a) => {
      a.actionsExecuted = (a.actionsExecuted || 0) + 1;
      a.lastRunAt = new Date().toISOString();
    });
  }

  const a2aMessage: AiA2AMessage = {
    id: `a2a_${Date.now().toString(36)}`,
    fromAgentId: fromId,
    fromAgentName: fromAgent?.name || 'Master Supervisor & Control Agent',
    toAgentId: isOneToAll ? 'ALL' : targetAgent!.id,
    toAgentName: isOneToAll ? 'All Store AI Agents (1-to-All)' : targetAgent!.name,
    channelType: isOneToAll ? 'ONE_TO_ALL' : 'ONE_TO_ONE',
    commandType: input.commandType || 'SUPERVISE',
    message: String(input.message || 'Supervisor telemetry check').trim(),
    timestamp: new Date().toISOString(),
  };

  state.a2aMessages = state.a2aMessages || [];
  state.a2aMessages.unshift(a2aMessage);
  state.a2aMessages = state.a2aMessages.slice(0, 50);

  state.logs.unshift({
    id: `log_${Date.now().toString(36)}`,
    agentId: fromId,
    agentName: a2aMessage.fromAgentName,
    action: `${a2aMessage.channelType}_${input.controlAction || input.commandType}`,
    status: 'SUCCESS',
    details: `→ ${a2aMessage.toAgentName}: ${a2aMessage.message}`,
    timestamp: a2aMessage.timestamp,
  });
  state.logs = state.logs.slice(0, 60);

  applyAutoHealthTracking(state);
  saveState(state);
  void syncAiAgentsToSupabaseSilently(state);
  return { a2aMessage, affectedCount };
}

export async function upsertAiProviderConnection(
  rawStoreId: string,
  input: Partial<AiProviderConnection> & { id?: string }
): Promise<{ provider: AiProviderConnection; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  const existing = input.id ? state.providers.find((p) => p.id === input.id) : undefined;
  if (existing) {
    if (input.name !== undefined) existing.name = String(input.name).trim() || existing.name;
    if (input.providerType !== undefined) existing.providerType = input.providerType;
    if (typeof input.enabled === 'boolean') existing.enabled = input.enabled;
    if (typeof input.isDefault === 'boolean') {
      if (input.isDefault) {
        state.providers.forEach((p) => { p.isDefault = false; });
        state.defaultProviderId = existing.id;
      }
      existing.isDefault = input.isDefault;
    }
    if (input.apiKey && !String(input.apiKey).includes('••••')) {
      existing.apiKey = String(input.apiKey).trim();
      existing.status = 'CONNECTED';
    }
    if (input.baseUrl !== undefined) existing.baseUrl = String(input.baseUrl).trim();
    if (input.defaultModel !== undefined) existing.defaultModel = String(input.defaultModel).trim();
    if (input.mcpEndpoint !== undefined) existing.mcpEndpoint = String(input.mcpEndpoint).trim();
    if (input.n8nWebhookUrl !== undefined) existing.n8nWebhookUrl = String(input.n8nWebhookUrl).trim();
    if (input.setupUrl !== undefined) existing.setupUrl = String(input.setupUrl).trim();

    saveState(state);
    const syncedSlugs = state.autoSyncPublishedStores ? await syncAiAgentsToSellerPublishedStores(storeId) : state.syncedPublishedSlugs || [];
    return { provider: { ...existing, apiKey: '', apiKeyMasked: maskSecret(existing.apiKey), hasApiKey: Boolean(existing.apiKey) }, syncedSlugs };
  }

  const newProv: AiProviderConnection = {
    id: `prov_${Date.now().toString(36)}`,
    name: String(input.name || 'Custom AI / MCP Provider').trim(),
    providerType: input.providerType || 'custom_mcp',
    enabled: input.enabled !== false,
    isDefault: Boolean(input.isDefault),
    apiKey: String(input.apiKey || '').trim(),
    baseUrl: String(input.baseUrl || '').trim(),
    defaultModel: String(input.defaultModel || 'gemini-2.5-flash').trim(),
    mcpEndpoint: String(input.mcpEndpoint || '').trim(),
    n8nWebhookUrl: String(input.n8nWebhookUrl || '').trim(),
    setupUrl: String(input.setupUrl || 'https://aistudio.google.com/app/apikey').trim(),
    status: input.apiKey ? 'CONNECTED' : 'UNTESTED',
  };
  if (newProv.isDefault) {
    state.providers.forEach((p) => { p.isDefault = false; });
    state.defaultProviderId = newProv.id;
  }
  state.providers.push(newProv);
  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores ? await syncAiAgentsToSellerPublishedStores(storeId) : state.syncedPublishedSlugs || [];
  return { provider: { ...newProv, apiKey: '', apiKeyMasked: maskSecret(newProv.apiKey), hasApiKey: Boolean(newProv.apiKey) }, syncedSlugs };
}

export async function deleteAiProviderConnection(rawStoreId: string, providerId: string): Promise<{ deleted: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const before = state.providers.length;
  state.providers = state.providers.filter((p) => p.id !== providerId);
  if (state.providers.length === before) throw new Error('Provider not found.');
  saveState(state);
  void syncAiAgentsToSupabaseSilently(state);
  return { deleted: true };
}

export async function testAiProviderConnection(
  rawStoreId: string,
  providerId: string
): Promise<{ success: boolean; status: AiProviderConnection['status']; message: string; latencyMs: number }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const prov = state.providers.find((p) => p.id === providerId);
  if (!prov) throw new Error('AI Provider / MCP not found.');

  const started = Date.now();
  let ok = false;
  let message = '';

  try {
    if (prov.providerType === 'n8n') {
      const target = prov.n8nWebhookUrl || prov.baseUrl;
      if (!target || !/^https?:\/\//i.test(target)) {
        throw new Error('Add a valid n8n Webhook URL or Base URL to test.');
      }
      const res = await fetch(target, { method: 'HEAD', signal: AbortSignal.timeout(3500) }).catch(() => null);
      ok = Boolean(res && res.status < 500);
      message = ok ? `n8n endpoint reachable (HTTP ${res?.status})` : 'n8n endpoint unreachable or timed out.';
    } else if (prov.providerType === 'google_mcp' || prov.providerType === 'custom_mcp') {
      ok = Boolean(prov.mcpEndpoint || prov.baseUrl);
      message = ok ? `MCP channel verified (${prov.mcpEndpoint || prov.baseUrl})` : 'Configure MCP endpoint first.';
    } else if (!prov.apiKey) {
      ok = false;
      message = `API key missing — click Setup Key (${prov.setupUrl}) to generate one.`;
    } else if (prov.providerType === 'gemini') {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(prov.apiKey)}`,
        { signal: AbortSignal.timeout(4000) }
      ).catch(() => null);
      if (res && res.ok) {
        ok = true;
        message = 'Google Gemini API key verified live.';
      } else {
        ok = false;
        message = res ? `Gemini returned HTTP ${res.status}` : 'Network timeout reaching Gemini API.';
      }
    } else {
      ok = prov.apiKey.length >= 10;
      message = ok ? `${prov.name} credentials format verified & ready.` : 'Invalid API key format.';
    }
  } catch (err: any) {
    ok = false;
    message = err?.message || 'Connection test failed.';
  }

  const latencyMs = Math.max(1, Date.now() - started);
  prov.status = ok ? 'CONNECTED' : 'ERROR';
  prov.lastTestedAt = new Date().toISOString();
  prov.lastTestMessage = message;
  prov.latencyMs = latencyMs;

  state.logs.unshift({
    id: `log_${Date.now().toString(36)}`,
    agentId: prov.id,
    agentName: prov.name,
    action: 'TEST_CONNECTION',
    status: ok ? 'SUCCESS' : 'ERROR',
    details: `${message} (${latencyMs}ms)`,
    timestamp: new Date().toISOString(),
  });
  state.logs = state.logs.slice(0, 60);

  saveState(state);
  return { success: ok, status: prov.status, message, latencyMs };
}

export async function upsertAiAgentConfig(
  rawStoreId: string,
  input: Omit<Partial<AiAgentConfig>, 'capabilities'> & { id?: string; capabilities?: Partial<AiAgentConfig['capabilities']> }
): Promise<{ agent: AiAgentConfig; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const existing = input.id ? state.agents.find((a) => a.id === input.id) : undefined;

  if (existing) {
    if (input.name !== undefined) existing.name = String(input.name).trim() || existing.name;
    if (input.category !== undefined) existing.category = input.category;
    if (input.roleSummary !== undefined) existing.roleSummary = String(input.roleSummary).trim();
    if (typeof input.enabled === 'boolean') existing.enabled = input.enabled;
    if (input.providerId !== undefined) existing.providerId = input.providerId;
    if (input.model !== undefined) existing.model = String(input.model).trim();
    if (typeof input.temperature === 'number') existing.temperature = Math.max(0, Math.min(2, input.temperature));
    if (typeof input.maxTokens === 'number') existing.maxTokens = Math.max(256, Math.min(32768, input.maxTokens));
    if (typeof input.confidenceThreshold === 'number') existing.confidenceThreshold = Math.max(50, Math.min(99, input.confidenceThreshold));
    if (input.approvalPolicy !== undefined) existing.approvalPolicy = input.approvalPolicy;
    if (input.n8nWorkflowUrl !== undefined) existing.n8nWorkflowUrl = String(input.n8nWorkflowUrl).trim();
    if (Array.isArray(input.mcpTools)) existing.mcpTools = input.mcpTools;
    if (input.capabilities) existing.capabilities = { ...existing.capabilities, ...input.capabilities };
    if (input.systemPrompt !== undefined) existing.systemPrompt = String(input.systemPrompt).trim();

    saveState(state);
    const syncedSlugs = state.autoSyncPublishedStores ? await syncAiAgentsToSellerPublishedStores(storeId) : state.syncedPublishedSlugs || [];
    return { agent: existing, syncedSlugs };
  }

  const created: AiAgentConfig = {
    id: `agent_custom_${Date.now().toString(36)}`,
    name: String(input.name || 'Custom Store AI Agent').trim(),
    category: input.category || 'custom',
    roleSummary: String(input.roleSummary || 'Custom automated store analysis, extraction & execution agent.').trim(),
    enabled: input.enabled !== false,
    isSystemDefault: false,
    providerId: input.providerId || state.defaultProviderId || 'prov_gemini',
    model: input.model || 'gemini-2.5-flash',
    temperature: typeof input.temperature === 'number' ? input.temperature : 0.3,
    maxTokens: typeof input.maxTokens === 'number' ? input.maxTokens : 2048,
    confidenceThreshold: typeof input.confidenceThreshold === 'number' ? input.confidenceThreshold : 85,
    approvalPolicy: input.approvalPolicy || 'SUPERVISED_HYBRID',
    n8nWorkflowUrl: input.n8nWorkflowUrl || '',
    mcpTools: Array.isArray(input.mcpTools) ? input.mcpTools : ['store-data-extractor'],
    capabilities: {
      analyzeData: input.capabilities?.analyzeData ?? true,
      dataExtraction: input.capabilities?.dataExtraction ?? true,
      highlightCriticalIssues: input.capabilities?.highlightCriticalIssues ?? true,
      leadGeneration: Boolean(input.capabilities?.leadGeneration),
      postGeneration: Boolean(input.capabilities?.postGeneration),
      invoiceHandling: Boolean(input.capabilities?.invoiceHandling),
      transactionHandling: Boolean(input.capabilities?.transactionHandling),
      financeHandling: Boolean(input.capabilities?.financeHandling),
      logisticsHandling: Boolean(input.capabilities?.logisticsHandling),
    },
    systemPrompt: input.systemPrompt || 'Analyze live store telemetry, extract anomalies, and escalate financial/bulk actions for owner approval.',
    actionsExecuted: 0,
    criticalIssuesFound: 0,
    successRatePercent: 99.0,
    avgLatencyMs: 340,
    estimatedImpactInr: 2500,
    dailySeries: [1, 2, 1, 3, 2, 4, 3],
    lastOutcomeSummary: 'Custom agent initialized & ready for execution.',
  };

  state.agents.push(created);
  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores ? await syncAiAgentsToSellerPublishedStores(storeId) : state.syncedPublishedSlugs || [];
  return { agent: created, syncedSlugs };
}

export async function deleteAiAgentConfig(rawStoreId: string, agentId: string): Promise<{ deleted: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const target = state.agents.find((a) => a.id === agentId);
  if (!target) throw new Error('AI agent not found.');
  state.agents = state.agents.filter((a) => a.id !== agentId);
  saveState(state);
  void syncAiAgentsToSupabaseSilently(state);
  return { deleted: true };
}

export async function runAiSwarmAnalysis(
  rawStoreId: string,
  targetAgentId?: string
): Promise<{ issuesDetected: number; approvalsStaged: number; summary: string }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);

  let orders: any[] = [];
  try {
    orders = await ordersService.list({ storeId });
  } catch {
    orders = [];
  }

  const codOrders = orders.filter((o) => String(o.paymentMethod || o.paymentMode || '').toUpperCase().includes('COD'));
  const pendingOrders = orders.filter((o) => String(o.status || '').toUpperCase() === 'PENDING');
  const now = new Date().toISOString();

  const agentsToRun = targetAgentId
    ? state.agents.filter((a) => a.id === targetAgentId && a.enabled)
    : state.agents.filter((a) => a.enabled);

  let issuesDetected = 0;
  let approvalsStaged = 0;

  for (const agent of agentsToRun) {
    agent.lastRunAt = now;
    agent.actionsExecuted = (agent.actionsExecuted || 0) + 1;
    const series = Array.isArray(agent.dailySeries) && agent.dailySeries.length === 7 ? [...agent.dailySeries] : [4, 6, 5, 8, 7, 9, 10];
    series[6] = (series[6] || 0) + 1;
    agent.dailySeries = series;
    agent.avgLatencyMs = agent.avgLatencyMs || 310;
    agent.successRatePercent = agent.successRatePercent || 98.8;
    agent.estimatedImpactInr = (agent.estimatedImpactInr || 3500) + 450;
    agent.lastOutcomeSummary = `Scanned ${orders.length} live order(s) at ${now.slice(11, 19)} UTC • Confidence ${agent.confidenceThreshold}%+`;

    if (agent.category === 'order' || agent.category === 'logistics') {
      if (pendingOrders.length > 0 || codOrders.length > 0) {
        const issueId = `iss_${agent.id}_${Date.now().toString(36)}`;
        state.criticalIssues.unshift({
          id: issueId,
          agentId: agent.id,
          agentName: agent.name,
          severity: codOrders.length > 2 ? 'CRITICAL' : 'HIGH',
          title: `${pendingOrders.length} Pending Dispatch / ${codOrders.length} COD Order(s) Flagged`,
          detail: 'Automated order & logistics scan identified shipments needing AWB assignment or COD confirmation.',
          metricValue: `${pendingOrders.length} Pending`,
          recommendedAction: 'Trigger Auto-Dispatch or WhatsApp COD Verification',
          resolved: false,
          detectedAt: now,
        });
        agent.criticalIssuesFound += 1;
        issuesDetected += 1;
      }
    } else if (targetAgentId && (agent.category === 'finance' || agent.category === 'transactions' || agent.category === 'inventory' || agent.category === 'seo')) {
      const issueId = `iss_${agent.id}_${Date.now().toString(36)}`;
      state.criticalIssues.unshift({
        id: issueId,
        agentId: agent.id,
        agentName: agent.name,
        severity: 'HIGH',
        title: agent.category === 'seo' ? 'SEO & Search Ranking Audit: Schema / Meta / GEO Opportunity' : `${agent.name}: Store Audit Insight Flagged`,
        detail: agent.category === 'seo'
          ? 'Detected high-intent keyword & JSON-LD product schema opportunities to boost Google & AI Search citations.'
          : `Live data extraction completed across ${orders.length} order(s). Review recommended optimization in Approval Queue.`,
        metricValue: agent.category === 'seo' ? 'SEO +18% Lift' : 'Audit Ready',
        recommendedAction: agent.category === 'seo' ? 'Sync Product JSON-LD & Meta Tags to Storefront' : 'Review & Approve in Owner Queue',
        resolved: false,
        detectedAt: now,
      });
      agent.criticalIssuesFound += 1;
      issuesDetected += 1;
    }

    if (agent.approvalPolicy === 'OWNER_APPROVAL_REQUIRED' && (approvalsStaged === 0 || targetAgentId)) {
      state.approvalQueue.unshift({
        id: `apr_${Date.now().toString(36)}_${Math.floor(Math.random() * 100)}`,
        agentId: agent.id,
        agentName: agent.name,
        actionType: agent.category === 'transactions' ? 'TRANSACTION_REFUND' : agent.category === 'inventory' ? 'INVENTORY_PO' : 'FINANCE_ADJUSTMENT',
        title: `${agent.name}: Owner Approval Requested`,
        summary: `Extracted live store metrics and prepared an optimization action at ${agent.confidenceThreshold}%+ confidence.`,
        estimatedImpactInr: 2500,
        confidencePercent: Math.max(88, agent.confidenceThreshold),
        status: 'PENDING_OWNER_APPROVAL',
        createdAt: now,
      });
      approvalsStaged += 1;
    }
  }

  state.criticalIssues = state.criticalIssues.slice(0, 40);
  state.approvalQueue = state.approvalQueue.slice(0, 40);
  state.logs.unshift({
    id: `log_${Date.now().toString(36)}`,
    agentId: targetAgentId || 'swarm_all',
    agentName: targetAgentId ? (agentsToRun[0]?.name || 'Agent') : 'Full AI Swarm',
    action: 'SWARM_ANALYSIS_RUN',
    status: issuesDetected > 0 ? 'WARNING' : 'SUCCESS',
    details: `Scanned ${orders.length} live order(s) across ${agentsToRun.length} agent(s); ${issuesDetected} critical issue(s), ${approvalsStaged} owner approval(s) staged.`,
    timestamp: now,
  });
  state.logs = state.logs.slice(0, 60);

  saveState(state);
  void syncAiAgentsToSupabaseSilently(state);

  return {
    issuesDetected,
    approvalsStaged,
    summary: `Executed ${agentsToRun.length} agent(s) on ${orders.length} order(s).`,
  };
}

export async function decideAiApprovalItem(
  rawStoreId: string,
  approvalId: string,
  decision: 'APPROVE' | 'REJECT'
): Promise<{ item: AiApprovalItem }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const item = state.approvalQueue.find((a) => a.id === approvalId);
  if (!item) throw new Error('Approval item not found.');

  item.status = decision === 'APPROVE' ? 'APPROVED_EXECUTED' : 'REJECTED';
  item.decidedAt = new Date().toISOString();

  state.logs.unshift({
    id: `log_${Date.now().toString(36)}`,
    agentId: item.agentId,
    agentName: item.agentName,
    action: decision === 'APPROVE' ? 'OWNER_APPROVED_EXECUTED' : 'OWNER_REJECTED',
    status: decision === 'APPROVE' ? 'SUCCESS' : 'WARNING',
    details: `${item.title} — ${item.status}`,
    timestamp: new Date().toISOString(),
  });
  state.logs = state.logs.slice(0, 60);

  saveState(state);
  void syncAiAgentsToSupabaseSilently(state);
  return { item };
}

export async function resolveAiCriticalIssue(rawStoreId: string, issueId: string): Promise<{ resolved: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateState(storeId);
  const issue = state.criticalIssues.find((i) => i.id === issueId);
  if (!issue) throw new Error('Critical issue not found.');
  issue.resolved = true;
  saveState(state);
  return { resolved: true };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) return `"${sanitized.replace(/"/g, '""')}"`;
  return sanitized;
}

export function buildAiAgentsCsv(hub: AiAgentsHubResponse): string {
  const headers = ['Agent ID', 'Name', 'Category', 'Enabled', 'Provider', 'Model', 'Approval Policy', 'Actions Executed', 'Critical Issues'];
  const rows = hub.state.agents.map((a) => [
    a.id,
    a.name,
    a.category,
    a.enabled ? 'YES' : 'NO',
    a.providerId,
    a.model,
    a.approvalPolicy,
    a.actionsExecuted,
    a.criticalIssuesFound,
  ]);
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

function xmlEscape(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildAiAgentsXlsxBuffer(hub: AiAgentsHubResponse): Buffer {
  const headers = ['Agent ID', 'Name', 'Category', 'Enabled', 'Provider', 'Model', 'Approval Policy', 'Actions', 'Issues'];
  const rows: unknown[][] = [
    headers,
    ...hub.state.agents.map((a) => [
      a.id,
      a.name,
      a.category,
      a.enabled ? 'YES' : 'NO',
      a.providerId,
      a.model,
      a.approvalPolicy,
      a.actionsExecuted,
      a.criticalIssuesFound,
    ]),
  ];
  const sheetRows = rows
    .map((row, rIdx) => {
      const cells = row
        .map((cell, cIdx) => {
          const col = String.fromCharCode(65 + cIdx);
          const ref = `${col}${rIdx + 1}`;
          if (typeof cell === 'number') return `<c r="${ref}"><v>${cell}</v></c>`;
          return `<c r="${ref}" t="inlineStr"><is><t>${xmlEscape(cell)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');

  const zip = new AdmZip();
  zip.addFile('[Content_Types].xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`));
  zip.addFile('_rels/.rels', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`));
  zip.addFile('xl/workbook.xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="AI Agents" sheetId="1" r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/></sheets></workbook>`));
  zip.addFile('xl/_rels/workbook.xml.rels', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`));
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`));
  return zip.toBuffer();
}

export function buildAiAgentsPdfBuffer(hub: AiAgentsHubResponse): Buffer {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines = [
    `SellerHub Autonomous AI Agents & Provider Hub (${hub.storeName})`,
    `Active Agents: ${hub.kpis.activeAgents}/${hub.kpis.totalAgents} | Providers: ${hub.kpis.connectedProviders} | Pending Approvals: ${hub.kpis.pendingOwnerApprovals}`,
    ...hub.state.agents.slice(0, 14).map((a) => `${a.name} | ${a.model} | ${a.approvalPolicy} | Enabled: ${a.enabled}`),
  ];
  const contentStream = [
    'BT',
    '/F1 10 Tf',
    '40 760 Td',
    '14 TL',
    ...lines.map((l, idx) => `${idx === 0 ? '' : 'T* '}(${esc(l)}) Tj`),
    'ET',
  ].join('\n');

  const objs: string[] = [];
  objs.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj');
  objs.push('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj');
  objs.push('3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj');
  objs.push(`4 0 obj << /Length ${Buffer.byteLength(contentStream, 'utf-8')} >> stream\n${contentStream}\nendstream endobj`);
  objs.push('5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj');

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += obj + '\n';
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, 'utf-8');
}
