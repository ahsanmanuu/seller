/**
 * Store Function Service (Flow 18: Function Builder)
 *
 * Purpose:
 * Enables merchants to define, test, and deploy server-side business logic and APIs.
 *
 * Supported Function Types:
 *   - api_endpoint      : Direct REST endpoint invoked by storefront or client apps
 *   - webhook_handler   : Receives incoming webhooks (Stripe, Razorpay, Shiprocket, ERPs)
 *   - background_action : Periodic, queue-driven or asynchronous processing task
 *   - loader            : Server-side data loader for dynamic storefront block rendering
 *   - hook_action       : Lifecycle trigger tied to store events (order.created, product.updated)
 *
 * Safety Rules Enforced:
 *   1. Generated/edited code starts in 'draft' status by default.
 *   2. Code must pass lint and security scanning (AST syntax + forbidden token checks).
 *   3. Deploy only after approval (promotes codeDraft to code, increments version, saves immutable snapshot).
 *   4. No unsafe eval or dynamic Function constructor permitted.
 *   5. Secrets (API keys, webhook tokens) securely injected into the isolated sandbox context.
 */

import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { logger } from '../observability/logger.js';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import vm from 'vm';
import type {
  StoreFunction,
  StoreFunctionVersion,
  FunctionType,
  FunctionHttpMethod,
  FunctionStatus,
  CodeLintResult,
} from '../db/schema.js';

export type {
  StoreFunction,
  StoreFunctionVersion,
  FunctionType,
  FunctionHttpMethod,
  FunctionStatus,
  CodeLintResult,
};

export interface FunctionExecutionResult {
  success: boolean;
  output?: any;
  error?: string;
  executionTimeMs: number;
  logs: string[];
}

export interface FunctionExecutionContext {
  user?: any;
  query?: Record<string, any>;
  headers?: Record<string, string>;
  permissions?: string[];
  requireDeployed?: boolean;
}

// In-memory fallback
const localFunctions: StoreFunction[] = [];
const localVersions: StoreFunctionVersion[] = [];

export class StoreFunctionService {
  public static clearLocalFunctions(): void {
    localFunctions.length = 0;
    localVersions.length = 0;
  }

  // ---------------------------------------------------------------------------
  // 1. SAFETY & LINTING ENGINE
  // ---------------------------------------------------------------------------

  /**
   * Statically inspects code for syntax validity and forbidden security patterns.
   */
  public static lintAndValidateCode(code: string): CodeLintResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const securityViolations: string[] = [];

    if (!code || typeof code !== 'string' || code.trim().length === 0) {
      warnings.push('Function body is empty.');
    }

    // 1. Syntax check via V8 Script Compilation
    try {
      new vm.Script(`(async function(payload, context, secrets) {\n${code}\n})`, {
        filename: 'lint_validator.js',
      });
    } catch (err: any) {
      errors.push(`Syntax error: ${err.message}`);
    }

    // 2. Strict Security Scanner (No unsafe eval, process escaping, imports, child processes)
    if (/\beval\s*\(/i.test(code)) {
      securityViolations.push('Unsafe eval() is strictly forbidden in server-side functions.');
    }

    if (/\bFunction\s*\(/i.test(code)) {
      securityViolations.push('Dynamic Function constructor is strictly forbidden.');
    }

    if (/\bprocess\s*\.\s*(?:exit|kill|abort)\b/i.test(code)) {
      securityViolations.push('Process manipulation (process.exit, process.kill) is not permitted.');
    }

    if (/\bprocess\s*\.\s*env\b/i.test(code)) {
      securityViolations.push(
        'Direct access to process.env is forbidden. Use injected secrets instead.'
      );
    }

    if (/\brequire\s*\(/i.test(code)) {
      securityViolations.push('Module require() is forbidden inside the execution sandbox.');
    }

    if (/\bimport\s*\(/i.test(code)) {
      securityViolations.push('Dynamic import() is forbidden inside the execution sandbox.');
    }

    if (/\bchild_process\b/i.test(code)) {
      securityViolations.push('Child process execution is strictly forbidden.');
    }

    if (/\b__proto__\b/i.test(code) || /\bprototype\s*\.\s*__proto__\b/i.test(code)) {
      securityViolations.push('Prototype pollution patterns are forbidden.');
    }

    if (/\b(?:127\.0\.0\.1|localhost|169\.254\.169\.254)\b/i.test(code)) {
      securityViolations.push('Access to internal host network or cloud metadata is forbidden.');
    }

    const valid = errors.length === 0 && securityViolations.length === 0;
    return { valid, errors, warnings, securityViolations };
  }

  // ---------------------------------------------------------------------------
  // 2. CRUD OPERATIONS
  // ---------------------------------------------------------------------------

  public static async listFunctions(storeId: string): Promise<StoreFunction[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('store_functions')
          .select('*')
          .eq('store_id', storeId)
          .order('created_at', { ascending: false });

        if (!error && data) return data.map(this.mapRow);
      } catch (err) {
        logger.warn('StoreFunctionService: remote list failed', { err });
      }
    }

    if (!db.storeFunctions) db.storeFunctions = [];
    const combined = [...localFunctions, ...db.storeFunctions];
    const unique = new Map<string, StoreFunction>();
    for (const f of combined) {
      if (f.storeId === storeId) unique.set(f.id, f);
    }
    return Array.from(unique.values());
  }

  public static async getFunction(
    storeId: string,
    functionIdOrSlug: string
  ): Promise<StoreFunction | null> {
    const fns = await this.listFunctions(storeId);
    return (
      fns.find(
        (f) =>
          f.id === functionIdOrSlug ||
          f.slug === functionIdOrSlug ||
          f.name === functionIdOrSlug ||
          f.routePath === functionIdOrSlug
      ) || null
    );
  }

  /**
   * Create a function.
   * Safety Rule 1: Always starts in 'draft' status by default.
   */
  public static async createFunction(
    storeId: string,
    params: {
      name: string;
      slug?: string;
      description?: string;
      functionType?: FunctionType | string;
      routePath?: string;
      method?: FunctionHttpMethod;
      inputSchema?: Record<string, any>;
      outputSchema?: Record<string, any>;
      code?: string;
      codeDraft?: string;
      status?: FunctionStatus;
      permissions?: string[];
      secrets?: Record<string, string>;
      runtime?: 'javascript' | 'typescript';
      isActive?: boolean;
      timeoutMs?: number;
      createdBy?: string;
    }
  ): Promise<StoreFunction> {
    // 1. Name and slug uniqueness
    const existingName = await this.getFunction(storeId, params.name);
    if (existingName) {
      throw new Error(`A function named "${params.name}" already exists in store "${storeId}".`);
    }

    const slug =
      params.slug ||
      params.name
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-');
    const existingSlug = (await this.listFunctions(storeId)).find((f) => f.slug === slug);
    if (existingSlug) {
      throw new Error(`A function with slug "${slug}" already exists in store "${storeId}".`);
    }

    const codeDraft = params.codeDraft || params.code || '';
    const runtime = params.runtime || 'javascript';

    // 2. Syntax & Security verification
    if (runtime !== 'typescript') {
      const lint = this.lintAndValidateCode(codeDraft);
      if (!lint.valid) {
        const issues = [...lint.errors, ...lint.securityViolations].join('; ');
        throw new Error(`Function validation failed: ${issues}`);
      }
    }

    const functionType = this.normalizeType(params.functionType);
    const method = params.method || 'POST';
    const routePath = params.routePath || `/api/custom/${slug}`;
    const now = new Date().toISOString();

    const fn: StoreFunction = {
      id: `fn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      storeId,
      name: params.name,
      slug,
      description: params.description,
      functionType,
      routePath,
      method,
      inputSchema: params.inputSchema || {},
      outputSchema: params.outputSchema || {},
      code: params.code || codeDraft,
      codeDraft,
      status: params.status || 'draft',
      permissions: params.permissions || [],
      secrets: params.secrets || {},
      runtime,
      version: 1,
      isActive: params.isActive !== false,
      timeoutMs: Math.min(params.timeoutMs || 3000, 30_000),
      deployedAt: null,
      deployedBy: null,
      createdAt: now,
      updatedAt: now,
      createdBy: params.createdBy || 'seller',
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('store_functions').insert(this.toRow(fn));
      } catch (err) {
        logger.warn('StoreFunctionService: remote insert failed', { err });
      }
    }

    localFunctions.unshift(fn);
    if (!db.storeFunctions) db.storeFunctions = [];
    db.storeFunctions.unshift(fn);
    db.save();

    await emit('function.created' as any, { storeId, functionId: fn.id, slug: fn.slug });

    return fn;
  }

  /**
   * Update an existing function.
   * If codeDraft or code is updated, the function reverts to 'draft' status until redeployed.
   */
  public static async updateFunction(
    storeId: string,
    functionId: string,
    updates: Partial<{
      name?: string;
      slug?: string;
      description?: string;
      functionType?: FunctionType | string;
      routePath?: string;
      method?: FunctionHttpMethod;
      inputSchema?: Record<string, any>;
      outputSchema?: Record<string, any>;
      code?: string;
      codeDraft?: string;
      permissions?: string[];
      secrets?: Record<string, string>;
      runtime?: 'javascript' | 'typescript';
      isActive?: boolean;
      timeoutMs?: number;
      version?: number;
      status?: FunctionStatus;
    }>
  ): Promise<StoreFunction> {
    const fn = await this.getFunction(storeId, functionId);
    if (!fn) throw new Error(`Function "${functionId}" not found in store "${storeId}".`);

    // Verify name uniqueness if renaming
    if (updates.name && updates.name !== fn.name) {
      const conflict = await this.getFunction(storeId, updates.name);
      if (conflict && conflict.id !== fn.id) {
        throw new Error(`A function named "${updates.name}" already exists.`);
      }
    }

    let codeDraft = updates.codeDraft !== undefined ? updates.codeDraft : fn.codeDraft;
    if (updates.code !== undefined && updates.codeDraft === undefined) {
      codeDraft = updates.code;
    }

    if (codeDraft !== fn.codeDraft && fn.runtime !== 'typescript') {
      const lint = this.lintAndValidateCode(codeDraft);
      if (!lint.valid) {
        const issues = [...lint.errors, ...lint.securityViolations].join('; ');
        throw new Error(`Function validation failed: ${issues}`);
      }
    }

    const codeChanged = codeDraft !== fn.codeDraft;
    const now = new Date().toISOString();

    const updated: StoreFunction = {
      ...fn,
      ...updates,
      functionType: updates.functionType ? this.normalizeType(updates.functionType) : fn.functionType,
      codeDraft,
      code: updates.code !== undefined ? updates.code : fn.code,
      status: updates.status !== undefined ? updates.status : (codeChanged ? 'draft' : fn.status),
      version: updates.version !== undefined ? updates.version : fn.version,
      timeoutMs: updates.timeoutMs ? Math.min(updates.timeoutMs, 30_000) : fn.timeoutMs,
      updatedAt: now,
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('store_functions')
          .update(this.toRow(updated))
          .eq('id', fn.id)
          .eq('store_id', storeId);
      } catch (err) {
        logger.warn('StoreFunctionService: remote update failed', { err });
      }
    }

    const idx = localFunctions.findIndex((f) => f.id === fn.id);
    if (idx !== -1) localFunctions[idx] = updated;

    if (!db.storeFunctions) db.storeFunctions = [];
    const dbIdx = db.storeFunctions.findIndex((f) => f.id === fn.id);
    if (dbIdx !== -1) db.storeFunctions[dbIdx] = updated;
    db.save();

    await emit('function.updated' as any, { storeId, functionId: fn.id });

    return updated;
  }

  /**
   * Deploy function after explicit approval.
   * Safety Rules:
   *   - Code must pass lint & validation
   *   - Promotes codeDraft to deployed code
   *   - Increments version number
   *   - Creates an immutable version snapshot
   */
  public static async deployFunction(
    storeId: string,
    functionId: string,
    approval: { approvedBy: string; notes?: string } | string
  ): Promise<{ function: StoreFunction; version: StoreFunctionVersion }> {
    const fn = await this.getFunction(storeId, functionId);
    if (!fn) throw new Error(`Function "${functionId}" not found.`);

    const approvedBy = typeof approval === 'string' ? approval : approval?.approvedBy;
    const notes = typeof approval === 'object' ? approval.notes : undefined;

    if (!approvedBy || approvedBy.trim().length === 0) {
      throw new Error('Explicit approver identity is required to deploy a function.');
    }

    // Safety check: code must pass lint/validation
    const lint = this.lintAndValidateCode(fn.codeDraft);
    if (!lint.valid) {
      const issues = [...lint.errors, ...lint.securityViolations].join('; ');
      throw new Error(`Deployment blocked: Code failed validation: ${issues}`);
    }

    const nextVersion = fn.version + 1;
    const now = new Date().toISOString();

    const deployedFunction: StoreFunction = {
      ...fn,
      code: fn.codeDraft,
      status: 'deployed',
      version: nextVersion,
      deployedAt: now,
      deployedBy: approvedBy,
      updatedAt: now,
    };

    const versionSnapshot: StoreFunctionVersion = {
      id: `fver_${fn.id}_v${nextVersion}`,
      storeId,
      functionId: fn.id,
      version: nextVersion,
      code: fn.codeDraft,
      inputSchema: fn.inputSchema,
      outputSchema: fn.outputSchema,
      permissions: fn.permissions,
      approvedBy,
      approvalNotes: notes,
      deployedAt: now,
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('store_functions')
          .update(this.toRow(deployedFunction))
          .eq('id', fn.id)
          .eq('store_id', storeId);

        await supabaseAdmin.from('store_function_versions').insert({
          id: versionSnapshot.id,
          store_id: storeId,
          function_id: fn.id,
          version: nextVersion,
          code: versionSnapshot.code,
          input_schema: versionSnapshot.inputSchema,
          output_schema: versionSnapshot.outputSchema,
          permissions: versionSnapshot.permissions,
          approved_by: versionSnapshot.approvedBy,
          approval_notes: versionSnapshot.approvalNotes,
          deployed_at: versionSnapshot.deployedAt,
        });
      } catch (err) {
        logger.warn('StoreFunctionService: remote deploy sync failed', { err });
      }
    }

    // Local state updates
    const idx = localFunctions.findIndex((f) => f.id === fn.id);
    if (idx !== -1) localFunctions[idx] = deployedFunction;

    localVersions.unshift(versionSnapshot);

    if (!db.storeFunctions) db.storeFunctions = [];
    const dbIdx = db.storeFunctions.findIndex((f) => f.id === fn.id);
    if (dbIdx !== -1) db.storeFunctions[dbIdx] = deployedFunction;

    if (!db.functionVersions) db.functionVersions = [];
    db.functionVersions.unshift(versionSnapshot);
    db.save();

    await emit('function.deployed' as any, {
      storeId,
      functionId: fn.id,
      version: nextVersion,
      approvedBy,
    });

    return { function: deployedFunction, version: versionSnapshot };
  }

  /**
   * Rollback a function to a previous immutable version snapshot.
   */
  public static async rollbackFunction(
    storeId: string,
    functionId: string,
    targetVersion: number
  ): Promise<StoreFunction> {
    const fn = await this.getFunction(storeId, functionId);
    if (!fn) throw new Error(`Function "${functionId}" not found.`);

    const versions = await this.listVersions(storeId, functionId);
    const targetSnapshot = versions.find((v) => v.version === targetVersion);
    if (!targetSnapshot) {
      throw new Error(`Version ${targetVersion} not found for function "${functionId}".`);
    }

    const updated = await this.updateFunction(storeId, functionId, {
      code: targetSnapshot.code,
      codeDraft: targetSnapshot.code,
      version: targetVersion,
      status: 'deployed',
    });

    return updated;
  }

  /**
   * List all version snapshots for a function.
   */
  public static async listVersions(storeId: string, functionId: string): Promise<StoreFunctionVersion[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('store_function_versions')
          .select('*')
          .eq('store_id', storeId)
          .eq('function_id', functionId)
          .order('version', { ascending: false });

        if (!error && data) {
          return data.map((r: any) => ({
            id: r.id,
            storeId: r.store_id,
            functionId: r.function_id,
            version: r.version,
            code: r.code,
            inputSchema: r.input_schema,
            outputSchema: r.output_schema,
            permissions: r.permissions || [],
            approvedBy: r.approved_by,
            approvalNotes: r.approval_notes,
            deployedAt: r.deployed_at,
          }));
        }
      } catch (err) {
        logger.warn('StoreFunctionService: remote versions fetch failed', { err });
      }
    }

    if (!db.functionVersions) db.functionVersions = [];
    const combined = [...localVersions, ...db.functionVersions];
    return combined.filter((v) => v.storeId === storeId && v.functionId === functionId);
  }

  /**
   * Delete a function.
   */
  public static async deleteFunction(storeId: string, functionId: string): Promise<void> {
    const fn = await this.getFunction(storeId, functionId);
    if (!fn) throw new Error(`Function "${functionId}" not found.`);

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('store_function_versions')
          .delete()
          .eq('function_id', fn.id)
          .eq('store_id', storeId);

        await supabaseAdmin
          .from('store_functions')
          .delete()
          .eq('id', fn.id)
          .eq('store_id', storeId);
      } catch (err) {
        logger.warn('StoreFunctionService: remote delete failed', { err });
      }
    }

    const idx = localFunctions.findIndex((f) => f.id === fn.id);
    if (idx !== -1) localFunctions.splice(idx, 1);

    if (db.storeFunctions) {
      db.storeFunctions = db.storeFunctions.filter((f) => f.id !== fn.id);
    }
    if (db.functionVersions) {
      db.functionVersions = db.functionVersions.filter((v) => v.functionId !== fn.id);
    }
    db.save();

    await emit('function.deleted' as any, { storeId, functionId: fn.id });
  }

  // ---------------------------------------------------------------------------
  // 3. SANDBOXED EXECUTION
  // ---------------------------------------------------------------------------

  /**
   * Execute a function in an isolated VM context.
   * Safety rules enforced:
   *   - Injects user context and secrets safely
   *   - Validates input schema if defined
   *   - Disables eval and Function constructor
   */
  public static async executeFunction(
    storeId: string,
    functionIdOrSlug: string,
    payload: Record<string, any> = {},
    context?: FunctionExecutionContext
  ): Promise<FunctionExecutionResult> {
    const fn = await this.getFunction(storeId, functionIdOrSlug);
    if (!fn) {
      return { success: false, error: `Function "${functionIdOrSlug}" not found.`, executionTimeMs: 0, logs: [] };
    }
    if (!fn.isActive) {
      return { success: false, error: 'Function is inactive.', executionTimeMs: 0, logs: [] };
    }

    // Safety rule: production traffic can require deployed status
    if (context?.requireDeployed && fn.status !== 'deployed') {
      return {
        success: false,
        error: `Function "${fn.name}" is in draft status and has not been approved for deployment.`,
        executionTimeMs: 0,
        logs: [],
      };
    }

    // Permissions check
    if (fn.permissions && fn.permissions.length > 0) {
      const userPermissions = context?.permissions || (context?.user?.isAdmin ? ['admin'] : []);
      const hasPermission = fn.permissions.some(
        (p) => p === 'public' || userPermissions.includes(p) || userPermissions.includes('admin')
      );
      if (!hasPermission) {
        return {
          success: false,
          error: `Permission denied. Required permissions: ${fn.permissions.join(', ')}.`,
          executionTimeMs: 0,
          logs: [],
        };
      }
    }

    // Input schema validation (basic required keys check if inputSchema specifies required array)
    if (fn.inputSchema && Array.isArray(fn.inputSchema.required)) {
      for (const reqKey of fn.inputSchema.required) {
        if (payload[reqKey] === undefined) {
          return {
            success: false,
            error: `Input validation failed: missing required parameter "${reqKey}".`,
            executionTimeMs: 0,
            logs: [],
          };
        }
      }
    }

    return this.runInSandbox(fn, payload, context);
  }

  /**
   * Execute arbitrary code directly (used for testing from the editor draft tab).
   */
  public static async runCode(
    code: string,
    payload: Record<string, any> = {},
    timeoutMs: number = 3000
  ): Promise<FunctionExecutionResult> {
    const fn: StoreFunction = {
      id: 'inline',
      storeId: '',
      name: 'inline',
      slug: 'inline',
      functionType: 'api_endpoint',
      method: 'POST',
      code,
      codeDraft: code,
      status: 'draft',
      permissions: [],
      secrets: {},
      runtime: 'javascript',
      version: 1,
      isActive: true,
      timeoutMs: Math.min(timeoutMs, 10_000),
      createdAt: '',
      updatedAt: '',
      createdBy: 'seller',
    };
    return this.runInSandbox(fn, payload);
  }

  private static async runInSandbox(
    fn: StoreFunction,
    payload: any,
    context?: FunctionExecutionContext
  ): Promise<FunctionExecutionResult> {
    const logs: string[] = [];
    const start = Date.now();

    try {
      // Minimal safe sandbox: no access to require, process, fs, net, eval, or Function
      const sandbox: Record<string, any> = {
        payload,
        context: {
          ...payload,
          query: context?.query || payload?.query || {},
          headers: context?.headers || payload?.headers || {},
          user: context?.user || payload?.user || null,
        },
        secrets: fn.secrets || {},
        console: {
          log: (...args: any[]) => logs.push(`[log] ${args.join(' ')}`),
          warn: (...args: any[]) => logs.push(`[warn] ${args.join(' ')}`),
          error: (...args: any[]) => logs.push(`[error] ${args.join(' ')}`),
        },
        // Provide a safe stub for fetch
        fetch: async (url: string, opts?: any) => {
          logs.push(`[fetch] ${opts?.method || 'GET'} ${url}`);
          return { ok: true, status: 200, json: async () => ({}), text: async () => '' };
        },
        JSON,
        Math,
        Date,
        parseInt,
        parseFloat,
        isNaN,
        isFinite,
        encodeURIComponent,
        decodeURIComponent,
        eval: undefined,
        Function: undefined,
      };

      const ctx = vm.createContext(sandbox);

      const codeToRun = fn.code || fn.codeDraft;
      const wrappedCode = `
(function() {
  const __fn__ = (function(payload, context, secrets) {
    ${codeToRun}
  });
  return __fn__(payload, context, secrets);
})()
`;

      const script = new vm.Script(wrappedCode, { filename: fn.slug || fn.name });
      const rawResult = script.runInContext(ctx, { timeout: fn.timeoutMs });

      let output: any;
      if (rawResult && typeof rawResult.then === 'function') {
        output = await Promise.race([
          rawResult,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Function timed out after ${fn.timeoutMs}ms`)), fn.timeoutMs)
          ),
        ]);
      } else {
        output = rawResult;
      }

      return {
        success: true,
        output,
        executionTimeMs: Date.now() - start,
        logs,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Unknown execution error',
        executionTimeMs: Date.now() - start,
        logs,
      };
    }
  }

  // ---------------------------------------------------------------------------
  // 4. HELPERS & ROW MAPPING
  // ---------------------------------------------------------------------------

  public static normalizeType(rawType?: string): FunctionType {
    if (!rawType) return 'api_endpoint';
    const lower = rawType.toLowerCase().trim().replace(/\s+/g, '_');
    if (lower === 'webhook_handler' || lower === 'webhook') return 'webhook_handler';
    if (lower === 'background_action' || lower === 'background') return 'background_action';
    if (lower === 'loader') return 'loader';
    if (lower === 'hook_action' || lower === 'hook') return 'hook_action';
    return 'api_endpoint';
  }

  private static mapRow(row: any): StoreFunction {
    return {
      id: row.id,
      storeId: row.store_id,
      name: row.name,
      slug: row.slug || row.name.toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
      description: row.description,
      functionType: (row.function_type as FunctionType) || 'api_endpoint',
      routePath: row.route_path || `/api/custom/${row.id}`,
      method: (row.method as FunctionHttpMethod) || 'POST',
      inputSchema: row.input_schema || {},
      outputSchema: row.output_schema || {},
      code: row.code,
      codeDraft: row.code_draft || row.code,
      status: (row.status as FunctionStatus) || 'draft',
      permissions: row.permissions || [],
      secrets: row.secrets || {},
      runtime: row.runtime || 'javascript',
      version: row.version || 1,
      timeoutMs: row.timeout_ms || 3000,
      isActive: row.is_active ?? true,
      deployedAt: row.deployed_at || null,
      deployedBy: row.deployed_by || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.created_by,
    };
  }

  private static toRow(fn: StoreFunction): Record<string, any> {
    return {
      id: fn.id,
      store_id: fn.storeId,
      name: fn.name,
      slug: fn.slug,
      description: fn.description,
      function_type: fn.functionType,
      route_path: fn.routePath,
      method: fn.method,
      input_schema: fn.inputSchema,
      output_schema: fn.outputSchema,
      code: fn.code,
      code_draft: fn.codeDraft,
      status: fn.status,
      permissions: fn.permissions,
      secrets: fn.secrets,
      runtime: fn.runtime,
      version: fn.version,
      timeout_ms: fn.timeoutMs,
      is_active: fn.isActive,
      deployed_at: fn.deployedAt,
      deployed_by: fn.deployedBy,
      created_at: fn.createdAt,
      updated_at: fn.updatedAt,
      created_by: fn.createdBy,
    };
  }
}
