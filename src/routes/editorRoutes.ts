/**
 * Store Editor & Theme Engine API Routes (Flow 14 & Flow 15)
 *
 * Flow 14: Store Editor — Page Design
 * - Pages, blocks, data bindings, draft saving, preview rendering & publishing
 *
 * Flow 15: Theme Editor
 * - Colors, fonts, spacing, border radius, shadows, button styles
 * - Live canvas CSS variables compilation & theme version publishing
 */

import { Router, Request, Response } from 'express';
import { StorePageEditorService } from '../services/storePageEditorService.js';
import { StoreThemeEditorService } from '../services/storeThemeEditorService.js';
import { CustomRouteService } from '../services/customRouteService.js';
import { CustomSchemaService } from '../services/customSchemaService.js';
import { StoreFunctionService } from '../services/storeFunctionService.js';
import { StoreHookService } from '../services/storeHookService.js';
import { StoreFlowService } from '../services/storeFlowService.js';
import { EditorOfflineSyncService } from '../services/editorOfflineSyncService.js';
import { PublishingPipelineService } from '../services/publishingPipelineService.js';
import { StorefrontRenderingService } from '../services/storefrontRenderingService.js';
import { db } from '../db/database.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/auth.js';
import { tenantContextMiddleware, requireStoreRole } from '../middleware/tenantContext.js';
import {
  createEditorPageSchema,
  updateEditorPageSchema,
  blockNodeSchema,
  updateThemeDraftSchema,
  saveNavigationSchema,
} from '../schemas/editorSchemas.js';
import {
  recordMutationSchema,
  pushSyncQueueSchema,
  resolveConflictSchema,
  networkStatusSchema,
} from '../schemas/offlineEditorSchemas.js';
import {
  publishPipelineSchema,
  rollbackPipelineSchema,
} from '../schemas/publishingSchemas.js';

export const editorRoutes = Router();

editorRoutes.use(requireAuth);
editorRoutes.use(tenantContextMiddleware);
editorRoutes.use(requireStoreRole('staff'));

// =========================================================================
// 1. FULL EDITOR DRAFT BUNDLE
// =========================================================================

/**
 * GET /api/editor/:storeId/draft
 * Returns complete editor workspace state: pages, active theme tokens, navigations, routes, custom types.
 */
editorRoutes.get('/editor/:storeId/draft', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const pages = StorePageEditorService.listPages(storeId);
    const theme = StoreThemeEditorService.getActiveThemeTokens(storeId);
    const cssVariables = StoreThemeEditorService.compileCssVariables(theme.tokens);
    const navigations = StorePageEditorService.listNavigations(storeId);
    const routes = await CustomRouteService.listRoutes(storeId);
    const contentTypes = await CustomSchemaService.listSchemas(storeId);

    return res.json({
      success: true,
      storeId,
      pages,
      theme: {
        ...theme,
        cssVariables,
      },
      navigations,
      routes,
      contentTypes,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 2. PAGES & BLOCK SYSTEM (FLOW 14)
// =========================================================================

/**
 * GET /api/editor/:storeId/pages
 */
editorRoutes.get('/editor/:storeId/pages', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const pages = StorePageEditorService.listPages(storeId);
    return res.json({ success: true, pages, count: pages.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/editor/:storeId/pages
 */
editorRoutes.post(
  '/editor/:storeId/pages',
  requireStoreRole('admin'),
  validateRequest({ body: createEditorPageSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const page = await StorePageEditorService.createPage(storeId, req.body);
      return res.status(201).json({ success: true, page });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/editor/:storeId/pages/:pageId
 */
editorRoutes.get('/editor/:storeId/pages/:pageId', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const page = StorePageEditorService.getPage(storeId, String(req.params.pageId));
    if (!page) {
      return res.status(404).json({ success: false, error: 'Page not found' });
    }
    return res.json({ success: true, page });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/editor/:storeId/pages/:pageId
 * Save draft blocks, properties, and styles.
 */
editorRoutes.patch(
  '/editor/:storeId/pages/:pageId',
  validateRequest({ body: updateEditorPageSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const page = await StorePageEditorService.updatePageDraft(storeId, String(req.params.pageId), req.body);
      return res.json({ success: true, page });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/editor/:storeId/pages/:pageId/publish
 * Publish page draft blocks to live storefront.
 */
editorRoutes.post(
  '/editor/:storeId/pages/:pageId/publish',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const page = await StorePageEditorService.publishPage(storeId, String(req.params.pageId));
      return res.json({ success: true, page, published: true });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/editor/:storeId/pages/:pageId/preview
 * Render responsive live preview HTML with applied theme CSS variables and data bindings.
 */
editorRoutes.get('/editor/:storeId/pages/:pageId/preview', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const device = (req.query.device as any) || 'desktop';
    const useDraft = req.query.useDraft !== 'false';
    const preview = StorePageEditorService.renderPagePreview(storeId, String(req.params.pageId), {
      useDraft,
      device,
    });
    return res.json({ success: true, ...preview });
  } catch (err: any) {
    return res.status(404).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/editor/:storeId/pages/:pageId/blocks
 * Add block to page block tree.
 */
editorRoutes.post(
  '/editor/:storeId/pages/:pageId/blocks',
  validateRequest({ body: blockNodeSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const parentBlockId = req.query.parentBlockId ? String(req.query.parentBlockId) : null;
      const page = await StorePageEditorService.addBlock(
        storeId,
        String(req.params.pageId),
        parentBlockId,
        req.body
      );
      return res.status(201).json({ success: true, page });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * PATCH /api/editor/:storeId/pages/:pageId/blocks/:blockId
 * Update block props, styles, visibility rules, or data bindings.
 */
editorRoutes.patch(
  '/editor/:storeId/pages/:pageId/blocks/:blockId',
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const page = await StorePageEditorService.updateBlock(
        storeId,
        String(req.params.pageId),
        String(req.params.blockId),
        req.body
      );
      return res.json({ success: true, page });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * DELETE /api/editor/:storeId/pages/:pageId/blocks/:blockId
 * Delete block from page block tree.
 */
editorRoutes.delete(
  '/editor/:storeId/pages/:pageId/blocks/:blockId',
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const page = await StorePageEditorService.removeBlock(
        storeId,
        String(req.params.pageId),
        String(req.params.blockId)
      );
      return res.json({ success: true, page });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 3. THEME EDITOR & LIVE CANVAS TOKENS (FLOW 15)
// =========================================================================

/**
 * GET /api/editor/:storeId/theme
 * Returns active draft tokens and compiled CSS variables for live canvas iframe.
 */
editorRoutes.get('/editor/:storeId/theme', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const themeState = StoreThemeEditorService.getActiveThemeTokens(storeId);
    const cssVariables = StoreThemeEditorService.compileCssVariables(themeState.tokens);
    const versions = StoreThemeEditorService.listThemeVersions(storeId);

    return res.json({
      success: true,
      ...themeState,
      cssVariables,
      versions,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/editor/:storeId/theme
 * Save draft theme tokens (colors, fonts, spacing, border radius, shadows, button styles).
 * Returns compiled CSS variables string for instant canvas update.
 */
editorRoutes.patch(
  '/editor/:storeId/theme',
  validateRequest({ body: updateThemeDraftSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const { tokens, themeId } = req.body;
      const result = await StoreThemeEditorService.saveDraftThemeTokens(
        storeId,
        tokens || {},
        themeId
      );

      return res.json({
        success: true,
        tokens: result.tokens,
        cssVariables: result.cssVariables,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/editor/:storeId/theme/publish
 * Publish current theme tokens: Creates an immutable theme version and sets storefront active tokens.
 */
editorRoutes.post(
  '/editor/:storeId/theme/publish',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const name = req.body.name || 'Published Theme';
      const version = await StoreThemeEditorService.publishTheme(
        storeId,
        name,
        (req as any).auth?.userId || 'admin'
      );

      return res.status(201).json({
        success: true,
        published: true,
        version,
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/editor/:storeId/theme/versions
 * List theme version history.
 */
editorRoutes.get('/editor/:storeId/theme/versions', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const versions = StoreThemeEditorService.listThemeVersions(storeId);
    return res.json({ success: true, versions, count: versions.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/editor/:storeId/theme/rollback/:versionId
 * Rollback storefront to a previous theme version.
 */
editorRoutes.post(
  '/editor/:storeId/theme/rollback/:versionId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const rolledBack = await StoreThemeEditorService.rollbackThemeVersion(
        storeId,
        String(req.params.versionId)
      );
      return res.json({ success: true, version: rolledBack });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 4. NAVIGATION MENUS
// =========================================================================

/**
 * GET /api/editor/:storeId/navigations
 */
editorRoutes.get('/editor/:storeId/navigations', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const navigations = StorePageEditorService.listNavigations(storeId);
    return res.json({ success: true, navigations, count: navigations.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/editor/:storeId/navigations
 */
editorRoutes.post(
  '/editor/:storeId/navigations',
  requireStoreRole('admin'),
  validateRequest({ body: saveNavigationSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const navigation = StorePageEditorService.saveNavigation(storeId, req.body);
      return res.status(201).json({ success: true, navigation });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * PATCH /api/editor/:storeId/navigations/:navId
 */
editorRoutes.patch(
  '/editor/:storeId/navigations/:navId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const navigation = StorePageEditorService.saveNavigation(storeId, {
        ...req.body,
        handle: req.body.handle || String(req.params.navId),
      });
      return res.json({ success: true, navigation });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/**
 * DELETE /api/editor/:storeId/navigations/:navId
 */
editorRoutes.delete(
  '/editor/:storeId/navigations/:navId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const deleted = StorePageEditorService.deleteNavigation(storeId, String(req.params.navId));
      return res.json({ success: true, deleted });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 5. ROUTES BRIDGE
// =========================================================================

editorRoutes.get('/editor/:storeId/routes', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const routes = await CustomRouteService.listRoutes(storeId);
    return res.json({ success: true, routes, count: routes.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/routes', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const route = await CustomRouteService.createRoute(storeId, {
      ...req.body,
      createdBy: (req as any).auth?.userId || 'seller',
    });
    return res.status(201).json({ success: true, route });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/routes/resolve', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const path = String(req.body.path || req.query.path || '/');
    const match = await CustomRouteService.resolveRoute(storeId, path);
    if (!match) return res.status(404).json({ success: false, error: 'No matching route found.' });
    return res.json({ success: true, match });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/routes/execute', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const path = String(req.body.path || req.query.path || '/');
    const result = await CustomRouteService.executeRoute(storeId, path, {
      isAuthenticated: Boolean((req as any).auth?.userId),
      user: (req as any).auth,
      query: req.body.query,
      body: req.body.body,
    });
    return res.status(result.statusCode || 200).json({ success: result.matched, result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/routes/:routeId', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const route = await CustomRouteService.getRoute(storeId, String(req.params.routeId));
    if (!route) return res.status(404).json({ success: false, error: 'Route not found' });
    return res.json({ success: true, route });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.patch('/editor/:storeId/routes/:routeId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const route = await CustomRouteService.updateRoute(storeId, String(req.params.routeId), req.body);
    return res.json({ success: true, route });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.delete('/editor/:storeId/routes/:routeId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    await CustomRouteService.deleteRoute(storeId, String(req.params.routeId));
    return res.json({ success: true, deleted: true });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 6. CONTENT TYPES & DATA MODELS (STEP 10 / FLOW 14)
// =========================================================================

editorRoutes.get('/editor/:storeId/content-types', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const contentTypes = await CustomSchemaService.listSchemas(storeId);
    return res.json({ success: true, contentTypes, count: contentTypes.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/content-types', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const contentType = await CustomSchemaService.createSchema(storeId, {
      ...req.body,
      createdBy: (req as any).auth?.userId || 'seller',
    });
    return res.status(201).json({ success: true, contentType });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/content-types/:ctId', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const contentType = await CustomSchemaService.getSchema(storeId, String(req.params.ctId));
    if (!contentType) return res.status(404).json({ success: false, error: 'Content type not found' });
    return res.json({ success: true, contentType });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/content-types/:ctId/admin-ui', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const contentType = await CustomSchemaService.getSchema(storeId, String(req.params.ctId));
    if (!contentType) return res.status(404).json({ success: false, error: 'Content type not found' });
    const adminUi = CustomSchemaService.generateAdminUi(contentType);
    return res.json({ success: true, adminUi });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/content-types/:ctId/sql-migration', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const contentType = await CustomSchemaService.getSchema(storeId, String(req.params.ctId));
    if (!contentType) return res.status(404).json({ success: false, error: 'Content type not found' });
    const migration = CustomSchemaService.generateSqlMigration(storeId, contentType);
    return res.json({ success: true, migration });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/content-types/validate', async (req: Request, res: Response) => {
  try {
    const result = CustomSchemaService.validateSchema(req.body);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.patch('/editor/:storeId/content-types/:ctId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const contentType = await CustomSchemaService.updateSchema(storeId, String(req.params.ctId), req.body);
    return res.json({ success: true, contentType });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.delete('/editor/:storeId/content-types/:ctId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    await CustomSchemaService.deleteSchema(storeId, String(req.params.ctId));
    return res.json({ success: true, deleted: true });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// Content Entries
editorRoutes.get('/editor/:storeId/content-entries', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const schemaId = req.query.schemaId as string;
    if (!schemaId) {
      return res.status(400).json({ success: false, error: 'schemaId query parameter is required' });
    }
    const entries = await CustomSchemaService.listRecords(storeId, schemaId);
    return res.json({ success: true, entries, count: entries.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/content-entries', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const { schemaId, data, slug, isPublished } = req.body;
    if (!schemaId || !data) {
      return res.status(400).json({ success: false, error: 'schemaId and data are required' });
    }
    const entry = await CustomSchemaService.createRecord(
      storeId,
      schemaId,
      data,
      slug,
      isPublished !== false,
      (req as any).auth?.userId || 'seller'
    );
    return res.status(201).json({ success: true, entry });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.patch('/editor/:storeId/content-entries/:entryId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const schemaId = (req.body.schemaId || req.query.schemaId) as string;
    if (!schemaId) {
      return res.status(400).json({ success: false, error: 'schemaId is required' });
    }
    const entry = await CustomSchemaService.updateRecord(storeId, schemaId, String(req.params.entryId), req.body);
    return res.json({ success: true, entry });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.delete('/editor/:storeId/content-entries/:entryId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    await CustomSchemaService.deleteRecord(storeId, String(req.params.entryId));
    return res.json({ success: true, deleted: true });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 7. FUNCTIONS, HOOKS, AND FLOWS LOGIC
// =========================================================================

// Functions
editorRoutes.get('/editor/:storeId/functions', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const functions = await StoreFunctionService.listFunctions(storeId);
    return res.json({ success: true, functions, count: functions.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/functions', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const fn = await StoreFunctionService.createFunction(storeId, {
      ...req.body,
      createdBy: (req as any).auth?.userId || 'seller',
    });
    return res.status(201).json({ success: true, fn });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/functions/:fnId', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const fn = await StoreFunctionService.getFunction(storeId, String(req.params.fnId));
    if (!fn) return res.status(404).json({ success: false, error: 'Function not found' });
    return res.json({ success: true, fn });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.patch('/editor/:storeId/functions/:fnId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const fn = await StoreFunctionService.updateFunction(storeId, String(req.params.fnId), req.body);
    return res.json({ success: true, fn });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.delete('/editor/:storeId/functions/:fnId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    await StoreFunctionService.deleteFunction(storeId, String(req.params.fnId));
    return res.json({ success: true, deleted: true });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/functions/:fnId/execute', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const result = await StoreFunctionService.executeFunction(storeId, String(req.params.fnId), req.body.payload || {});
    return res.json({ success: true, result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/functions/:fnId/lint', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const fn = await StoreFunctionService.getFunction(storeId, String(req.params.fnId));
    if (!fn) return res.status(404).json({ success: false, error: 'Function not found' });
    const codeToLint = req.body?.code || fn.codeDraft || fn.code;
    const lint = StoreFunctionService.lintAndValidateCode(codeToLint);
    return res.json({ success: true, ...lint });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/functions/:fnId/deploy', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const result = await StoreFunctionService.deployFunction(storeId, String(req.params.fnId), req.body);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/functions/:fnId/versions', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const versions = await StoreFunctionService.listVersions(storeId, String(req.params.fnId));
    return res.json({ success: true, versions, count: versions.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/functions/:fnId/rollback', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const targetVersion = Number(req.body?.version);
    if (!targetVersion) return res.status(400).json({ success: false, error: 'version is required' });
    const fn = await StoreFunctionService.rollbackFunction(storeId, String(req.params.fnId), targetVersion);
    return res.json({ success: true, fn });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// Hooks
editorRoutes.get('/editor/:storeId/hooks', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const hooks = await StoreHookService.listHooks(storeId);
    return res.json({ success: true, hooks, count: hooks.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/hooks', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const hook = await StoreHookService.createHook(storeId, req.body);
    return res.status(201).json({ success: true, hook });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.patch('/editor/:storeId/hooks/:hookId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const hook = await StoreHookService.updateHook(storeId, String(req.params.hookId), req.body);
    return res.json({ success: true, hook });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.delete('/editor/:storeId/hooks/:hookId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    await StoreHookService.deleteHook(storeId, String(req.params.hookId));
    return res.json({ success: true, deleted: true });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/hooks/:hookId/logs', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const logs = await StoreHookService.listLogs(storeId, String(req.params.hookId));
    return res.json({ success: true, logs, count: logs.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/hooks/dispatch', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const results = await StoreHookService.dispatch(storeId, req.body.eventType, req.body.payload || {});
    return res.json({ success: true, results });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// Flows
editorRoutes.get('/editor/:storeId/flows', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const flows = await StoreFlowService.listFlows(storeId);
    return res.json({ success: true, flows, count: flows.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/flows', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const flow = await StoreFlowService.createFlow(storeId, req.body);
    return res.status(201).json({ success: true, flow });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.patch('/editor/:storeId/flows/:flowId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const flow = await StoreFlowService.updateFlow(storeId, String(req.params.flowId), req.body);
    return res.json({ success: true, flow });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.delete('/editor/:storeId/flows/:flowId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    await StoreFlowService.deleteFlow(storeId, String(req.params.flowId));
    return res.json({ success: true, deleted: true });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/flows/:flowId/test', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const result = await StoreFlowService.executeFlow(String(req.params.flowId), storeId, req.body.payload || {});
    return res.json({ success: true, result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/flows/:flowId/runs', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const runs = await StoreFlowService.listRuns(storeId, String(req.params.flowId));
    return res.json({ success: true, runs, count: runs.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.get('/editor/:storeId/flows/runs/:runId', async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const run = await StoreFlowService.getRun(storeId, String(req.params.runId));
    if (!run) return res.status(404).json({ success: false, error: 'Flow run not found.' });
    return res.json({ success: true, run });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

editorRoutes.post('/editor/:storeId/flows/runs/:runId/retry', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const result = await StoreFlowService.retryRun(storeId, String(req.params.runId), req.body);
    return res.json({ success: result.ok, ...result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 8. FLOW 23: PUBLISHING PIPELINE & STORE DEPLOYMENTS
// =========================================================================

/** POST /api/editor/:storeId/validate — Run pre-deployment publish checks */
editorRoutes.post('/editor/:storeId/validate', requireStoreRole('staff'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const report = await PublishingPipelineService.runPublishChecks(storeId);
    return res.json({ success: report.passed, report });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/** POST /api/editor/:storeId/publish — Execute full publishing pipeline */
editorRoutes.post(
  '/editor/:storeId/publish',
  requireStoreRole('admin'),
  validateRequest({ body: publishPipelineSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const authorId = (req as any).auth?.userId || 'admin';
      const result = await PublishingPipelineService.publish(storeId, {
        releaseName: req.body.releaseName || req.body.name,
        summary: req.body.summary,
        force: req.body.force,
        authorId,
      });

      return res.status(201).json({
        success: true,
        deployment: result.deployment,
        snapshotId: result.snapshot.id,
        version: result.deployment.version,
        pagesPublished: result.deployment.pagesCount,
        revalidatedPaths: result.deployment.revalidatedPaths,
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/editor/:storeId/rollback/:targetId — Instant rollback to snapshot */
editorRoutes.post('/editor/:storeId/rollback/:targetId', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const authorId = (req as any).auth?.userId || 'admin';
    const result = await PublishingPipelineService.rollback(storeId, String(req.params.targetId), authorId);

    return res.json({
      success: true,
      restored: true,
      deployment: result.deployment,
      snapshotId: result.restoredSnapshot.id,
      version: result.deployment.version,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/** GET /api/editor/:storeId/deployments — List deployment history */
editorRoutes.get('/editor/:storeId/deployments', requireStoreRole('staff'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const status = req.query.status as any;
    const deployments = await PublishingPipelineService.listDeployments(storeId, status);
    return res.json({ success: true, deployments });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/** GET /api/editor/:storeId/deployments/:deploymentId — Get deployment details */
editorRoutes.get('/editor/:storeId/deployments/:deploymentId', requireStoreRole('staff'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const deployment = await PublishingPipelineService.getDeployment(storeId, String(req.params.deploymentId));
    if (!deployment) {
      return res.status(404).json({ success: false, error: 'Deployment not found' });
    }
    return res.json({ success: true, deployment });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/** GET /api/editor/:storeId/snapshots — List deployment snapshots */
editorRoutes.get('/editor/:storeId/snapshots', requireStoreRole('staff'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const snapshots = await PublishingPipelineService.listSnapshots(storeId);
    return res.json({ success: true, snapshots });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/** GET /api/editor/:storeId/snapshots/:snapshotId — Get single snapshot details */
editorRoutes.get('/editor/:storeId/snapshots/:snapshotId', requireStoreRole('staff'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const snapshot = await PublishingPipelineService.getSnapshot(storeId, String(req.params.snapshotId));
    if (!snapshot) {
      return res.status(404).json({ success: false, error: 'Snapshot not found' });
    }
    return res.json({ success: true, snapshot });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 8. FLOW 22: OFFLINE EDITOR + SYNC & CONFLICT RESOLUTION
// =========================================================================

/** POST /api/editor/:storeId/offline/mutate — Record offline change & add to sync queue */
editorRoutes.post(
  '/editor/:storeId/offline/mutate',
  requireStoreRole('staff'),
  validateRequest({ body: recordMutationSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = await EditorOfflineSyncService.recordOfflineChange(storeId, req.body);
      return res.status(201).json({ success: true, ...result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/editor/:storeId/offline/push — Push queued changes & compare versions */
editorRoutes.post(
  '/editor/:storeId/offline/push',
  requireStoreRole('staff'),
  validateRequest({ body: pushSyncQueueSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = await EditorOfflineSyncService.pushQueuedChanges(storeId, req.body);
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** GET /api/editor/:storeId/offline/queue — List queued mutations */
editorRoutes.get(
  '/editor/:storeId/offline/queue',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const status = req.query.status as any;
      const queue = await EditorOfflineSyncService.getSyncQueue(storeId, status);
      return res.json({ success: true, queue });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** GET /api/editor/:storeId/offline/conflicts — List conflicts */
editorRoutes.get(
  '/editor/:storeId/offline/conflicts',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const status = req.query.status as any;
      const conflicts = await EditorOfflineSyncService.listConflicts(storeId, status);
      return res.json({ success: true, conflicts });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** GET /api/editor/:storeId/offline/conflicts/:conflictId — Get single conflict details */
editorRoutes.get(
  '/editor/:storeId/offline/conflicts/:conflictId',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const conflict = await EditorOfflineSyncService.getConflict(
        storeId,
        String(req.params.conflictId)
      );
      if (!conflict) {
        return res.status(404).json({ success: false, error: 'Conflict not found' });
      }
      return res.json({ success: true, conflict });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/editor/:storeId/offline/conflicts/:conflictId/resolve — Resolve conflict */
editorRoutes.post(
  '/editor/:storeId/offline/conflicts/:conflictId/resolve',
  requireStoreRole('admin'),
  validateRequest({ body: resolveConflictSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const { resolution, customPayload, resolvedBy } = req.body;
      const result = await EditorOfflineSyncService.resolveConflict(
        storeId,
        String(req.params.conflictId),
        resolution,
        customPayload,
        resolvedBy || (req as any).auth?.userId || 'admin'
      );
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** GET /api/editor/:storeId/offline/status — Get network connectivity status */
editorRoutes.get(
  '/editor/:storeId/offline/status',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const isOnline = EditorOfflineSyncService.isOnline(storeId);
      return res.json({ success: true, isOnline, isOffline: !isOnline });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/editor/:storeId/offline/status — Set network connectivity status */
editorRoutes.post(
  '/editor/:storeId/offline/status',
  requireStoreRole('staff'),
  validateRequest({ body: networkStatusSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const { isOnline } = req.body;
      EditorOfflineSyncService.setNetworkStatus(storeId, isOnline);
      return res.json({ success: true, isOnline, isOffline: !isOnline });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 9. FLOW 24: STOREFRONT REVALIDATION
// =========================================================================

/** POST /api/editor/:storeId/revalidate — Invalidate ISR cache for this store */
editorRoutes.post('/editor/:storeId/revalidate', requireStoreRole('admin'), async (req: Request, res: Response) => {
  try {
    const storeId = req.tenant!.storeId;
    const paths = Array.isArray(req.body?.paths) ? req.body.paths : undefined;
    const count = StorefrontRenderingService.revalidateStore(storeId, paths);
    return res.json({
      success: true,
      revalidated: true,
      storeId,
      invalidatedEntriesCount: count,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

