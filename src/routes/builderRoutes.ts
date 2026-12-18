/**
 * API Routes for SellerHub AI Hybrid Store Builder
 * 
 * Endpoints:
 * - GET  /api/builder/project/:storeId        - Fetch or initialize project & canonical SiteDocument
 * - PATCH /api/builder/project/:storeId       - Save draft SiteDocument (with autosave support)
 * - POST /api/builder/project/:storeId/ai     - Process AI prompt & generate reversible patch proposal
 * - POST /api/builder/project/:storeId/apply  - Apply patch proposal to draft SiteDocument
 * - POST /api/builder/project/:storeId/publish - Compile, validate & publish immutable release
 * - POST /api/builder/project/:storeId/rollback - Atomic rollback to previous revision
 * - GET  /api/builder/project/:storeId/revisions - Fetch revision history
 * - GET  /api/builder/project/:storeId/readiness - Commerce readiness diagnostics
 * - GET  /api/builder/project/:storeId/files  - Virtual file tree for code studio
 * - POST /api/builder/project/:storeId/compile - Isolated code compiler
 * - GET  /api/builder/render/:storeId         - Rendered HTML preview for responsive canvas
 */

import { Router, Request, Response } from 'express';
import { storeBuilderService } from '../services/storeBuilderService.js';
import { siteRenderer } from '../services/siteRenderer.js';
import { aiOrchestrator } from '../services/aiOrchestrator.js';
import { siteCompiler } from '../services/siteCompiler.js';
import { componentRegistry } from '../services/componentRegistry.js';
import { storefrontCommerceAdapter } from '../services/storefrontCommerceAdapter.js';
import { aiProviderService } from '../services/aiProviderService.js';
import { PatchProposal, SiteDocument } from '../types/storeBuilder.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { offlineSyncRequestSchema } from '../schemas/builderSchemas.js';
import { OfflineSyncService } from '../services/offlineSyncService.js';
import { sanitizeSiteDocument } from '../security/sanitize.js';
import { requireAuth } from '../middleware/auth.js';
import { requireStoreRole, tenantContextMiddleware } from '../middleware/tenantContext.js';

const router = Router();

router.use(requireAuth);
router.use(tenantContextMiddleware);
router.use(requireStoreRole('admin'));

// 1. Fetch or initialize project & canonical document
router.get('/project/:storeId', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    let project = await storeBuilderService.getProject(storeId);
    if (!project) {
      project = await storeBuilderService.createProject(storeId, `Storefront for ${storeId}`);
    }

    const siteDoc = await storeBuilderService.getSiteDocument(storeId);
    const readiness = await storefrontCommerceAdapter.getCommerceReadiness(storeId);
    const components = componentRegistry.getAll();

    return res.json({
      success: true,
      project,
      siteDoc,
      readiness,
      components
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 2. Save draft document (autosave support)
router.patch('/project/:storeId', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const { siteDoc, baseVersion } = req.body;

    if (!siteDoc) {
      return res.status(400).json({ success: false, error: 'Missing siteDoc in request body.' });
    }

    const saved = await storeBuilderService.saveSiteDocument(
      storeId,
      sanitizeSiteDocument(siteDoc),
      typeof baseVersion === 'number' ? baseVersion : undefined
    );
    const project = await storeBuilderService.getOrCreateProject(storeId);

    return res.json({
      success: true,
      siteDoc: saved,
      draftVersion: project.draftVersion,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    const status = /Concurrency Conflict/i.test(String(error?.message || '')) ? 409 : 500;
    return res.status(status).json({ success: false, error: error.message });
  }
});

// 2b. AI Engine & Provider Configuration Endpoints
router.get('/ai-config/:storeId', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const config = await storeBuilderService.getAIConfig(storeId);
    const providers = aiProviderService.getAvailableProviders();
    const models = await aiProviderService.getModelsForProvider(config.provider, config.apiKey);
    const maskedKey = config.apiKey
      ? (config.apiKey.length > 8 ? `••••••••••••••••${config.apiKey.slice(-4)}` : '••••••••')
      : '';
    return res.json({
      success: true,
      config: {
        ...config,
        model: config.selectedModel,
        apiKey: maskedKey,
        hasKey: Boolean(config.apiKey && config.apiKey.length > 5)
      },
      providers,
      models
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/ai-config/:storeId', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const { provider, apiKey, selectedModel, model, temperature, customEndpoint, baseUrl } = req.body;
    const targetModel = selectedModel || model;
    const updated = await storeBuilderService.saveAIConfig({
      storeId,
      provider,
      apiKey,
      selectedModel: targetModel,
      temperature,
      customEndpoint: customEndpoint || baseUrl
    });
    const models = await aiProviderService.getModelsForProvider(updated.provider, updated.apiKey);
    const maskedKey = updated.apiKey
      ? (updated.apiKey.length > 8 ? `••••••••••••••••${updated.apiKey.slice(-4)}` : '••••••••')
      : '';
    return res.json({
      success: true,
      config: {
        ...updated,
        selectedModel: updated.selectedModel,
        model: updated.selectedModel,
        apiKey: maskedKey,
        hasKey: Boolean(updated.apiKey && updated.apiKey.length > 5)
      },
      models
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/ai-config/:storeId/models', async (req: Request, res: Response) => {
  try {
    const { provider, apiKey, baseUrl } = req.body;
    const storeId = String(req.params.storeId);
    let keyToUse = apiKey;
    if (!keyToUse || keyToUse.startsWith('••••')) {
      const existing = await storeBuilderService.getAIConfig(storeId);
      keyToUse = existing.apiKey;
    }
    const validation = await aiProviderService.validateKey(provider, keyToUse, baseUrl);
    const models = await aiProviderService.getModelsForProvider(provider, keyToUse, baseUrl);
    return res.json({
      success: validation.valid,
      models,
      validation,
      error: validation.valid ? undefined : validation.message
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 3. AI Copilot Prompt & Reversible Patch Proposal
router.post('/project/:storeId/ai', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const { prompt, selectedNodeId, pageId, history } = req.body;

    if (!prompt) {
      return res.status(400).json({ success: false, error: 'Missing prompt.' });
    }

    const siteDoc = await storeBuilderService.getSiteDocument(storeId);
    const savedAiConfig = await storeBuilderService.getAIConfig(storeId);
    const clientAiConfig = req.body.aiConfig;
    const aiConfig = {
      provider: clientAiConfig?.provider || savedAiConfig.provider,
      selectedModel: clientAiConfig?.selectedModel || clientAiConfig?.model || savedAiConfig.selectedModel,
      apiKey: (clientAiConfig?.apiKey && !clientAiConfig.apiKey.startsWith('••••') && clientAiConfig.apiKey.trim().length > 0)
        ? clientAiConfig.apiKey.trim()
        : savedAiConfig.apiKey
    };
    const targetPageId = pageId || siteDoc.pages[0]?.page.slug;

    const result = await aiOrchestrator.processPrompt(
      prompt,
      {
        storeId,
        projectId: storeId,
        pageId: targetPageId,
        selectedNodeId,
        conversationHistory: history || [],
        aiConfig: {
          provider: aiConfig.provider,
          model: aiConfig.selectedModel,
          apiKey: aiConfig.apiKey
        }
      },
      siteDoc
    );

    return res.json({
      success: true,
      message: result.message,
      proposal: result.proposal,
      provider: aiConfig.provider,
      model: aiConfig.selectedModel,
      suggestedQuickActions: result.suggestedQuickActions
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 4. Apply AI proposal to draft document
router.post('/project/:storeId/apply', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const { proposal } = req.body as { proposal: PatchProposal };

    if (!proposal || !Array.isArray(proposal.operations)) {
      return res.status(400).json({ success: false, error: 'Invalid proposal.' });
    }

    const currentDoc = await storeBuilderService.getSiteDocument(storeId);
    const updatedDoc = aiOrchestrator.applyProposal(currentDoc, proposal);
    const saved = await storeBuilderService.saveSiteDocument(storeId, updatedDoc);

    return res.json({
      success: true,
      siteDoc: saved,
      appliedProposalId: proposal.id
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 5. Compile, validate & publish immutable release
router.post('/project/:storeId/publish', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const { summary, authorId } = req.body;

    const siteDoc = await storeBuilderService.getSiteDocument(storeId);

    // Run compile validation first
    const compileResult = await siteCompiler.compile(siteDoc);
    if (!compileResult.success) {
      return res.status(400).json({
        success: false,
        error: 'Validation & Compilation failed prior to publish.',
        diagnostics: compileResult
      });
    }

    const revision = await storeBuilderService.publish(
      storeId,
      siteDoc,
      summary || 'Production storefront release',
      authorId || 'seller-admin'
    );

    return res.json({
      success: true,
      revision,
      compileResult
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 6. Rollback to an immutable past revision
router.post('/project/:storeId/rollback', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const { revisionId } = req.body;

    if (!revisionId) {
      return res.status(400).json({ success: false, error: 'Missing revisionId.' });
    }

    const restoredDoc = await storeBuilderService.rollback(storeId, revisionId);

    return res.json({
      success: true,
      siteDoc: restoredDoc,
      rolledBackTo: revisionId
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 7. Get revision history
router.get('/project/:storeId/revisions', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const project = await storeBuilderService.getOrCreateProject(storeId);
    const revisions = await storeBuilderService.listRevisions(project.id);
    return res.json({ success: true, revisions });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 8. Commerce readiness checks
router.get('/project/:storeId/readiness', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const readiness = await storefrontCommerceAdapter.getCommerceReadiness(storeId);
    return res.json({ success: true, readiness });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 9. Virtual files for code studio
router.get('/project/:storeId/files', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const siteDoc = await storeBuilderService.getSiteDocument(storeId);
    const files = siteCompiler.generateVirtualFileTree(siteDoc);
    return res.json({ success: true, files });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 10. Isolated compilation
router.post('/project/:storeId/compile', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const { customFiles } = req.body;
    const siteDoc = await storeBuilderService.getSiteDocument(storeId);
    const result = await siteCompiler.compile(siteDoc, customFiles || []);
    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 11. Offline mutation replay with batch version conflict detection
router.post(
  '/project/:storeId/sync',
  validateRequest({ body: offlineSyncRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = String(req.params.storeId);
      const result = await OfflineSyncService.sync(storeId, req.body);
      return res.status(result.success ? 200 : 409).json(result);
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  }
);

// 12. Offline sync audit history for this store
router.get('/project/:storeId/sync-history', async (req: Request, res: Response) => {
  const storeId = String(req.params.storeId);
  const limit = Number(req.query.limit || 50);
  return res.json({
    success: true,
    history: OfflineSyncService.getHistory(storeId, Number.isFinite(limit) ? limit : 50),
  });
});

// 13. Rendered HTML preview for canvas iframe
router.get('/render/:storeId', async (req: Request, res: Response) => {
  try {
    const storeId = String(req.params.storeId);
    const pageId = req.query.pageId ? String(req.query.pageId) : undefined;
    const siteDoc = await storeBuilderService.getSiteDocument(storeId);
    const html = await siteRenderer.renderSite(siteDoc, storeId, pageId);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (error: any) {
    return res.status(500).send(`<h3>Error rendering preview</h3><p>${error.message}</p>`);
  }
});

export { router as builderRouter };
export default router;
