/**
 * Step 10 — Flow 23: Publishing Pipeline Test Suite
 *
 * Verifies:
 *   1. Pre-Deployment Publish Checks:
 *        - pages: valid title, slug, path
 *        - blocks: no invalid blocks (type safety & unknown blocks rejection)
 *        - required fields: no missing required fields (heading text, button label)
 *        - theme: active tokens, primary color, font definition
 *        - routes: no broken routes (target page, function, or schema must exist)
 *        - functions: syntax validity, security scanner (no eval, no process manipulation)
 *        - flows: valid trigger, connected node graph (no broken branches)
 *        - dependencies: no unpublished or blocked dependencies
 *   2. Immutable Snapshot Creation:
 *        - Captures exact snapshot of pages, theme, routes, functions, flows, navigations
 *   3. Copy Draft to Published:
 *        - Promotes draftBlocks to live blocks
 *        - Marks pages isPublished = true
 *        - Publishes theme release version
 *        - Deploys functions & activates flows/routes
 *   4. Store Schema & Version Increment:
 *        - Increments store version and publishedVersion
 *   5. Storefront Revalidation Trigger:
 *        - Emits storefront.revalidated with all published paths
 *        - Emits site.published
 *   6. Deployment Recording:
 *        - Records deployment in store_deployments with validation report and duration
 *        - Marks previously active deployments as superseded
 *   7. Instant Rollback:
 *        - Restores all subsystems back to any previous deployment snapshot
 *        - Re-triggers storefront revalidation
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PublishingPipelineService } from '../services/publishingPipelineService.js';
import { StorePageEditorService } from '../services/storePageEditorService.js';
import { StoreThemeEditorService } from '../services/storeThemeEditorService.js';
import { CustomRouteService } from '../services/customRouteService.js';
import { StoreFunctionService } from '../services/storeFunctionService.js';
import { StoreFlowService } from '../services/storeFlowService.js';
import { on } from '../hooks/registry.js';
import { db } from '../db/database.js';

describe('Flow 23: Publishing Pipeline', () => {
  const storeId = `store_pub_${Date.now()}`;
  const adminId = 'usr_merchant_admin_23';

  beforeEach(() => {
    // Reset database collections
    db.stores = [];
    db.pages = [];
    db.themeVersions = [];
    db.customRoutes = [];
    db.storeFunctions = [];
    db.flows = [];
    db.deployments = [];
    db.deploymentSnapshots = [];
    PublishingPipelineService.clearDeployments();
    StoreFunctionService.clearLocalFunctions();
    StoreFlowService.clearLocalFlows();

    // Seed valid store
    db.stores.push({
      id: storeId,
      name: 'Artisan Treasures Flagship',
      slug: storeId,
      ownerId: adminId,
      version: 1,
      publishedVersion: 1,
      themeId: 'theme_royal',
      themeConfig: {
        primaryColor: '#D97706',
        secondaryColor: '#4338CA',
        fontFamily: 'Cinzel, Georgia, serif',
        whatsappNumber: '919876543210',
      },
      metrics: { totalSales: 50000, totalOrders: 20, rating: 5, reviewCount: 20 },
      createdAt: new Date().toISOString(),
    } as any);

    // Seed default home page with draft blocks
    StorePageEditorService.ensureDefaultPages(storeId);
  });

  // =========================================================================
  // 1. PRE-DEPLOYMENT PUBLISH CHECKS: POSITIVE & NEGATIVE
  // =========================================================================

  it('Publish Checks: Passes when pages, theme, routes, functions, and flows are valid', async () => {
    const report = await PublishingPipelineService.runPublishChecks(storeId);

    assert.equal(report.passed, true);
    assert.equal(report.totalErrors, 0);
    assert.equal(report.checks.pages.valid, true);
    assert.equal(report.checks.blocks.valid, true);
    assert.equal(report.checks.theme.valid, true);
    assert.equal(report.checks.routes.valid, true);
    assert.equal(report.checks.functions.valid, true);
    assert.equal(report.checks.flows.valid, true);
  });

  it('Check 1 (No Invalid Blocks): Blocks publish when an unknown or invalid block type is present', async () => {
    const pages = StorePageEditorService.listPages(storeId);
    const homePage = pages[0];

    // Inject an invalid/unsupported block type
    homePage.draftBlocks = [
      {
        id: 'blk_corrupted_1',
        type: 'unsupported_dangerous_widget' as any,
        props: {},
      },
    ];

    const report = await PublishingPipelineService.runPublishChecks(storeId);
    assert.equal(report.passed, false);
    assert.ok(report.totalErrors >= 1);
    assert.ok(report.checks.blocks.errors.some((e) => e.includes('unsupported_dangerous_widget')));

    // Attempting to publish without force must throw
    await assert.rejects(
      async () => {
        await PublishingPipelineService.publish(storeId);
      },
      /Publish validation failed/
    );
  });

  it('Check 2 (No Missing Required Fields): Rejects page with missing required fields or empty heading', async () => {
    const pages = StorePageEditorService.listPages(storeId);
    const homePage = pages[0];

    // Heading block without required text prop
    homePage.draftBlocks = [
      {
        id: 'blk_empty_hdg',
        type: 'heading',
        props: {}, // Missing text prop
      },
    ];

    const report = await PublishingPipelineService.runPublishChecks(storeId);
    assert.equal(report.passed, false);
    assert.ok(report.checks.requiredFields.errors.some((e) => e.includes('missing required text prop')));
  });

  it('Check 3 (No Broken Routes): Rejects custom routes pointing to non-existent pages or functions', async () => {
    // Add a route that points to a non-existent page
    db.customRoutes.push({
      id: 'route_broken_page',
      storeId,
      pattern: '/special-offer',
      targetType: 'page',
      target: 'page_that_does_not_exist',
      statusCode: 200,
      authRequired: false,
      priority: 10,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const report = await PublishingPipelineService.runPublishChecks(storeId);
    assert.equal(report.passed, false);
    assert.ok(report.checks.routes.errors.some((e) => e.includes('target page "page_that_does_not_exist" does not exist')));
  });

  it('Check 4 (Function Lint & Security): Rejects functions with syntax errors or security violations', async () => {
    // Add a function with forbidden eval()
    db.storeFunctions.push({
      id: 'fn_malicious',
      storeId,
      name: 'Malicious Discount',
      slug: 'malicious-discount',
      functionType: 'api_endpoint',
      code: 'eval("2 + 2"); return { ok: true };',
      status: 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    const report = await PublishingPipelineService.runPublishChecks(storeId);
    assert.equal(report.passed, false);
    assert.ok(report.checks.functions.errors.some((e) => e.includes('security violations')));
  });

  it('Check 5 (Flow Connected Graph): Rejects flows with broken node next references', async () => {
    db.flows.push({
      id: 'flow_broken_graph',
      storeId,
      name: 'Broken Order Flow',
      triggerType: 'event',
      nodes: [
        {
          id: 'node_trigger',
          type: 'trigger',
          name: 'Order Paid Trigger',
          config: {},
          next: 'node_ghost_missing', // References non-existent node
        },
      ],
      edges: [],
      version: 1,
      totalRuns: 0,
      isActive: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    const report = await PublishingPipelineService.runPublishChecks(storeId);
    assert.equal(report.passed, false);
    assert.ok(report.checks.flows.errors.some((e) => e.includes('references broken next node "node_ghost_missing"')));
  });

  // =========================================================================
  // 2. FULL PUBLISHING PIPELINE EXECUTION
  // =========================================================================

  it('executes full pipeline: validates -> snapshot -> promotes draft -> increments version -> revalidates -> records deployment', async () => {
    const homePage = StorePageEditorService.listPages(storeId)[0];
    homePage.draftBlocks = [
      {
        id: 'blk_sec_pub',
        type: 'section',
        props: { layout: 'full_width' },
        children: [
          {
            id: 'blk_hdg_pub',
            type: 'heading',
            props: { text: 'Certified Royal Brassware', level: 1 },
          },
          {
            id: 'blk_btn_pub',
            type: 'button',
            props: { label: 'Shop Treasures', url: '/catalog' },
          },
        ],
      },
    ];

    // Seed a valid function in draft
    db.storeFunctions.push({
      id: `fn_calc_${storeId}`,
      storeId,
      name: 'calculateCartDiscount',
      slug: 'calc-cart-discount',
      functionType: 'api_endpoint',
      code: 'return { discount: payload.amount > 1000 ? 100 : 0 };',
      status: 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any);

    // Track revalidation event emission
    let revalidationReceived: any = null;
    on('storefront.revalidated' as any, (event: any) => {
      if (event.storeId === storeId) revalidationReceived = event;
    });

    // Execute publish pipeline
    const { deployment, snapshot, validationReport } = await PublishingPipelineService.publish(
      storeId,
      {
        releaseName: 'Autumn 2026 SellerHub Release',
        summary: 'Promoted royal brass collection and discount endpoint',
        authorId: adminId,
      }
    );

    // 1. Validation passed
    assert.equal(validationReport.passed, true);

    // 2. Snapshot created and stored
    assert.ok(snapshot.id.startsWith('snap_'));
    assert.equal(snapshot.version, 2);
    assert.ok(snapshot.pages.length >= 1);
    assert.ok(snapshot.themeTokens.colors.primary);

    // 3. Draft promoted to published blocks
    const publishedPage = StorePageEditorService.getPage(storeId, homePage.id);
    assert.equal(publishedPage?.isPublished, true);
    assert.equal(publishedPage?.blocks[0].id, 'blk_sec_pub');
    assert.equal(publishedPage?.blocks[0].children?.[0].props.text, 'Certified Royal Brassware');

    // 4. Function deployed
    const deployedFn = db.storeFunctions.find((f: any) => f.id === `fn_calc_${storeId}`);
    assert.equal(deployedFn?.status, 'deployed');

    // 5. Store schema/version incremented
    const store = db.stores.find((s: any) => s.id === storeId);
    assert.equal((store as any).version, 2);
    assert.equal((store as any).publishedVersion, 2);

    // 6. Storefront revalidation triggered
    assert.ok(revalidationReceived, 'storefront.revalidated event must be triggered');
    assert.equal(revalidationReceived.version, 2);
    assert.ok(revalidationReceived.paths.includes('/'));

    // 7. Deployment recorded with status 'active'
    assert.equal(deployment.status, 'active');
    assert.equal(deployment.version, 2);
    assert.equal(deployment.snapshotId, snapshot.id);
    assert.equal(deployment.pagesCount, 1);
    assert.ok(deployment.durationMs >= 1);

    // Query deployment history
    const deployments = await PublishingPipelineService.listDeployments(storeId);
    assert.equal(deployments.length, 1);
    assert.equal(deployments[0].id, deployment.id);
  });

  // =========================================================================
  // 3. SUPERSEDING PREVIOUS DEPLOYMENTS
  // =========================================================================

  it('marks older active deployment as superseded when a new deployment is published', async () => {
    // Publish V2
    const d1 = await PublishingPipelineService.publish(storeId, { releaseName: 'Release V2', authorId: adminId });
    assert.equal(d1.deployment.status, 'active');

    // Publish V3
    const d2 = await PublishingPipelineService.publish(storeId, { releaseName: 'Release V3', authorId: adminId });
    assert.equal(d2.deployment.status, 'active');

    // d1 should now be marked superseded
    const updatedD1 = await PublishingPipelineService.getDeployment(storeId, d1.deployment.id);
    assert.equal(updatedD1?.status, 'superseded');

    const store = db.stores.find((s: any) => s.id === storeId);
    assert.equal((store as any).version, 3);
  });

  // =========================================================================
  // 4. INSTANT ROLLBACK
  // =========================================================================

  it('Step 7: Rolls back cleanly to a previous deployment snapshot', async () => {
    const homePage = StorePageEditorService.listPages(storeId)[0];

    // State 1: Original text
    homePage.draftBlocks = [
      { id: 'b1', type: 'heading', props: { text: 'Version 1 Headline' } },
    ];
    const pub1 = await PublishingPipelineService.publish(storeId, { releaseName: 'Release 1', authorId: adminId });
    const snapshot1Id = pub1.snapshot.id;

    // State 2: Modified text and publish
    homePage.draftBlocks = [
      { id: 'b2', type: 'heading', props: { text: 'Version 2 Headline (Buggy)' } },
    ];
    const pub2 = await PublishingPipelineService.publish(storeId, { releaseName: 'Release 2', authorId: adminId });
    assert.equal(pub2.deployment.version, 3);

    // Current live page has Version 2 text
    const liveBeforeRollback = StorePageEditorService.getPage(storeId, homePage.id);
    assert.equal(liveBeforeRollback?.blocks[0].props.text, 'Version 2 Headline (Buggy)');

    // Execute Rollback to Snapshot 1
    let rollbackRevalidation: any = null;
    on('storefront.revalidated' as any, (event: any) => {
      if (event.isRollback) rollbackRevalidation = event;
    });

    const rollbackRes = await PublishingPipelineService.rollback(storeId, snapshot1Id, adminId);

    assert.equal(rollbackRes.success, true);
    assert.equal(rollbackRes.deployment.status, 'active');
    assert.equal(rollbackRes.deployment.version, 4); // Increments store version on rollback
    assert.ok(rollbackRes.deployment.summary.includes('Rolled back'));

    // Verify page content reverted to Version 1 Headline
    const liveAfterRollback = StorePageEditorService.getPage(storeId, homePage.id);
    assert.equal(liveAfterRollback?.blocks[0].props.text, 'Version 1 Headline');

    // Verify previous deployment marked 'rolled_back'
    const pub2Record = await PublishingPipelineService.getDeployment(storeId, pub2.deployment.id);
    assert.equal(pub2Record?.status, 'rolled_back');

    // Verify rollback revalidation was fired
    assert.ok(rollbackRevalidation);
    assert.equal(rollbackRevalidation.isRollback, true);
  });
});
