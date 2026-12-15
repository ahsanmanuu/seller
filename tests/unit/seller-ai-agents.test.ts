import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  getAdminAiAgentsOverview,
  getAiAgentsHub,
  getBuyerStorefrontAiConfig,
  syncAiAgentsToSellerPublishedStores,
  updateAiGlobalSettings,
  upsertAiProviderConnection,
  deleteAiProviderConnection,
  testAiProviderConnection,
  upsertAiAgentConfig,
  deleteAiAgentConfig,
  runAiSwarmAnalysis,
  decideAiApprovalItem,
  autoHealthCheckAiAgents,
  dispatchSupervisorCommandOrA2A,
  writeAiAgentsSettingsToPublishedDir,
  buildAiAgentsCsv,
  buildAiAgentsXlsxBuffer,
  buildAiAgentsPdfBuffer,
} from '@/lib/data/ai-agents-service';

const ROOT_DIR = process.cwd();
const TEST_STORE_A = 'test-ai-store-alpha';
const TEST_STORE_B = 'test-ai-store-beta';

describe('Seller AI Agents, Providers (Google/n8n/MCP) & Supervision Hub', () => {
  beforeEach(() => {
    const file = path.join(ROOT_DIR, 'data', 'seller-ai-agents.json');
    if (fs.existsSync(file)) {
      try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
        delete raw[TEST_STORE_A];
        delete raw[TEST_STORE_B];
        fs.writeFileSync(file, JSON.stringify(raw, null, 2));
      } catch {
        // ignore
      }
    }
  });

  it('provisions all specialized store AI agents and masks provider API keys with tenant isolation', async () => {
    const hubA = await getAiAgentsHub(TEST_STORE_A);
    const categories = hubA.state.agents.map((a) => a.category);
    const ids = hubA.state.agents.map((a) => a.id);

    expect(hubA.state.agents.length).toBeGreaterThanOrEqual(18);
    expect(ids).toContain('agent_supervisor');
    expect(ids).toContain('agent_ai_seo_ranking');
    expect(ids).toContain('agent_pricing');
    expect(ids).toContain('agent_seo_catalog');
    expect(ids).toContain('agent_returns_fraud');
    expect(ids).toContain('agent_cart_recovery');
    expect(ids).toContain('agent_compliance_legal');
    expect(ids).toContain('agent_reviews_reputation');
    expect(hubA.state.agents[0].dailySeries?.length).toBe(7);
    expect(hubA.state.agents[0].healthScore).toBeGreaterThan(0);
    expect(hubA.state.agents[0].healthStatus).toBeDefined();
    expect(hubA.kpis.avgHealthScorePercent).toBeGreaterThan(0);

    const healthCheck = await autoHealthCheckAiAgents(TEST_STORE_A);
    expect(healthCheck.avgHealthScorePercent).toBeGreaterThan(0);
    expect(healthCheck.healthyAgentsCount).toBeGreaterThanOrEqual(0);
    expect(categories).toContain('customer');
    expect(categories).toContain('order');
    expect(categories).toContain('transactions');
    expect(categories).toContain('support');
    expect(categories).toContain('inventory');
    expect(categories).toContain('social');
    expect(categories).toContain('leaderboard');
    expect(categories).toContain('logistics');
    expect(categories).toContain('finance');

    await upsertAiProviderConnection(TEST_STORE_A, {
      name: 'My Custom Gemini Key',
      providerType: 'gemini',
      apiKey: 'AIzaSySecretTestKey123456',
      defaultModel: 'gemini-2.5-pro',
    });

    const refreshedA = await getAiAgentsHub(TEST_STORE_A);
    const refreshedB = await getAiAgentsHub(TEST_STORE_B);

    const customProv = refreshedA.state.providers.find((p) => p.name === 'My Custom Gemini Key');
    expect(customProv).toBeDefined();
    expect(customProv?.apiKey).toBe('');
    expect(customProv?.apiKeyMasked).toContain('••••');
    expect(customProv?.hasApiKey).toBe(true);
    expect(refreshedB.state.providers.some((p) => p.name === 'My Custom Gemini Key')).toBe(false);
  });

  it('supports adding, editing, testing MCP/n8n/API connections, and deleting providers and agents', async () => {
    const provRes = await upsertAiProviderConnection(TEST_STORE_A, {
      name: 'Store MCP Server',
      providerType: 'custom_mcp',
      mcpEndpoint: 'mcp://sellerhub-custom-tools',
      defaultModel: 'gemini-2.5-flash',
    });

    const testRes = await testAiProviderConnection(TEST_STORE_A, provRes.provider.id);
    expect(testRes.success).toBe(true);
    expect(testRes.status).toBe('CONNECTED');

    const agentRes = await upsertAiAgentConfig(TEST_STORE_A, {
      name: 'VIP WhatsApp Lead Closer',
      category: 'custom',
      providerId: provRes.provider.id,
      model: 'gemini-2.5-pro',
      approvalPolicy: 'OWNER_APPROVAL_REQUIRED',
      capabilities: { leadGeneration: true, postGeneration: true, financeHandling: true },
    });
    expect(agentRes.agent.name).toBe('VIP WhatsApp Lead Closer');

    const updated = await upsertAiAgentConfig(TEST_STORE_A, {
      id: agentRes.agent.id,
      enabled: false,
      temperature: 0.5,
    });
    expect(updated.agent.enabled).toBe(false);
    expect(updated.agent.temperature).toBe(0.5);

    await updateAiGlobalSettings(TEST_STORE_A, {
      globalAutonomyMode: 'semi_autonomous',
      globalConfidenceFloor: 90,
    });
    const hubAfter = await getAiAgentsHub(TEST_STORE_A);
    expect(hubAfter.state.globalAutonomyMode).toBe('semi_autonomous');
    expect(hubAfter.state.globalConfidenceFloor).toBe(90);

    const delAgent = await deleteAiAgentConfig(TEST_STORE_A, agentRes.agent.id);
    expect(delAgent.deleted).toBe(true);

    const delProv = await deleteAiProviderConnection(TEST_STORE_A, provRes.provider.id);
    expect(delProv.deleted).toBe(true);
  });

  it('runs swarm analysis, stages owner approvals, and handles owner approve/reject decisions', async () => {
    const run = await runAiSwarmAnalysis(TEST_STORE_A);
    expect(run.summary).toContain('Executed');

    const hub = await getAiAgentsHub(TEST_STORE_A);
    const pending = hub.state.approvalQueue.find((a) => a.status === 'PENDING_OWNER_APPROVAL');
    expect(pending).toBeDefined();

    if (pending) {
      const approved = await decideAiApprovalItem(TEST_STORE_A, pending.id, 'APPROVE');
      expect(approved.item.status).toBe('APPROVED_EXECUTED');
    }
  });

  it('writes ai-agents.json to published storefront dir and builds CSV/XLSX/PDF exports', async () => {
    const tempOutDir = path.join(ROOT_DIR, 'data', 'temp-test-published-ai');
    fs.mkdirSync(path.join(tempOutDir, 'data'), { recursive: true });
    fs.writeFileSync(path.join(tempOutDir, 'data', 'settings.json'), JSON.stringify({ storeName: 'AI Store' }));

    try {
      writeAiAgentsSettingsToPublishedDir(TEST_STORE_A, tempOutDir);
      const aiJsonPath = path.join(tempOutDir, 'data', 'ai-agents.json');
      const settingsPath = path.join(tempOutDir, 'data', 'settings.json');

      expect(fs.existsSync(aiJsonPath)).toBe(true);
      const writtenAi = JSON.parse(fs.readFileSync(aiJsonPath, 'utf-8'));
      expect(writtenAi.activeAgents.length).toBeGreaterThanOrEqual(8);

      const writtenSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      expect(writtenSettings.aiAgents.storeId).toBe(TEST_STORE_A);
    } finally {
      fs.rmSync(tempOutDir, { recursive: true, force: true });
    }

    const hub = await getAiAgentsHub(TEST_STORE_A);
    expect(buildAiAgentsCsv(hub)).toContain('Customer Intelligence');
    expect(buildAiAgentsXlsxBuffer(hub).subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(buildAiAgentsPdfBuffer(hub).subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('supports Master Supervisor 1-to-1 / 1-to-All control, bidirectional A2A toggle, and policy auto-configuration on all agents', async () => {
    await updateAiGlobalSettings(TEST_STORE_A, {
      globalAutonomyMode: 'semi_autonomous',
      globalConfidenceFloor: 92,
      a2aBidirectionalEnabled: false,
      requireOwnerApprovalForFinancials: true,
      piiMaskingEnabled: true,
      maxDailyAutoSpendInr: 15000,
      applyToAllAgents: true,
    });

    const hub = await getAiAgentsHub(TEST_STORE_A);
    expect(hub.state.a2aBidirectionalEnabled).toBe(false);
    expect(hub.state.agents.every((a) => a.confidenceThreshold === 92)).toBe(true);
    expect(hub.state.agents.every((a) => a.allowBidirectionalComms === false)).toBe(true);
    const finAgent = hub.state.agents.find((a) => a.id === 'agent_finance');
    expect(finAgent?.approvalPolicy).toBe('OWNER_APPROVAL_REQUIRED');

    await expect(
      dispatchSupervisorCommandOrA2A(TEST_STORE_A, {
        fromAgentId: 'agent_order',
        targetAgentId: 'agent_logistics',
        commandType: 'HANDOFF',
        message: 'Dispatch handoff',
      })
    ).rejects.toThrow(/disabled/i);

    await updateAiGlobalSettings(TEST_STORE_A, { a2aBidirectionalEnabled: true, applyToAllAgents: true });
    const a2a = await dispatchSupervisorCommandOrA2A(TEST_STORE_A, {
      fromAgentId: 'agent_order',
      targetAgentId: 'agent_logistics',
      commandType: 'HANDOFF',
      message: '1-to-1 order handoff',
    });
    expect(a2a.a2aMessage.channelType).toBe('ONE_TO_ONE');

    const supAll = await dispatchSupervisorCommandOrA2A(TEST_STORE_A, {
      fromAgentId: 'agent_supervisor',
      targetAgentId: 'ALL',
      commandType: 'CONTROL',
      controlAction: 'RUN_AUDIT',
      message: '1-to-All critical audit',
    });
    expect(supAll.a2aMessage.channelType).toBe('ONE_TO_ALL');
    expect(supAll.affectedCount).toBeGreaterThanOrEqual(17);
  });

  it('removes AI Provider & Key from sidebar and wires AI Agents Hub into settings & publish', () => {
    const platformJs = fs.readFileSync(path.join(ROOT_DIR, 'public', 'static', 'platform_theme.js'), 'utf-8');
    const hubJs = fs.readFileSync(path.join(ROOT_DIR, 'public', 'static', 'seller_settings_hub.js'), 'utf-8');
    const publishTs = fs.readFileSync(path.join(ROOT_DIR, 'lib', 'generator', 'publish.ts'), 'utf-8');

    expect(platformJs).not.toContain('<span>AI Provider &amp; Key</span>');
    expect(hubJs).toContain('loadAiAgentsHub');
    expect(hubJs).toContain('/api/seller/ai-agents');
    expect(hubJs).toContain('ai-providers-list');
    expect(hubJs).toContain('ai-approval-queue-list');
    expect(hubJs).toContain('openAiAgentDetailModal');
    expect(hubJs).toContain('ai-agent-detail-modal');
    expect(hubJs).toContain('saveAiAgentDetailModal');
    expect(hubJs).toContain('runAiHealthCheckHub');
    expect(hubJs).toContain('openAiAutonomyPolicyModal');
    expect(hubJs).toContain('ai-autonomy-policy-modal');
    expect(hubJs).toContain('saveAiAutonomyPolicyModal');
    expect(hubJs).toContain('toggleA2ABidirectionalComms');
    expect(hubJs).toContain('dispatchAiSupervisorCommandHub');
    expect(hubJs).toContain('showSettingsSaveConfirmationPopup');
    expect(hubJs).toContain('settings-save-confirmation-popup');
    expect(publishTs).toContain('writeAiAgentsSettingsToPublishedDir');
  });

  it('maps AI agents settings across Seller Store, Seller Builder, Buyer storefront, and Admin oversight', async () => {
    await upsertAiProviderConnection(TEST_STORE_A, {
      name: 'Mapping Secret Gemini',
      providerType: 'gemini',
      apiKey: 'AIzaSyMappingSecretKey999',
      defaultModel: 'gemini-2.5-flash',
    });

    const bpDir = path.join(ROOT_DIR, 'data', 'blueprints');
    if (!fs.existsSync(bpDir)) fs.mkdirSync(bpDir, { recursive: true });
    const bpPath = path.join(bpDir, `${TEST_STORE_A}.json`);
    fs.writeFileSync(bpPath, JSON.stringify({ storeId: TEST_STORE_A, sections: [] }, null, 2), 'utf-8');
    try {
      await syncAiAgentsToSellerPublishedStores(TEST_STORE_A);
      const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
      expect(bp.aiAgents?.storeId).toBe(TEST_STORE_A);
      expect(bp.aiAgents?.activeAgents?.length).toBeGreaterThan(0);
      expect(JSON.stringify(bp.aiAgents)).not.toContain('AIzaSyMappingSecretKey999');
    } finally {
      if (fs.existsSync(bpPath)) fs.unlinkSync(bpPath);
    }

    const buyerCfg = getBuyerStorefrontAiConfig(TEST_STORE_A);
    expect(buyerCfg.storeId).toBe(TEST_STORE_A);
    expect(buyerCfg.buyerAssistantEnabled).toBe(true);
    expect(JSON.stringify(buyerCfg)).not.toContain('AIzaSyMappingSecretKey999');

    const overview = await getAdminAiAgentsOverview();
    expect(overview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(overview.stores.some((s) => s.storeId === TEST_STORE_A)).toBe(true);

    expect(
      fs.existsSync(path.join(ROOT_DIR, 'app', 'api', 'buyer', 'ai-agents', 'route.ts'))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(ROOT_DIR, 'app', 'api', 'admin', 'ai-agents', 'route.ts'))
    ).toBe(true);
  });
});
