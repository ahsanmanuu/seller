/**
 * Step 10 — Flow 21: AI-Assisted Store Building Test Suite
 *
 * Verifies:
 *   1. Context Collection:
 *        - Store profile, active theme tokens, current page & blocks,
 *        - Product catalog, custom content types, selected block.
 *   2. All 11 AI Store Building Actions:
 *        1. generate_page_layout
 *        2. generate_section
 *        3. rewrite_copy
 *        4. generate_theme
 *        5. generate_seo
 *        6. generate_product_description
 *        7. generate_content_type
 *        8. generate_flow
 *        9. generate_hook
 *       10. generate_function_draft
 *       11. generate_insights
 *   3. Propose-First Safety Lifecycle:
 *        - AI proposals start in 'proposed' status (never auto-applied).
 *        - Before/after diff computed with summary and preview.
 *        - Changes strictly verified against Zod domain schemas.
 *   4. Human Approval Gating:
 *        - Code generation (generate_function_draft) requires human reviewer approval.
 *        - Schema migration (generate_content_type) requires human reviewer approval.
 *        - Automated / AI self-approval is rejected.
 *        - Functions are created strictly in 'draft' status (never auto-deployed).
 *        - Themes are saved in draft tokens (never auto-published).
 *   5. Proposal Review Lifecycle:
 *        - Accept -> applies changes to target subsystem -> status 'applied'.
 *        - Reject -> records rejection reason -> status 'rejected'.
 *   6. Audit Logging in ai_logs:
 *        - Complete audit trail created for all proposed, applied, and rejected actions.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AIStoreService } from '../services/aiStoreService.js';
import { StorePageEditorService } from '../services/storePageEditorService.js';
import { StoreThemeEditorService } from '../services/storeThemeEditorService.js';
import { CustomSchemaService } from '../services/customSchemaService.js';
import { StoreFlowService } from '../services/storeFlowService.js';
import { StoreHookService } from '../services/storeHookService.js';
import { StoreFunctionService } from '../services/storeFunctionService.js';
import { db } from '../db/database.js';

describe('Flow 21: AI-Assisted Store Building', () => {
  const storeId = `store_ai_${Date.now()}`;
  const reviewerAdmin = 'usr_merchant_admin_01';

  beforeEach(() => {
    // Reset test memory
    if (!db.stores) db.stores = [];
    if (!db.pages) db.pages = [];
    if (!db.products) db.products = [];
    (db as any).schemas = [];
    (db as any).flows = [];
    (db as any).hooks = [];
    (db as any).functions = [];
    AIStoreService.clearLocalAI();
    StoreFlowService.clearLocalFlows();
    StoreHookService.clearLocalHooks();
    StoreFunctionService.clearLocalFunctions();

    // Seed store
    db.stores.push({
      id: storeId,
      name: 'Artisan Brass & Heritage Crafts',
      slug: storeId,
      ownerId: reviewerAdmin,
      gstin: '27AAAAA0000A1Z5',
      pan: 'AAAAA0000A',
      bankAccountVerified: true,
      status: 'ACTIVE',
      themeId: 'theme_default',
      themeConfig: {
        primaryColor: '#D97706',
        secondaryColor: '#4338CA',
        fontFamily: 'Cinzel',
        whatsappNumber: '919876543210',
      },
      metrics: { totalSales: 50000, totalOrders: 15, rating: 4.9, reviewCount: 22 },
      createdAt: new Date().toISOString(),
    } as any);

    // Seed sample product
    db.products.push({
      id: `prod_diya_${storeId}`,
      storeId,
      title: 'Handcrafted Brass Peacock Diya',
      description: 'Solid brass diya for festive illumination.',
      category: 'Home Decor',
      tags: ['brass', 'decor'],
      hsnCode: '7419',
      gstRate: 18,
      images: ['https://example.com/diya.jpg'],
      basePrice: 1850,
      baseMrp: 2400,
      variants: [],
      isCodAvailable: true,
      rating: 5,
      reviewCount: 1,
      createdAt: new Date().toISOString(),
    } as any);

    // Ensure initial default pages
    StorePageEditorService.ensureDefaultPages(storeId);
  });

  // =========================================================================
  // 1. CONTEXT COLLECTION
  // =========================================================================

  it('collects comprehensive store context for AI generation', async () => {
    const context = await AIStoreService.collectContext(storeId);

    assert.ok(context.storeProfile, 'Store profile must be collected');
    assert.equal(context.storeProfile?.id, storeId);
    assert.equal(context.storeProfile?.name, 'Artisan Brass & Heritage Crafts');

    assert.ok(context.theme, 'Theme tokens must be collected');
    assert.ok(context.currentPage, 'Default active page must be collected');
    assert.equal(context.currentPage?.slug, 'home');
    assert.ok(Array.isArray(context.currentPage?.blocks), 'Page blocks must be present');

    assert.ok(Array.isArray(context.products), 'Products catalog must be collected');
    assert.equal(context.products?.length, 1);
    assert.equal(context.products?.[0].title, 'Handcrafted Brass Peacock Diya');
  });

  // =========================================================================
  // 2. ALL 11 AI ACTIONS GENERATE VALID PROPOSALS & DIFFS
  // =========================================================================

  it('Action 1: generate_page_layout creates proposed page with block tree', async () => {
    const { proposal, log } = await AIStoreService.propose(
      storeId,
      'generate_page_layout',
      'Festival of Lights Diwali Heritage Collection'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'page');
    assert.equal(proposal.diff.requiresApproval, false);
    assert.ok(proposal.validatedOutput.pageTitle);
    assert.ok(proposal.validatedOutput.blocks.length >= 3);
    assert.ok(proposal.validatedOutput.seo.title);

    assert.equal(log.status, 'proposed');
    assert.equal(log.action, 'generate_page_layout');
  });

  it('Action 2: generate_section creates section block proposal', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_section',
      'Frequently Asked Questions on brass care and cleaning'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'page');
    assert.equal(proposal.validatedOutput.sectionType, 'faq');
    assert.ok(proposal.validatedOutput.title.includes('Questions') || proposal.validatedOutput.title.includes('FAQ'));
    assert.ok(proposal.validatedOutput.props.items.length >= 2);
  });

  it('Action 3: rewrite_copy generates marketing headlines and polished text', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'rewrite_copy',
      'We sell brass items made by local sculptors in Moradabad.',
      { tone: 'Luxurious & Heritage' }
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'copy');
    assert.ok(proposal.validatedOutput.revised.length > 20);
    assert.ok(proposal.validatedOutput.headlineOptions.length >= 2);
    assert.ok(proposal.validatedOutput.bodyCopy);
  });

  it('Action 4: generate_theme generates cohesive palette and font tokens', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_theme',
      'Royal SellerHub Indigo and Warm Brass'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'theme');
    assert.ok(proposal.validatedOutput.themeName);
    assert.ok(proposal.validatedOutput.tokens.primaryColor.startsWith('#'));
    assert.ok(proposal.validatedOutput.tokens.fontFamily);
  });

  it('Action 5: generate_seo produces optimized metadata within length limits', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_seo',
      'Authentic Royal Brass Artifacts'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'seo');
    assert.ok(proposal.validatedOutput.metaTitle.length <= 100);
    assert.ok(proposal.validatedOutput.metaDescription.length <= 300);
    assert.ok(proposal.validatedOutput.keywords.length >= 3);
  });

  it('Action 6: generate_product_description creates bullet highlights and care tips', async () => {
    const productId = `prod_diya_${storeId}`;
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_product_description',
      'Solid Brass Dancing Nataraja 18 Inch',
      { targetId: productId }
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'product');
    assert.equal(proposal.diff.targetId, productId);
    assert.ok(proposal.validatedOutput.fullDescription.length > 50);
    assert.ok(proposal.validatedOutput.highlights.length >= 3);
    assert.ok(proposal.validatedOutput.suggestedTags.includes('brass'));
  });

  it('Action 7: generate_content_type creates custom schema model (Requires Approval)', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_content_type',
      'Warranty Claims and Damaged in Transit Form'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'content_type');
    // Human approval required for schema migration
    assert.equal(proposal.diff.requiresApproval, true);
    assert.equal(proposal.diff.approvalType, 'schema_migration');
    assert.ok(proposal.validatedOutput.fields.length >= 3);
    assert.ok(proposal.validatedOutput.slug);
  });

  it('Action 8: generate_flow creates visual automation node graph', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_flow',
      'VIP Customer Retention Flow when order is paid'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'flow');
    assert.equal(proposal.validatedOutput.triggerType, 'event');
    assert.ok(proposal.validatedOutput.nodes.length >= 3);
    assert.ok(proposal.validatedOutput.edges.length >= 2);
  });

  it('Action 9: generate_hook creates event lifecycle hook definition', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_hook',
      'Sync order to external fulfillment webhook on order.paid'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'hook');
    assert.equal(proposal.validatedOutput.eventType, 'order.paid');
    assert.equal(proposal.validatedOutput.targetType, 'webhook');
    assert.ok(proposal.validatedOutput.retryPolicy.maxRetries >= 1);
  });

  it('Action 10: generate_function_draft creates server-side JS draft (Requires Approval)', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_function_draft',
      'Tiered bulk volume discount calculation endpoint'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'function');
    // Human approval required for code generation
    assert.equal(proposal.diff.requiresApproval, true);
    assert.equal(proposal.diff.approvalType, 'code_generation');
    assert.ok(proposal.validatedOutput.code.length > 20);

    // Verify generated code passes syntax and security linter
    const lintResult = StoreFunctionService.lintAndValidateCode(proposal.validatedOutput.code);
    assert.equal(lintResult.valid, true, `Generated code should pass lint: ${lintResult.errors.join(', ')}`);
    assert.equal(lintResult.securityViolations.length, 0);
  });

  it('Action 11: generate_insights provides store audit observations & recommendations', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_insights',
      'Analyze checkout conversion and abandoned cart bottlenecks'
    );

    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.diff.target, 'insights');
    assert.ok(proposal.validatedOutput.summary.length > 20);
    assert.ok(proposal.validatedOutput.observations.length >= 2);
    assert.ok(proposal.validatedOutput.recommendations.length >= 2);
    assert.ok(proposal.validatedOutput.metrics);
  });

  // =========================================================================
  // 3. SAFETY & HUMAN APPROVAL ENFORCEMENT
  // =========================================================================

  it('enforces human approval on code generation and rejects automated approval', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_function_draft',
      'Custom discount logic'
    );

    assert.equal(proposal.diff.requiresApproval, true);

    // 1. Rejects missing reviewer
    await assert.rejects(
      async () => {
        await AIStoreService.acceptProposal(storeId, proposal.id, '');
      },
      /valid reviewerId is required/
    );

    // 2. Rejects automated 'ai' or 'system' reviewer
    await assert.rejects(
      async () => {
        await AIStoreService.acceptProposal(storeId, proposal.id, 'ai');
      },
      /Human approval is mandatory for code_generation/
    );

    // 3. Accepts with authorized human merchant reviewer
    const result = await AIStoreService.acceptProposal(
      storeId,
      proposal.id,
      reviewerAdmin,
      'Approved after security review'
    );

    assert.equal(result.success, true);
    assert.equal(result.proposal.status, 'applied');
    assert.equal(result.proposal.reviewedBy, reviewerAdmin);

    // Safety Rule: Function must be saved strictly in DRAFT status, NOT deployed!
    const createdFn = await StoreFunctionService.getFunction(storeId, result.proposal.validatedOutput.slug);
    assert.ok(createdFn, 'Function must be created');
    assert.equal(createdFn?.status, 'draft', 'Function must remain in draft status');
  });

  it('enforces human approval on schema migration before creating custom content type', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_content_type',
      'Customer Warranty Claims'
    );

    assert.equal(proposal.diff.requiresApproval, true);

    // Rejects automated approval
    await assert.rejects(
      async () => {
        await AIStoreService.acceptProposal(storeId, proposal.id, 'system');
      },
      /Human approval is mandatory for schema_migration/
    );

    // Human merchant approval succeeds and creates the schema
    const result = await AIStoreService.acceptProposal(storeId, proposal.id, reviewerAdmin);
    assert.equal(result.success, true);
    assert.equal(result.proposal.status, 'applied');

    const createdSchema = await CustomSchemaService.getSchema(storeId, result.proposal.validatedOutput.slug);
    assert.ok(createdSchema, 'Custom content schema must be created');
    assert.equal(createdSchema?.slug, result.proposal.validatedOutput.slug);
  });

  // =========================================================================
  // 4. PROPOSAL ACCEPT & APPLY ACROSS SUBSYSTEMS
  // =========================================================================

  it('applies generate_page_layout to create new draft page', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_page_layout',
      'Heritage Copper Artifacts Collection'
    );

    const acceptRes = await AIStoreService.acceptProposal(storeId, proposal.id, reviewerAdmin);
    assert.equal(acceptRes.success, true);

    const page = StorePageEditorService.getPage(storeId, proposal.validatedOutput.slug);
    assert.ok(page, 'Page must be created in editor');
    assert.equal(page?.isPublished, false, 'AI created page starts in draft mode');
    assert.ok(page?.blocks.length >= 3);
  });

  it('applies generate_theme to draft tokens without publishing live storefront', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_theme',
      'Midnight Terracotta'
    );

    const acceptRes = await AIStoreService.acceptProposal(storeId, proposal.id, reviewerAdmin);
    assert.equal(acceptRes.success, true);

    const activeTheme = StoreThemeEditorService.getActiveThemeTokens(storeId);
    assert.equal(
      activeTheme.tokens.colors.primary,
      proposal.validatedOutput.tokens.primaryColor
    );
  });

  it('applies generate_product_description to update catalog item', async () => {
    const productId = `prod_diya_${storeId}`;
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_product_description',
      'Peacock Brass Diya',
      { targetId: productId }
    );

    await AIStoreService.acceptProposal(storeId, proposal.id, reviewerAdmin);

    const updatedProd = db.products.find((p) => p.id === productId);
    assert.equal(updatedProd?.description, proposal.validatedOutput.fullDescription);
    assert.ok(updatedProd?.tags.includes('brass'));
  });

  it('applies generate_flow to create active automation flow in database', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_flow',
      'Customer Loyalty Retention'
    );

    const acceptRes = await AIStoreService.acceptProposal(storeId, proposal.id, reviewerAdmin);
    assert.equal(acceptRes.success, true);

    const flows = await StoreFlowService.listFlows(storeId);
    assert.ok(flows.length >= 1);
    assert.equal(flows[0].name, proposal.validatedOutput.name);
  });

  it('applies generate_hook to register lifecycle event hook', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'generate_hook',
      'Order Paid Real-Time Sync'
    );

    const acceptRes = await AIStoreService.acceptProposal(storeId, proposal.id, reviewerAdmin);
    assert.equal(acceptRes.success, true);

    const hooks = await StoreHookService.listHooks(storeId);
    assert.ok(hooks.length >= 1);
    assert.equal(hooks[0].eventType, 'order.paid');
  });

  // =========================================================================
  // 5. PROPOSAL REJECTION LIFECYCLE
  // =========================================================================

  it('rejects proposal and logs rejection reason in proposal and ai_logs', async () => {
    const { proposal } = await AIStoreService.propose(
      storeId,
      'rewrite_copy',
      'Cheap brass lamps on discount.'
    );

    const rejectRes = await AIStoreService.rejectProposal(
      storeId,
      proposal.id,
      reviewerAdmin,
      'Tone is too colloquial, prefer museum-grade framing.'
    );

    assert.equal(rejectRes.success, true);
    assert.equal(rejectRes.proposal.status, 'rejected');

    // Verify rejection in proposal query
    const savedProposal = await AIStoreService.getProposal(storeId, proposal.id);
    assert.equal(savedProposal?.status, 'rejected');

    // Verify rejection reason in audit logs
    const logs = await AIStoreService.listLogs(storeId);
    const matchingLog = logs.find((l) => l.prompt === proposal.prompt);
    assert.ok(matchingLog);
    assert.equal(matchingLog?.status, 'rejected');
    assert.equal(matchingLog?.rejectionReason, 'Tone is too colloquial, prefer museum-grade framing.');
  });

  // =========================================================================
  // 6. AUDIT LOGS & PROPOSAL QUERYING
  // =========================================================================

  it('maintains comprehensive audit trail in ai_logs and supports status filtering', async () => {
    // Generate multiple actions
    await AIStoreService.propose(storeId, 'generate_seo', 'Handcrafted Statues');
    const { proposal: p2 } = await AIStoreService.propose(storeId, 'generate_insights', 'Performance Audit');

    // Accept one
    await AIStoreService.acceptProposal(storeId, p2.id, reviewerAdmin);

    // List proposals by status
    const allProposals = await AIStoreService.listProposals(storeId);
    assert.ok(allProposals.length >= 2);

    const proposedList = await AIStoreService.listProposals(storeId, 'proposed');
    assert.ok(proposedList.every((p) => p.status === 'proposed'));

    const appliedList = await AIStoreService.listProposals(storeId, 'applied');
    assert.ok(appliedList.some((p) => p.id === p2.id));

    // Audit logs
    const logs = await AIStoreService.listLogs(storeId);
    assert.ok(logs.length >= 2);
    assert.ok(logs[0].durationMs >= 1);
    assert.ok(logs[0].contextSummary.storeName);
  });
});
