/**
 * Step 10: Functions / Hooks / Flows / Custom Routes / Schema Builder
 *
 * Full CRUD + execution endpoints for:
 *   - Custom content schemas & records
 *   - Store functions (sandboxed JS)
 *   - Store hooks (lifecycle event handlers)
 *   - Automation flows
 *   - Custom storefront routes
 */

import { Router, Request, Response } from 'express';
import { CustomSchemaService } from '../services/customSchemaService.js';
import { StoreFlowService } from '../services/storeFlowService.js';
import { StoreFunctionService } from '../services/storeFunctionService.js';
import { StoreHookService } from '../services/storeHookService.js';
import { CustomRouteService } from '../services/customRouteService.js';
import { AIStoreService } from '../services/aiStoreService.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/auth.js';
import { tenantContextMiddleware, requireStoreTenant, requireStoreRole } from '../middleware/tenantContext.js';
import {
  createCustomSchemaSchema,
  updateCustomSchemaSchema,
  createCustomRecordSchema,
  updateCustomRecordSchema,
  createStoreFlowSchema,
  updateStoreFlowSchema,
  testFlowSchema,
  createStoreFunctionSchema,
  updateStoreFunctionSchema,
  deployFunctionSchema,
  executeFunctionSchema,
  runCodeSchema,
  createStoreHookSchema,
  updateStoreHookSchema,
  dispatchHookSchema,
  createCustomRouteSchema,
  updateCustomRouteSchema,
} from '../schemas/customSchemaSchemas.js';
import {
  createAIProposalSchema,
  acceptAIProposalSchema,
  rejectAIProposalSchema,
} from '../schemas/aiStoreSchemas.js';

export const customSchemaRouter = Router();

customSchemaRouter.use(requireAuth);
customSchemaRouter.use(tenantContextMiddleware);

// =========================================================================
// 1. CUSTOM SCHEMAS & CONTENT MODELS
// =========================================================================

/** GET /api/schemas/:storeId — list schemas */
customSchemaRouter.get('/schemas/:storeId', async (req: Request, res: Response) => {
  try {
    const schemas = await CustomSchemaService.listSchemas(String(req.params.storeId));
    return res.json({ success: true, schemas });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/schemas/:storeId/:schemaId — single schema */
customSchemaRouter.get('/schemas/:storeId/:schemaId', async (req: Request, res: Response) => {
  try {
    const schema = await CustomSchemaService.getSchema(
      String(req.params.storeId),
      String(req.params.schemaId)
    );
    if (!schema) return res.status(404).json({ success: false, error: 'Schema not found.' });
    return res.json({ success: true, schema });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/schemas/:storeId — create schema */
customSchemaRouter.post(
  '/schemas/:storeId',
  requireStoreRole('staff'),
  validateRequest({ body: createCustomSchemaSchema }),
  async (req: Request, res: Response) => {
    try {
      const schema = await CustomSchemaService.createSchema(String(req.params.storeId), {
        ...req.body,
        createdBy: req.tenant?.userId || 'seller',
      });
      return res.status(201).json({ success: true, schema });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** PATCH /api/schemas/:storeId/:schemaId — update schema */
customSchemaRouter.patch(
  '/schemas/:storeId/:schemaId',
  requireStoreRole('admin'),
  validateRequest({ body: updateCustomSchemaSchema }),
  async (req: Request, res: Response) => {
    try {
      const schema = await CustomSchemaService.updateSchema(
        String(req.params.storeId),
        String(req.params.schemaId),
        req.body
      );
      return res.json({ success: true, schema });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** DELETE /api/schemas/:storeId/:schemaId — delete schema */
customSchemaRouter.delete(
  '/schemas/:storeId/:schemaId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      await CustomSchemaService.deleteSchema(
        String(req.params.storeId),
        String(req.params.schemaId)
      );
      return res.json({ success: true, message: 'Schema deleted successfully.' });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/schemas/:storeId/validate — validate an entry payload */
customSchemaRouter.post('/schemas/:storeId/validate', async (req: Request, res: Response) => {
  try {
    const { schemaId, data } = req.body;
    const schema = await CustomSchemaService.getSchema(String(req.params.storeId), schemaId);
    if (!schema) return res.status(404).json({ success: false, error: 'Schema not found.' });

    const result = CustomSchemaService.validateRecordData(schema, data);
    return res.json({ success: result.valid, valid: result.valid, errors: result.errors });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/** GET /api/schemas/:storeId/:schemaId/admin-ui — auto-generate admin UI definition */
customSchemaRouter.get('/schemas/:storeId/:schemaId/admin-ui', async (req: Request, res: Response) => {
  try {
    const schema = await CustomSchemaService.getSchema(
      String(req.params.storeId),
      String(req.params.schemaId)
    );
    if (!schema) return res.status(404).json({ success: false, error: 'Schema not found.' });

    const adminUi = CustomSchemaService.generateAdminUi(schema);
    return res.json({ success: true, adminUi });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/schemas/:storeId/:schemaId/sql-migration — generate PostgreSQL DDL */
customSchemaRouter.get('/schemas/:storeId/:schemaId/sql-migration', async (req: Request, res: Response) => {
  try {
    const schema = await CustomSchemaService.getSchema(
      String(req.params.storeId),
      String(req.params.schemaId)
    );
    if (!schema) return res.status(404).json({ success: false, error: 'Schema not found.' });

    const sql = CustomSchemaService.generateSqlMigration(String(req.params.storeId), schema);
    return res.json({ success: true, sql });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// =========================================================================
// 2. SCHEMA RECORDS (content entries)
// =========================================================================

/** GET /api/schemas/:storeId/:schemaId/records */
customSchemaRouter.get('/schemas/:storeId/:schemaId/records', async (req: Request, res: Response) => {
  try {
    const records = await CustomSchemaService.listRecords(
      String(req.params.storeId),
      String(req.params.schemaId)
    );
    return res.json({ success: true, records, count: records.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/schemas/:storeId/:schemaId/records/:recordId */
customSchemaRouter.get('/schemas/:storeId/:schemaId/records/:recordId', async (req: Request, res: Response) => {
  try {
    const record = await CustomSchemaService.getRecord(
      String(req.params.storeId),
      String(req.params.schemaId),
      String(req.params.recordId)
    );
    if (!record) return res.status(404).json({ success: false, error: 'Record not found.' });
    return res.json({ success: true, record });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/schemas/:storeId/:schemaId/records */
customSchemaRouter.post(
  '/schemas/:storeId/:schemaId/records',
  requireStoreRole('staff'),
  validateRequest({ body: createCustomRecordSchema }),
  async (req: Request, res: Response) => {
    try {
      const record = await CustomSchemaService.createRecord(
        String(req.params.storeId),
        String(req.params.schemaId),
        req.body.data,
        req.body.slug,
        req.body.published
      );
      return res.status(201).json({ success: true, record });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** PATCH /api/schemas/:storeId/:schemaId/records/:recordId */
customSchemaRouter.patch(
  '/schemas/:storeId/:schemaId/records/:recordId',
  requireStoreRole('staff'),
  validateRequest({ body: updateCustomRecordSchema }),
  async (req: Request, res: Response) => {
    try {
      const record = await CustomSchemaService.updateRecord(
        String(req.params.storeId),
        String(req.params.schemaId),
        String(req.params.recordId),
        req.body
      );
      return res.json({ success: true, record });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** DELETE /api/schemas/:storeId/:schemaId/records/:recordId */
customSchemaRouter.delete(
  '/schemas/:storeId/:schemaId/records/:recordId',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      await CustomSchemaService.deleteRecord(
        String(req.params.storeId),
        String(req.params.recordId)
      );
      return res.json({ success: true, message: 'Record deleted.' });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 3. STORE FLOWS (automation flows)
// =========================================================================

/** GET /api/flows/:storeId */
customSchemaRouter.get('/flows/:storeId', async (req: Request, res: Response) => {
  try {
    const flows = await StoreFlowService.listFlows(String(req.params.storeId));
    return res.json({ success: true, flows });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/flows/:storeId/:flowId */
customSchemaRouter.get('/flows/:storeId/:flowId', async (req: Request, res: Response) => {
  try {
    const flows = await StoreFlowService.listFlows(String(req.params.storeId));
    const flow = flows.find((f) => f.id === String(req.params.flowId));
    if (!flow) return res.status(404).json({ success: false, error: 'Flow not found.' });
    return res.json({ success: true, flow });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/flows/:storeId/:flowId/logs */
customSchemaRouter.get('/flows/:storeId/:flowId/logs', async (req: Request, res: Response) => {
  try {
    const logs = await StoreFlowService.getRunLogs(
      String(req.params.storeId),
      String(req.params.flowId)
    );
    return res.json({ success: true, logs });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/flows/:storeId/:flowId/runs — list run history */
customSchemaRouter.get('/flows/:storeId/:flowId/runs', async (req: Request, res: Response) => {
  try {
    const runs = await StoreFlowService.listRuns(
      String(req.params.storeId),
      String(req.params.flowId)
    );
    return res.json({ success: true, runs, count: runs.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/flows/:storeId/runs/:runId — get run details with all steps */
customSchemaRouter.get('/flows/:storeId/runs/:runId', async (req: Request, res: Response) => {
  try {
    const run = await StoreFlowService.getRun(
      String(req.params.storeId),
      String(req.params.runId)
    );
    if (!run) return res.status(404).json({ success: false, error: 'Flow run not found.' });
    return res.json({ success: true, run });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/flows/:storeId/runs/:runId/retry — retry a failed run from step */
customSchemaRouter.post(
  '/flows/:storeId/runs/:runId/retry',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const result = await StoreFlowService.retryRun(
        String(req.params.storeId),
        String(req.params.runId),
        req.body
      );
      return res.json({ success: result.ok, ...result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/flows/:storeId — create flow */
customSchemaRouter.post(
  '/flows/:storeId',
  requireStoreRole('admin'),
  validateRequest({ body: createStoreFlowSchema }),
  async (req: Request, res: Response) => {
    try {
      const flow = await StoreFlowService.createFlow(String(req.params.storeId), req.body);
      return res.status(201).json({ success: true, flow });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** PATCH /api/flows/:storeId/:flowId — update flow */
customSchemaRouter.patch(
  '/flows/:storeId/:flowId',
  requireStoreRole('admin'),
  validateRequest({ body: updateStoreFlowSchema }),
  async (req: Request, res: Response) => {
    try {
      const flow = await StoreFlowService.updateFlow(
        String(req.params.storeId),
        String(req.params.flowId),
        req.body
      );
      return res.json({ success: true, flow });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** DELETE /api/flows/:storeId/:flowId — delete flow */
customSchemaRouter.delete(
  '/flows/:storeId/:flowId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      await StoreFlowService.deleteFlow(String(req.params.storeId), String(req.params.flowId));
      return res.json({ success: true, message: 'Flow deleted.' });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/flows/:storeId/:flowId/execute — trigger a flow */
customSchemaRouter.post('/flows/:storeId/:flowId/execute', async (req: Request, res: Response) => {
  try {
    const result = await StoreFlowService.executeFlow(
      String(req.params.flowId),
      String(req.params.storeId),
      req.body || {}
    );
    return res.json({ success: result.ok, result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/** POST /api/flows/:storeId/test — dry-run steps without saving */
customSchemaRouter.post(
  '/flows/:storeId/test',
  requireStoreRole('admin'),
  validateRequest({ body: testFlowSchema }),
  async (req: Request, res: Response) => {
    try {
      const { flowId, payload } = req.body;
      const result = await StoreFlowService.executeFlow(
        flowId,
        String(req.params.storeId),
        payload || {}
      );
      return res.json({ success: result.ok, result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 4. STORE FUNCTIONS (sandboxed JS logic)
// =========================================================================

/** GET /api/functions/:storeId */
customSchemaRouter.get('/functions/:storeId', async (req: Request, res: Response) => {
  try {
    const functions = await StoreFunctionService.listFunctions(String(req.params.storeId));
    return res.json({ success: true, functions });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/functions/:storeId/:functionId */
customSchemaRouter.get('/functions/:storeId/:functionId', async (req: Request, res: Response) => {
  try {
    const fn = await StoreFunctionService.getFunction(
      String(req.params.storeId),
      String(req.params.functionId)
    );
    if (!fn) return res.status(404).json({ success: false, error: 'Function not found.' });
    return res.json({ success: true, function: fn });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/functions/:storeId — create function */
customSchemaRouter.post(
  '/functions/:storeId',
  requireStoreRole('admin'),
  validateRequest({ body: createStoreFunctionSchema }),
  async (req: Request, res: Response) => {
    try {
      const fn = await StoreFunctionService.createFunction(
        String(req.params.storeId),
        req.body
      );
      return res.status(201).json({ success: true, function: fn });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** PATCH /api/functions/:storeId/:functionId — update function */
customSchemaRouter.patch(
  '/functions/:storeId/:functionId',
  requireStoreRole('admin'),
  validateRequest({ body: updateStoreFunctionSchema }),
  async (req: Request, res: Response) => {
    try {
      const fn = await StoreFunctionService.updateFunction(
        String(req.params.storeId),
        String(req.params.functionId),
        req.body
      );
      return res.json({ success: true, function: fn });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** DELETE /api/functions/:storeId/:functionId — delete function */
customSchemaRouter.delete(
  '/functions/:storeId/:functionId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      await StoreFunctionService.deleteFunction(
        String(req.params.storeId),
        String(req.params.functionId)
      );
      return res.json({ success: true, message: 'Function deleted.' });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/functions/:storeId/:functionId/lint — run linter & security scanner */
customSchemaRouter.post(
  '/functions/:storeId/:functionId/lint',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const fn = await StoreFunctionService.getFunction(
        String(req.params.storeId),
        String(req.params.functionId)
      );
      if (!fn) return res.status(404).json({ success: false, error: 'Function not found.' });

      const codeToLint = req.body?.code || fn.codeDraft || fn.code;
      const lintResult = StoreFunctionService.lintAndValidateCode(codeToLint);
      return res.json({ success: true, ...lintResult });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/functions/:storeId/:functionId/deploy — approve & deploy */
customSchemaRouter.post(
  '/functions/:storeId/:functionId/deploy',
  requireStoreRole('admin'),
  validateRequest({ body: deployFunctionSchema }),
  async (req: Request, res: Response) => {
    try {
      const approver = req.body?.approvedBy || req.tenant?.userId || 'admin';
      const fn = await StoreFunctionService.deployFunction(
        String(req.params.storeId),
        String(req.params.functionId),
        approver
      );
      return res.json({ success: true, function: fn });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/functions/:storeId/:functionId/rollback/:version — rollback to snapshot */
customSchemaRouter.post(
  '/functions/:storeId/:functionId/rollback/:version',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const targetVersion = Number(req.params.version);
      const fn = await StoreFunctionService.rollbackFunction(
        String(req.params.storeId),
        String(req.params.functionId),
        targetVersion
      );
      return res.json({ success: true, function: fn });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** GET /api/functions/:storeId/:functionId/versions — list version history */
customSchemaRouter.get(
  '/functions/:storeId/:functionId/versions',
  async (req: Request, res: Response) => {
    try {
      const versions = await StoreFunctionService.listVersions(
        String(req.params.storeId),
        String(req.params.functionId)
      );
      return res.json({ success: true, versions, count: versions.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/functions/:storeId/:functionId/execute — invoke a stored function */
customSchemaRouter.post(
  '/functions/:storeId/:functionId/execute',
  validateRequest({ body: executeFunctionSchema }),
  async (req: Request, res: Response) => {
    try {
      const result = await StoreFunctionService.executeFunction(
        String(req.params.storeId),
        String(req.params.functionId),
        req.body.payload || {},
        {
          user: req.tenant,
          permissions: req.tenant?.role ? [req.tenant.role] : [],
        }
      );
      return res.json({ success: result.success, result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/functions/:storeId/run — scratch/dry-run code without saving */
customSchemaRouter.post(
  '/functions/:storeId/run',
  requireStoreRole('admin'),
  validateRequest({ body: runCodeSchema }),
  async (req: Request, res: Response) => {
    try {
      const result = await StoreFunctionService.runCode(
        req.body.code,
        req.body.payload || {},
        req.body.secrets || {}
      );
      return res.json({ success: result.success, result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 5. STORE HOOKS (lifecycle event handlers)
// =========================================================================

/** GET /api/hooks/:storeId */
customSchemaRouter.get('/hooks/:storeId', async (req: Request, res: Response) => {
  try {
    const hooks = await StoreHookService.listHooks(String(req.params.storeId));
    return res.json({ success: true, hooks, count: hooks.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/hooks/:storeId/:hookId */
customSchemaRouter.get('/hooks/:storeId/:hookId', async (req: Request, res: Response) => {
  try {
    const hook = await StoreHookService.getHook(
      String(req.params.storeId),
      String(req.params.hookId)
    );
    if (!hook) return res.status(404).json({ success: false, error: 'Hook not found.' });
    return res.json({ success: true, hook });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/hooks/:storeId/:hookId/logs — view run history */
customSchemaRouter.get('/hooks/:storeId/:hookId/logs', async (req: Request, res: Response) => {
  try {
    const logs = await StoreHookService.listLogs(
      String(req.params.storeId),
      String(req.params.hookId)
    );
    return res.json({ success: true, logs, count: logs.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/hooks/:storeId — create hook */
customSchemaRouter.post(
  '/hooks/:storeId',
  requireStoreRole('admin'),
  validateRequest({ body: createStoreHookSchema }),
  async (req: Request, res: Response) => {
    try {
      const hook = await StoreHookService.createHook(String(req.params.storeId), req.body);
      return res.status(201).json({ success: true, hook });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** PATCH /api/hooks/:storeId/:hookId — update hook */
customSchemaRouter.patch(
  '/hooks/:storeId/:hookId',
  requireStoreRole('admin'),
  validateRequest({ body: updateStoreHookSchema }),
  async (req: Request, res: Response) => {
    try {
      const hook = await StoreHookService.updateHook(
        String(req.params.storeId),
        String(req.params.hookId),
        req.body
      );
      return res.json({ success: true, hook });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** DELETE /api/hooks/:storeId/:hookId — delete hook */
customSchemaRouter.delete(
  '/hooks/:storeId/:hookId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      await StoreHookService.deleteHook(
        String(req.params.storeId),
        String(req.params.hookId)
      );
      return res.json({ success: true, message: 'Hook deleted.' });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/hooks/:storeId/dispatch — manually dispatch a hook event (for testing) */
customSchemaRouter.post(
  '/hooks/:storeId/dispatch',
  requireStoreRole('admin'),
  validateRequest({ body: dispatchHookSchema }),
  async (req: Request, res: Response) => {
    try {
      const results = await StoreHookService.dispatch(
        String(req.params.storeId),
        req.body.eventType,
        req.body.payload || {}
      );
      return res.json({ success: true, results });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 6. CUSTOM ROUTES (storefront dynamic routing)
// =========================================================================

/** GET /api/routes/:storeId — list all routes */
customSchemaRouter.get('/routes/:storeId', async (req: Request, res: Response) => {
  try {
    const routes = await CustomRouteService.listRoutes(String(req.params.storeId));
    return res.json({ success: true, routes, count: routes.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/routes/:storeId/resolve — resolve a path to a route match */
customSchemaRouter.get('/routes/:storeId/resolve', async (req: Request, res: Response) => {
  try {
    const pathname = String(req.query.path || '/');
    const match = await CustomRouteService.resolveRoute(String(req.params.storeId), pathname);
    if (!match) return res.status(404).json({ success: false, error: 'No matching route found.' });
    return res.json({ success: true, match });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/routes/:storeId/execute — resolve and execute the route target */
customSchemaRouter.post('/routes/:storeId/execute', async (req: Request, res: Response) => {
  try {
    const { pathname, context } = req.body;
    if (!pathname) return res.status(400).json({ success: false, error: 'pathname is required.' });

    const result = await CustomRouteService.executeRoute(
      String(req.params.storeId),
      pathname,
      {
        ...context,
        userRole: req.tenant?.role,
        userId: req.tenant?.userId,
      }
    );
    return res.status(result.statusCode || 200).json(result);
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/routes/:storeId/:routeId — single route */
customSchemaRouter.get('/routes/:storeId/:routeId', async (req: Request, res: Response) => {
  try {
    const route = await CustomRouteService.getRoute(
      String(req.params.storeId),
      String(req.params.routeId)
    );
    if (!route) return res.status(404).json({ success: false, error: 'Route not found.' });
    return res.json({ success: true, route });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/routes/:storeId — create custom route */
customSchemaRouter.post(
  '/routes/:storeId',
  requireStoreRole('admin'),
  validateRequest({ body: createCustomRouteSchema }),
  async (req: Request, res: Response) => {
    try {
      const route = await CustomRouteService.createRoute(String(req.params.storeId), req.body);
      return res.status(201).json({ success: true, route });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** PATCH /api/routes/:storeId/:routeId — update custom route */
customSchemaRouter.patch(
  '/routes/:storeId/:routeId',
  requireStoreRole('admin'),
  validateRequest({ body: updateCustomRouteSchema }),
  async (req: Request, res: Response) => {
    try {
      const route = await CustomRouteService.updateRoute(
        String(req.params.storeId),
        String(req.params.routeId),
        req.body
      );
      return res.json({ success: true, route });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** DELETE /api/routes/:storeId/:routeId — delete route */
customSchemaRouter.delete(
  '/routes/:storeId/:routeId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      await CustomRouteService.deleteRoute(
        String(req.params.storeId),
        String(req.params.routeId)
      );
      return res.json({ success: true, message: 'Route deleted.' });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 6. FLOW 21: AI-ASSISTED STORE BUILDING
// =========================================================================

/** POST /api/custom/ai/:storeId/propose — Propose AI change */
customSchemaRouter.post(
  '/ai/:storeId/propose',
  requireStoreRole('staff'),
  validateRequest({ body: createAIProposalSchema }),
  async (req: Request, res: Response) => {
    try {
      const { action, prompt, targetId, options } = req.body;
      const result = await AIStoreService.propose(
        String(req.params.storeId),
        action,
        prompt,
        { ...options, targetId }
      );
      return res.status(201).json({ success: true, ...result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/custom/ai/:storeId/proposals/:proposalId/accept — Accept AI proposal */
customSchemaRouter.post(
  '/ai/:storeId/proposals/:proposalId/accept',
  requireStoreRole('admin'),
  validateRequest({ body: acceptAIProposalSchema }),
  async (req: Request, res: Response) => {
    try {
      const { reviewerId, approvalNotes } = req.body;
      const result = await AIStoreService.acceptProposal(
        String(req.params.storeId),
        String(req.params.proposalId),
        reviewerId,
        approvalNotes
      );
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** POST /api/custom/ai/:storeId/proposals/:proposalId/reject — Reject AI proposal */
customSchemaRouter.post(
  '/ai/:storeId/proposals/:proposalId/reject',
  requireStoreRole('admin'),
  validateRequest({ body: rejectAIProposalSchema }),
  async (req: Request, res: Response) => {
    try {
      const { reviewerId, reason } = req.body;
      const result = await AIStoreService.rejectProposal(
        String(req.params.storeId),
        String(req.params.proposalId),
        reviewerId,
        reason
      );
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** GET /api/custom/ai/:storeId/proposals — List proposals */
customSchemaRouter.get(
  '/ai/:storeId/proposals',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const status = req.query.status as any;
      const proposals = await AIStoreService.listProposals(String(req.params.storeId), status);
      return res.json({ success: true, proposals });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** GET /api/custom/ai/:storeId/proposals/:proposalId — Get single proposal */
customSchemaRouter.get(
  '/ai/:storeId/proposals/:proposalId',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const proposal = await AIStoreService.getProposal(
        String(req.params.storeId),
        String(req.params.proposalId)
      );
      if (!proposal) {
        return res.status(404).json({ success: false, error: 'Proposal not found' });
      }
      return res.json({ success: true, proposal });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

/** GET /api/custom/ai/:storeId/logs — List audit logs */
customSchemaRouter.get(
  '/ai/:storeId/logs',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const limit = Number(req.query.limit) || 50;
      const logs = await AIStoreService.listLogs(String(req.params.storeId), limit);
      return res.json({ success: true, logs });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);
