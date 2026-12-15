/**
 * Flow 23: Publishing Pipeline Service
 *
 * Responsibilities:
 * - Pre-Deployment Publish Checks:
 *     1. pages: valid title, slug, path, no missing required fields
 *     2. theme: active tokens, colors, fonts
 *     3. routes: no broken routes (target pages, functions, schemas must exist)
 *     4. functions: code linting, syntax validity, no security violations
 *     5. flows: valid triggers, connected node graphs, no broken branches
 *     6. blocks: no invalid blocks (valid type, known schema, non-empty text/labels)
 *     7. dependencies: no unpublished dependencies
 * - Snapshot Creation:
 *     Immutable snapshot of pages, theme, routes, functions, flows, navigations, content types
 * - Promotion:
 *     Promote draftBlocks to live blocks, publish theme version, deploy functions, activate flows & routes
 * - Versioning:
 *     Increment store version and publishedVersion
 * - Revalidation:
 *     Emit storefront.revalidated event with all published page paths
 * - Deployment History & Audit:
 *     Record deployment with validation report and revalidated paths in store_deployments
 * - Instant Rollback:
 *     Revert all subsystems back to any previous deployment snapshot
 */

import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { StorePageEditorService } from './storePageEditorService.js';
import { StoreThemeEditorService } from './storeThemeEditorService.js';
import { CustomRouteService } from './customRouteService.js';
import { StoreFunctionService } from './storeFunctionService.js';
import { CustomSchemaService } from './customSchemaService.js';
import {
  EditorPage,
  BlockNode,
  StoreDeployment,
  StoreDeploymentSnapshot,
  DeploymentStatus,
  PublishValidationReport,
  PublishValidationCheckResult,
} from '../db/schema.js';

export const VALID_BLOCK_TYPES = new Set([
  'container',
  'section',
  'grid',
  'heading',
  'text',
  'image',
  'button',
  'product_card',
  'product_grid',
  'collection_list',
  'form',
  'faq',
  'testimonials',
  'header',
  'footer',
]);

export interface PublishPipelineOptions {
  releaseName?: string;
  summary?: string;
  authorId?: string;
  force?: boolean;
}

export class PublishingPipelineService {
  /**
   * Resets deployments and snapshots in memory for test isolation.
   */
  public static clearDeployments(storeId?: string): void {
    if (storeId) {
      db.deployments = (db.deployments || []).filter((d) => d.storeId !== storeId);
      db.deploymentSnapshots = (db.deploymentSnapshots || []).filter((s) => s.storeId !== storeId);
    } else {
      db.deployments = [];
      db.deploymentSnapshots = [];
    }
  }

  // =========================================================================
  // 1. PRE-DEPLOYMENT PUBLISH CHECKS
  // =========================================================================

  /**
   * Validates pages, theme, routes, functions, flows, blocks, required fields, and dependencies.
   */
  public static async runPublishChecks(storeId: string): Promise<PublishValidationReport> {
    const pagesCheck: PublishValidationCheckResult = { valid: true, errors: [], warnings: [] };
    const blocksCheck: PublishValidationCheckResult = { valid: true, errors: [], warnings: [] };
    const requiredFieldsCheck: PublishValidationCheckResult = { valid: true, errors: [], warnings: [] };
    const themeCheck: PublishValidationCheckResult = { valid: true, errors: [], warnings: [] };
    const routesCheck: PublishValidationCheckResult = { valid: true, errors: [], warnings: [] };
    const functionsCheck: PublishValidationCheckResult = { valid: true, errors: [], warnings: [] };
    const flowsCheck: PublishValidationCheckResult = { valid: true, errors: [], warnings: [] };
    const dependenciesCheck: PublishValidationCheckResult = { valid: true, errors: [], warnings: [] };

    // --- 1. Pages Check ---
    StorePageEditorService.ensureDefaultPages(storeId);
    const pages = StorePageEditorService.listPages(storeId);

    if (pages.length === 0) {
      pagesCheck.errors.push('Store must contain at least 1 page to deploy.');
    }

    for (const page of pages) {
      if (!page.title || page.title.trim() === '') {
        pagesCheck.errors.push(`Page "${page.id}" is missing a required title.`);
      }
      if (!page.slug || page.slug.trim() === '') {
        pagesCheck.errors.push(`Page "${page.id}" is missing a required slug.`);
      }
      if (!page.path || !page.path.startsWith('/')) {
        pagesCheck.errors.push(`Page "${page.title || page.id}" has invalid path "${page.path}". Must start with "/".`);
      }

      // Check blocks in draftBlocks (or blocks)
      const blocks = page.draftBlocks && page.draftBlocks.length > 0 ? page.draftBlocks : page.blocks;
      if (!blocks || blocks.length === 0) {
        pagesCheck.warnings.push(`Page "${page.title}" has no blocks.`);
      } else {
        this.validateBlockNodesRecursive(
          page.title,
          blocks,
          blocksCheck,
          requiredFieldsCheck,
          dependenciesCheck,
          storeId
        );
      }
    }
    pagesCheck.valid = pagesCheck.errors.length === 0;
    blocksCheck.valid = blocksCheck.errors.length === 0;
    requiredFieldsCheck.valid = requiredFieldsCheck.errors.length === 0;

    // --- 2. Theme Check ---
    try {
      const themeData = StoreThemeEditorService.getActiveThemeTokens(storeId);
      if (!themeData || !themeData.tokens) {
        themeCheck.errors.push('Store has no active theme tokens.');
      } else {
        const tokens = themeData.tokens;
        if (!tokens.colors?.primary) {
          themeCheck.errors.push('Theme must define a primaryColor token.');
        }
        if (!tokens.fonts?.bodyFont && !tokens.fonts?.headlineFont) {
          themeCheck.warnings.push('Theme does not specify typography font tokens.');
        }
      }
    } catch (e: any) {
      themeCheck.errors.push(`Theme validation failed: ${e.message}`);
    }
    themeCheck.valid = themeCheck.errors.length === 0;

    // --- 3. Routes Check (No Broken Routes) ---
    try {
      const routes = await CustomRouteService.listRoutes(storeId);
      for (const route of routes) {
        if (!route.pattern || !route.pattern.startsWith('/')) {
          routesCheck.errors.push(`Broken route "${route.id}": pattern must start with "/".`);
          continue;
        }

        if (route.targetType === 'page') {
          const targetPage = pages.find((p) => p.id === route.target || p.slug === route.target);
          if (!targetPage) {
            routesCheck.errors.push(
              `Broken route "${route.pattern}": target page "${route.target}" does not exist.`
            );
          }
        } else if (route.targetType === 'function') {
          const targetFn = (db.storeFunctions || []).find(
            (f: any) =>
              f.storeId === storeId &&
              (f.id === route.target || f.slug === route.target || f.name === route.target)
          );
          if (!targetFn) {
            routesCheck.errors.push(
              `Broken route "${route.pattern}": target function "${route.target}" does not exist.`
            );
          }
        } else if (route.targetType === 'content_type') {
          const targetSchema = (db.customSchemas || []).find(
            (s: any) =>
              s.storeId === storeId &&
              (s.id === route.target || s.slug === route.target || s.name === route.target)
          );
          if (!targetSchema) {
            routesCheck.errors.push(
              `Broken route "${route.pattern}": target content type "${route.target}" does not exist.`
            );
          }
        } else if (route.targetType === 'redirect') {
          if (!route.target || route.target.trim() === '') {
            routesCheck.errors.push(`Broken route "${route.pattern}": redirect target is empty.`);
          }
        }
      }
    } catch (e: any) {
      routesCheck.errors.push(`Routes check error: ${e.message}`);
    }
    routesCheck.valid = routesCheck.errors.length === 0;

    // --- 4. Functions Check (Linting & Security) ---
    const storeFns = (db.storeFunctions || []).filter((f: any) => f.storeId === storeId);
    for (const fn of storeFns) {
      const codeToLint = fn.codeDraft || fn.code || '';
      const lintResult = StoreFunctionService.lintAndValidateCode(codeToLint);
      if (!lintResult.valid) {
        functionsCheck.errors.push(
          `Function "${fn.name}" failed code validation: ${lintResult.errors.join(', ')}`
        );
      }
      if (lintResult.securityViolations && lintResult.securityViolations.length > 0) {
        functionsCheck.errors.push(
          `Function "${fn.name}" has security violations: ${lintResult.securityViolations.join(', ')}`
        );
      }
    }
    functionsCheck.valid = functionsCheck.errors.length === 0;

    // --- 5. Flows Check (Connected Graph & Valid Trigger) ---
    const storeFlows = (db.flows || []).filter((f: any) => f.storeId === storeId);
    for (const flow of storeFlows) {
      if (!flow.triggerType) {
        flowsCheck.errors.push(`Flow "${flow.name}" is missing a triggerType.`);
      }
      const nodes = flow.nodes || [];
      if (nodes.length === 0) {
        flowsCheck.warnings.push(`Flow "${flow.name}" has no nodes.`);
      } else {
        const nodeIds = new Set(nodes.map((n: any) => n.id));
        for (const node of nodes) {
          if (node.next && !nodeIds.has(node.next)) {
            flowsCheck.errors.push(
              `Flow "${flow.name}": node "${node.id}" references broken next node "${node.next}".`
            );
          }
          if (node.branches) {
            for (const [branchKey, targetNodeId] of Object.entries(node.branches)) {
              if (targetNodeId && !nodeIds.has(targetNodeId as string)) {
                flowsCheck.errors.push(
                  `Flow "${flow.name}": node "${node.id}" branch "${branchKey}" references broken node "${targetNodeId}".`
                );
              }
            }
          }
        }
      }
    }
    flowsCheck.valid = flowsCheck.errors.length === 0;

    // --- 6. Dependencies Check (No Unpublished Dependencies) ---
    // If a route points to a function, the function must be validated
    const routes = (db.customRoutes || []).filter((r: any) => r.storeId === storeId);
    for (const route of routes) {
      if (route.targetType === 'function') {
        const fn = storeFns.find((f: any) => f.id === route.target || f.slug === route.target);
        if (fn && fn.status === 'blocked') {
          dependenciesCheck.errors.push(
            `Route "${route.pattern}" depends on function "${fn.name}" which is blocked from deployment.`
          );
        }
      }
    }
    dependenciesCheck.valid = dependenciesCheck.errors.length === 0;

    const allErrors = [
      ...pagesCheck.errors,
      ...blocksCheck.errors,
      ...requiredFieldsCheck.errors,
      ...themeCheck.errors,
      ...routesCheck.errors,
      ...functionsCheck.errors,
      ...flowsCheck.errors,
      ...dependenciesCheck.errors,
    ];

    const allWarnings = [
      ...pagesCheck.warnings,
      ...blocksCheck.warnings,
      ...requiredFieldsCheck.warnings,
      ...themeCheck.warnings,
      ...routesCheck.warnings,
      ...functionsCheck.warnings,
      ...flowsCheck.warnings,
      ...dependenciesCheck.warnings,
    ];

    return {
      passed: allErrors.length === 0,
      checks: {
        pages: pagesCheck,
        blocks: blocksCheck,
        requiredFields: requiredFieldsCheck,
        theme: themeCheck,
        routes: routesCheck,
        functions: functionsCheck,
        flows: flowsCheck,
        dependencies: dependenciesCheck,
      },
      totalErrors: allErrors.length,
      totalWarnings: allWarnings.length,
    };
  }

  /**
   * Helper: Validates block tree recursively.
   */
  private static validateBlockNodesRecursive(
    pageTitle: string,
    nodes: BlockNode[],
    blocksCheck: PublishValidationCheckResult,
    requiredFieldsCheck: PublishValidationCheckResult,
    dependenciesCheck: PublishValidationCheckResult,
    storeId: string
  ): void {
    for (const node of nodes) {
      if (!node.id || node.id.trim() === '') {
        blocksCheck.errors.push(`Page "${pageTitle}": Found block with missing id.`);
      }

      if (!node.type || !VALID_BLOCK_TYPES.has(node.type.toLowerCase())) {
        blocksCheck.errors.push(
          `Page "${pageTitle}": Invalid block "${node.id}" has unsupported type "${node.type}".`
        );
      }

      // Check required fields based on block type
      const props = node.props || {};
      if (node.type === 'heading') {
        if (!props.text && !props.content && !props.headline) {
          requiredFieldsCheck.errors.push(
            `Page "${pageTitle}": Heading block "${node.id}" is missing required text prop.`
          );
        }
      } else if (node.type === 'button') {
        if (!props.label && !props.text) {
          requiredFieldsCheck.errors.push(
            `Page "${pageTitle}": Button block "${node.id}" is missing required label prop.`
          );
        }
      } else if (node.type === 'image') {
        if (!props.url && !props.src) {
          requiredFieldsCheck.warnings.push(
            `Page "${pageTitle}": Image block "${node.id}" has no image URL configured.`
          );
        }
      }

      // Check data bindings
      if (node.dataBinding) {
        const binding = node.dataBinding;
        if (binding.entity === 'product' && binding.entityId) {
          const product = (db.products || []).find(
            (p: any) => p.storeId === storeId && p.id === binding.entityId
          );
          if (!product) {
            dependenciesCheck.warnings.push(
              `Page "${pageTitle}": Block "${node.id}" binds to missing product "${binding.entityId}".`
            );
          }
        }
      }

      // Recurse children
      if (node.children && Array.isArray(node.children) && node.children.length > 0) {
        this.validateBlockNodesRecursive(
          pageTitle,
          node.children,
          blocksCheck,
          requiredFieldsCheck,
          dependenciesCheck,
          storeId
        );
      }
    }
  }

  // =========================================================================
  // 2. CREATE SNAPSHOT
  // =========================================================================

  public static async createSnapshot(
    storeId: string,
    authorId: string,
    version: number
  ): Promise<StoreDeploymentSnapshot> {
    const pages = StorePageEditorService.listPages(storeId).map((p) => {
      const liveBlocks = p.draftBlocks && p.draftBlocks.length > 0 ? p.draftBlocks : p.blocks;
      return {
        ...p,
        blocks: JSON.parse(JSON.stringify(liveBlocks)),
        draftBlocks: JSON.parse(JSON.stringify(liveBlocks)),
      };
    });
    const activeTheme = StoreThemeEditorService.getActiveThemeTokens(storeId);
    const routes = (db.customRoutes || []).filter((r: any) => r.storeId === storeId);
    const functions = (db.storeFunctions || []).filter((f: any) => f.storeId === storeId);
    const flows = (db.flows || []).filter((f: any) => f.storeId === storeId);
    const navigations = (db.navigations || []).filter((n: any) => n.storeId === storeId);
    const contentTypes = (db.customSchemas || []).filter((s: any) => s.storeId === storeId);

    const snapshot: StoreDeploymentSnapshot = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      storeId,
      version,
      pages: JSON.parse(JSON.stringify(pages)),
      themeTokens: JSON.parse(JSON.stringify(activeTheme.tokens)),
      themeVersionId: activeTheme.themeId,
      routes: JSON.parse(JSON.stringify(routes)),
      functions: JSON.parse(JSON.stringify(functions)),
      flows: JSON.parse(JSON.stringify(flows)),
      navigations: JSON.parse(JSON.stringify(navigations)),
      contentTypes: JSON.parse(JSON.stringify(contentTypes)),
      createdAt: new Date().toISOString(),
      createdBy: authorId,
    };

    if (!db.deploymentSnapshots) db.deploymentSnapshots = [];
    db.deploymentSnapshots.push(snapshot);
    db.save();

    if (isSupabaseConfigured() && supabaseAdmin) {
      Promise.resolve(
        supabaseAdmin.from('store_deployment_snapshots').insert({
          id: snapshot.id,
          store_id: storeId,
          version: snapshot.version,
          pages: snapshot.pages,
          theme_tokens: snapshot.themeTokens,
          theme_version_id: snapshot.themeVersionId,
          routes: snapshot.routes,
          functions: snapshot.functions,
          flows: snapshot.flows,
          navigations: snapshot.navigations,
          content_types: snapshot.contentTypes,
          created_at: snapshot.createdAt,
          created_by: snapshot.createdBy,
        })
      ).catch((e: any) => console.warn('Supabase snapshot insert error:', e?.message));
    }

    return snapshot;
  }

  // =========================================================================
  // 3. PUBLISHING PIPELINE EXECUTION
  // =========================================================================

  /**
   * Executes the full publishing pipeline:
   *   1. Validate (pages, theme, routes, functions, flows, blocks, required fields, dependencies)
   *   2. Create snapshot
   *   3. Copy draft to published (pages, theme, routes, functions, flows)
   *   4. Increment store schema/version
   *   5. Trigger storefront revalidation
   *   6. Record deployment
   *   7. Enable rollback
   */
  public static async publish(
    storeId: string,
    options?: PublishPipelineOptions
  ): Promise<{
    deployment: StoreDeployment;
    snapshot: StoreDeploymentSnapshot;
    validationReport: PublishValidationReport;
  }> {
    const startTime = Date.now();
    const authorId = options?.authorId || 'admin';

    // Step 1: Validate
    const validationReport = await this.runPublishChecks(storeId);
    if (!validationReport.passed && !options?.force) {
      const allErrors: string[] = [];
      Object.values(validationReport.checks).forEach((c) => allErrors.push(...c.errors));
      throw new Error(`Publish validation failed (${validationReport.totalErrors} errors): ${allErrors.join('; ')}`);
    }

    // Step 2: Version Determination & Create Snapshot
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    if (!store) {
      throw new Error(`Store "${storeId}" not found.`);
    }

    const currentVersion = (store as any).publishedVersion || (store as any).version || 1;
    const nextVersion = currentVersion + 1;

    const snapshot = await this.createSnapshot(storeId, authorId, nextVersion);

    // Step 3: Copy Draft to Published
    const pages = StorePageEditorService.listPages(storeId);
    for (const page of pages) {
      if (page.draftBlocks && page.draftBlocks.length > 0) {
        page.blocks = JSON.parse(JSON.stringify(page.draftBlocks));
      }
      page.isPublished = true;
      page.publishedAt = new Date().toISOString();
      page.version = (page.version || 0) + 1;
    }

    // Publish theme
    const releaseName = options?.releaseName || `Release v${nextVersion} (${new Date().toLocaleDateString()})`;
    await StoreThemeEditorService.publishTheme(storeId, releaseName, authorId);

    // Deploy store functions
    const storeFns = (db.storeFunctions || []).filter((f: any) => f.storeId === storeId);
    for (const fn of storeFns) {
      if (fn.status === 'draft') {
        try {
          await StoreFunctionService.deployFunction(storeId, fn.id, {
            approvedBy: authorId,
            notes: `Auto-deployed in release v${nextVersion}`,
          });
        } catch {
          // Keep current status if deploy fails
        }
      }
    }

    // Activate custom routes and flows
    for (const r of (db.customRoutes || []).filter((r: any) => r.storeId === storeId)) {
      r.isActive = true;
    }
    for (const f of (db.flows || []).filter((f: any) => f.storeId === storeId)) {
      f.isActive = true;
    }

    // Step 4: Increment Store Schema / Version
    (store as any).version = nextVersion;
    (store as any).publishedVersion = nextVersion;
    store.updatedAt = new Date().toISOString();
    db.save();

    // Step 5: Trigger Storefront Revalidation
    const revalidatedPaths = Array.from(
      new Set(['/', ...pages.map((p) => p.path || `/${p.slug}`)])
    );

    const deploymentId = `dep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    await emit('storefront.revalidated' as any, {
      storeId,
      deploymentId,
      version: nextVersion,
      paths: revalidatedPaths,
      timestamp: new Date().toISOString(),
    });

    await emit('site.published' as any, {
      storeId,
      deploymentId,
      version: nextVersion,
      publishedBy: authorId,
    });

    // Step 6: Record Deployment
    // Supersede previously active deployments
    for (const d of (db.deployments || []).filter((d) => d.storeId === storeId && d.status === 'active')) {
      d.status = 'superseded';
    }

    const durationMs = Math.max(1, Date.now() - startTime);
    const deployment: StoreDeployment = {
      id: deploymentId,
      storeId,
      version: nextVersion,
      status: 'active',
      snapshotId: snapshot.id,
      validationReport,
      revalidatedPaths,
      pagesCount: pages.length,
      routesCount: (db.customRoutes || []).filter((r: any) => r.storeId === storeId).length,
      functionsCount: storeFns.length,
      flowsCount: (db.flows || []).filter((f: any) => f.storeId === storeId).length,
      summary: options?.summary || `Storefront release v${nextVersion}`,
      publishedBy: authorId,
      publishedAt: new Date().toISOString(),
      durationMs,
    };

    if (!db.deployments) db.deployments = [];
    db.deployments.push(deployment);
    db.save();

    if (isSupabaseConfigured() && supabaseAdmin) {
      Promise.resolve(
        supabaseAdmin.from('store_deployments').insert({
          id: deployment.id,
          store_id: storeId,
          version: deployment.version,
          status: deployment.status,
          snapshot_id: deployment.snapshotId,
          validation_report: deployment.validationReport,
          revalidated_paths: deployment.revalidatedPaths,
          pages_count: deployment.pagesCount,
          routes_count: deployment.routesCount,
          functions_count: deployment.functionsCount,
          flows_count: deployment.flowsCount,
          summary: deployment.summary,
          published_by: deployment.publishedBy,
          published_at: deployment.publishedAt,
          duration_ms: deployment.durationMs,
        })
      ).catch((e: any) => console.warn('Supabase deployment insert error:', e?.message));
    }

    return {
      deployment,
      snapshot,
      validationReport,
    };
  }

  // =========================================================================
  // 4. INSTANT ROLLBACK
  // =========================================================================

  /**
   * Reverts all subsystems back to any previous deployment snapshot.
   */
  public static async rollback(
    storeId: string,
    targetId: string,
    authorId: string = 'admin'
  ): Promise<{
    success: boolean;
    deployment: StoreDeployment;
    restoredSnapshot: StoreDeploymentSnapshot;
  }> {
    // 1. Locate snapshot by snapshotId or by deploymentId
    let snapshot = (db.deploymentSnapshots || []).find(
      (s) => s.storeId === storeId && s.id === targetId
    );

    if (!snapshot) {
      const targetDeployment = (db.deployments || []).find(
        (d) => d.storeId === storeId && d.id === targetId
      );
      if (targetDeployment) {
        snapshot = (db.deploymentSnapshots || []).find(
          (s) => s.storeId === storeId && s.id === targetDeployment.snapshotId
        );
      }
    }

    if (!snapshot) {
      throw new Error(`Deployment snapshot "${targetId}" not found for store "${storeId}".`);
    }

    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    if (!store) throw new Error(`Store "${storeId}" not found.`);

    // 2. Restore Subsystems from Snapshot
    // Restore pages
    if (snapshot.pages && Array.isArray(snapshot.pages)) {
      for (const snapPage of snapshot.pages) {
        const localPage = (db.pages || []).find((p: any) => p.id === snapPage.id && p.storeId === storeId);
        if (localPage) {
          localPage.blocks = JSON.parse(JSON.stringify(snapPage.blocks || []));
          localPage.draftBlocks = JSON.parse(JSON.stringify(snapPage.draftBlocks || snapPage.blocks || []));
          localPage.title = snapPage.title;
          localPage.slug = snapPage.slug;
          localPage.path = snapPage.path;
          localPage.isPublished = snapPage.isPublished;
        } else {
          db.pages.push(JSON.parse(JSON.stringify(snapPage)));
        }
      }
    }

    // Restore theme
    if (snapshot.themeVersionId) {
      try {
        await StoreThemeEditorService.rollbackThemeVersion(storeId, snapshot.themeVersionId);
      } catch {
        // Fallback: save draft tokens
        await StoreThemeEditorService.saveDraftThemeTokens(storeId, snapshot.themeTokens as any);
      }
    }

    // Restore routes
    if (snapshot.routes && Array.isArray(snapshot.routes)) {
      db.customRoutes = (db.customRoutes || []).filter((r: any) => r.storeId !== storeId);
      for (const r of snapshot.routes) {
        db.customRoutes.push(JSON.parse(JSON.stringify(r)));
      }
    }

    // Restore functions
    if (snapshot.functions && Array.isArray(snapshot.functions)) {
      db.storeFunctions = (db.storeFunctions || []).filter((f: any) => f.storeId !== storeId);
      for (const f of snapshot.functions) {
        db.storeFunctions.push(JSON.parse(JSON.stringify(f)));
      }
    }

    // Restore flows
    if (snapshot.flows && Array.isArray(snapshot.flows)) {
      db.flows = (db.flows || []).filter((f: any) => f.storeId !== storeId);
      for (const flow of snapshot.flows) {
        db.flows.push(JSON.parse(JSON.stringify(flow)));
      }
    }

    // 3. Mark current active deployment as 'rolled_back'
    for (const d of (db.deployments || []).filter((d) => d.storeId === storeId && d.status === 'active')) {
      d.status = 'rolled_back';
    }

    // 4. Increment version & record rollback deployment
    const currentVersion = (store as any).publishedVersion || (store as any).version || 1;
    const nextVersion = currentVersion + 1;
    (store as any).version = nextVersion;
    (store as any).publishedVersion = nextVersion;
    store.updatedAt = new Date().toISOString();
    db.save();

    const rollbackDeploymentId = `dep_rb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const revalidatedPaths = Array.from(
      new Set(['/', ...snapshot.pages.map((p) => p.path || `/${p.slug}`)])
    );

    const rollbackDeployment: StoreDeployment = {
      id: rollbackDeploymentId,
      storeId,
      version: nextVersion,
      status: 'active',
      snapshotId: snapshot.id,
      validationReport: {
        passed: true,
        checks: {
          pages: { valid: true, errors: [], warnings: [] },
          blocks: { valid: true, errors: [], warnings: [] },
          requiredFields: { valid: true, errors: [], warnings: [] },
          theme: { valid: true, errors: [], warnings: [] },
          routes: { valid: true, errors: [], warnings: [] },
          functions: { valid: true, errors: [], warnings: [] },
          flows: { valid: true, errors: [], warnings: [] },
          dependencies: { valid: true, errors: [], warnings: [] },
        },
        totalErrors: 0,
        totalWarnings: 0,
      },
      revalidatedPaths,
      pagesCount: snapshot.pages.length,
      routesCount: snapshot.routes?.length || 0,
      functionsCount: snapshot.functions?.length || 0,
      flowsCount: snapshot.flows?.length || 0,
      summary: `Rolled back to snapshot "${snapshot.id}" (v${snapshot.version})`,
      publishedBy: authorId,
      publishedAt: new Date().toISOString(),
      durationMs: 50,
    };

    db.deployments.push(rollbackDeployment);
    db.save();

    // 5. Trigger storefront revalidation
    await emit('storefront.revalidated' as any, {
      storeId,
      deploymentId: rollbackDeployment.id,
      version: nextVersion,
      paths: revalidatedPaths,
      isRollback: true,
    });

    return {
      success: true,
      deployment: rollbackDeployment,
      restoredSnapshot: snapshot,
    };
  }

  // =========================================================================
  // 5. QUERIES
  // =========================================================================

  public static async listDeployments(
    storeId: string,
    status?: DeploymentStatus
  ): Promise<StoreDeployment[]> {
    const list = (db.deployments || []).filter((d) => d.storeId === storeId);
    if (status) return list.filter((d) => d.status === status);
    return list.slice().reverse();
  }

  public static async getDeployment(
    storeId: string,
    deploymentId: string
  ): Promise<StoreDeployment | null> {
    return (
      (db.deployments || []).find((d) => d.id === deploymentId && d.storeId === storeId) || null
    );
  }

  public static async listSnapshots(storeId: string): Promise<StoreDeploymentSnapshot[]> {
    return (db.deploymentSnapshots || [])
      .filter((s) => s.storeId === storeId)
      .slice()
      .reverse();
  }

  public static async getSnapshot(
    storeId: string,
    snapshotId: string
  ): Promise<StoreDeploymentSnapshot | null> {
    return (
      (db.deploymentSnapshots || []).find(
        (s) => s.id === snapshotId && s.storeId === storeId
      ) || null
    );
  }
}
