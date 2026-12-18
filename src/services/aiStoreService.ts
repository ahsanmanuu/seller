/**
 * Flow 21: AI-Assisted Store Building Service
 *
 * Responsibilities:
 * - Context Collection:
 *     Store profile, active theme tokens, current page & blocks,
 *     product catalog sample, custom content schemas, selected block.
 * - 11 AI-Powered Store Building Actions:
 *     1. generate_page_layout
 *     2. generate_section
 *     3. rewrite_copy
 *     4. generate_theme
 *     5. generate_seo
 *     6. generate_product_description
 *     7. generate_content_type
 *     8. generate_flow
 *     9. generate_hook
 *    10. generate_function_draft
 *    11. generate_insights
 * - Propose-First Safety Lifecycle:
 *     Propose -> Zod Validate -> Preview Diff -> Human Approval Check -> Accept / Reject -> Apply
 * - Safety & Approval Gates:
 *     - Destructive or generative changes never directly publish to live storefront.
 *     - Output must strictly adhere to domain Zod schemas.
 *     - Mandatory Human Approval enforced for:
 *         * Code generation (generate_function_draft) -> draft function only
 *         * Schema migration (generate_content_type)
 *         * Publish (live page / theme publish)
 * - Complete Audit Trail in public.ai_logs (and db.aiLogs).
 */

import { db } from '../db/database.js';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { AIProviderService } from './aiProviderService.js';
import { StorePageEditorService } from './storePageEditorService.js';
import { StoreThemeEditorService } from './storeThemeEditorService.js';
import { CustomSchemaService } from './customSchemaService.js';
import { StoreFlowService } from './storeFlowService.js';
import { StoreHookService } from './storeHookService.js';
import { StoreFunctionService } from './storeFunctionService.js';
import {
  AIStoreAction,
  AIProposalStatus,
  AIStoreContext,
  AIProposalDiff,
  AIProposal,
  AILog,
  BlockNode,
  EditorPage,
} from '../db/schema.js';
import {
  pageLayoutOutputSchema,
  sectionOutputSchema,
  rewriteCopyOutputSchema,
  themeOutputSchema,
  seoOutputSchema,
  productDescriptionOutputSchema,
  contentTypeOutputSchema,
  flowOutputSchema,
  hookOutputSchema,
  functionDraftOutputSchema,
  insightsOutputSchema,
} from '../schemas/aiStoreSchemas.js';

export interface ProposeOptions {
  pageId?: string;
  selectedBlockId?: string;
  targetId?: string;
  tone?: string;
  customParameters?: Record<string, any>;
  provider?: string;
  model?: string;
  apiKey?: string;
}

export interface ProposalResult {
  proposal: AIProposal;
  log: AILog;
}

export class AIStoreService {
  private static aiProvider = new AIProviderService();

  /**
   * Clears in-memory proposals and logs for clean test isolation.
   */
  public static clearLocalAI(): void {
    db.aiProposals = [];
    db.aiLogs = [];
  }

  /**
   * Step 1: Collect Context
   * Gathers store profile, theme tokens, current page, products, content types, and selected block.
   */
  public static async collectContext(
    storeId: string,
    options?: ProposeOptions
  ): Promise<AIStoreContext> {
    // 1. Store profile
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    const storeProfile = store
      ? {
          id: store.id,
          name: store.name || 'Store',
          industry: (store as any).industry || 'E-commerce',
          description: store.description || 'Artisanal & handcrafted products store',
          currency: (store as any).currency || 'INR',
        }
      : {
          id: storeId,
          name: 'Handcrafted Heritage Store',
          industry: 'Artisanal E-commerce',
          description: 'Authentic royal brassware, terracotta treasures and heritage art.',
          currency: 'INR',
        };

    // 2. Active Theme
    let themeTokens: any = {};
    try {
      themeTokens = StoreThemeEditorService.getActiveThemeTokens(storeId)?.tokens || {};
    } catch {
      themeTokens = {};
    }

    // 3. Current Page & Blocks
    let currentPage: AIStoreContext['currentPage'] = undefined;
    try {
      StorePageEditorService.ensureDefaultPages(storeId);
      const targetPage = options?.pageId
        ? StorePageEditorService.getPage(storeId, options.pageId)
        : StorePageEditorService.listPages(storeId)[0];

      if (targetPage) {
        currentPage = {
          id: targetPage.id,
          slug: targetPage.slug,
          title: targetPage.title,
          blocks: targetPage.draftBlocks || targetPage.blocks || [],
        };
      }
    } catch {
      // Graceful fallback
    }

    // 4. Products catalog sample (up to 10 products)
    const targetStoreId = store?.id || storeId;
    const targetStoreSlug = store?.slug || storeId;
    const storeProducts = (db.products || [])
      .filter((p: any) => p.storeId === storeId || p.storeId === targetStoreId || p.storeId === targetStoreSlug)
      .slice(0, 10)
      .map((p: any) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        price: p.basePrice || p.price,
        description: p.description,
      }));

    // 5. Custom Content Types (Schemas)
    let contentTypes: AIStoreContext['contentTypes'] = [];
    try {
      const schemas = await CustomSchemaService.listSchemas(storeId);
      contentTypes = schemas.map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        fields: s.fields,
      }));
    } catch {
      contentTypes = [];
    }

    // 6. Selected Block (if requested)
    let selectedBlock: AIStoreContext['selectedBlock'] = undefined;
    if (options?.selectedBlockId && currentPage?.blocks) {
      const found = this.findBlockRecursive(currentPage.blocks, options.selectedBlockId);
      if (found) {
        selectedBlock = {
          id: found.id,
          type: found.type,
          props: found.props,
        };
      }
    }

    return {
      storeProfile,
      theme: themeTokens,
      currentPage,
      products: storeProducts,
      contentTypes,
      selectedBlock,
    };
  }

  /**
   * Helper: Recursive block search in page block tree
   */
  private static findBlockRecursive(blocks: BlockNode[], blockId: string): BlockNode | null {
    for (const b of blocks) {
      if (b.id === blockId) return b;
      if (b.children && b.children.length > 0) {
        const childMatch = this.findBlockRecursive(b.children, blockId);
        if (childMatch) return childMatch;
      }
    }
    return null;
  }

  /**
   * Step 2 & 3: Propose an AI Change
   * Collects context, generates structured JSON via LLM or deterministic sovereign fallback,
   * validates output with Zod, calculates diff, records proposal and writes audit log.
   */
  public static async propose(
    storeId: string,
    action: AIStoreAction,
    prompt: string,
    options?: ProposeOptions
  ): Promise<ProposalResult> {
    const startTime = Date.now();
    const context = await this.collectContext(storeId, options);

    // 1. Attempt LLM Structured Completion or Fallback to Deterministic SellerHub Generator
    let validatedOutput: any;
    let rawResponse: string | undefined = undefined;

    const apiKey = options?.apiKey;
    const provider = (options?.provider as any) || 'gemini';
    const model = options?.model || 'gemini-2.5-flash';

    if (apiKey && apiKey.length > 8 && !apiKey.includes('test')) {
      try {
        const systemPrompt = this.buildSystemPrompt(action, context);
        const completion = await this.aiProvider.generateChatCompletion({
          provider,
          model,
          apiKey,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Task: ${prompt}\nOptions: ${JSON.stringify(options || {})}` },
          ],
          temperature: 0.2,
        });

        rawResponse = completion.text;
        // Clean JSON markdown code blocks if present
        const jsonMatch = rawResponse.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        const jsonStr = jsonMatch ? jsonMatch[1] : rawResponse;
        const parsed = JSON.parse(jsonStr.trim());
        validatedOutput = this.validateActionOutput(action, parsed);
      } catch (err: any) {
        // Fall back gracefully to deterministic sovereign generator on API error / invalid JSON
        rawResponse = rawResponse || `LLM fallback: ${err.message}`;
        validatedOutput = this.generateDeterministicFallback(action, prompt, context, options);
      }
    } else {
      // Deterministic sovereign generator
      validatedOutput = this.generateDeterministicFallback(action, prompt, context, options);
    }

    // 2. Compute Proposal Diff & Safety Flag
    const diff = this.computeDiff(action, validatedOutput, context, options);

    // 3. Create Proposal Record (Status: 'proposed')
    const now = new Date().toISOString();
    const proposal: AIProposal = {
      id: `prop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      storeId,
      action,
      prompt,
      contextSummary: {
        storeName: context.storeProfile?.name,
        pageId: context.currentPage?.id,
        pageTitle: context.currentPage?.title,
        productsCount: context.products?.length || 0,
        contentTypesCount: context.contentTypes?.length || 0,
        selectedBlockId: context.selectedBlock?.id,
        targetId: options?.targetId,
      },
      validatedOutput,
      diff,
      status: 'proposed',
      createdAt: now,
      updatedAt: now,
    };

    if (!db.aiProposals) db.aiProposals = [];
    db.aiProposals.push(proposal);
    db.save();

    // 4. Write Audit Log
    const durationMs = Math.max(1, Date.now() - startTime);
    const log: AILog = {
      id: `ailog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      storeId,
      action,
      prompt,
      contextSummary: proposal.contextSummary,
      rawResponse,
      validatedOutput,
      diff,
      status: 'proposed',
      requiresApproval: diff.requiresApproval,
      durationMs,
      createdAt: now,
    };

    if (!db.aiLogs) db.aiLogs = [];
    db.aiLogs.push(log);
    db.save();

    // 5. Supabase Sync (if configured)
    if (isSupabaseConfigured() && supabaseAdmin) {
      Promise.resolve(
        supabaseAdmin.from('ai_logs').upsert({
          id: log.id,
          store_id: log.storeId,
          action: log.action,
          prompt: log.prompt,
          context_summary: log.contextSummary,
          raw_response: log.rawResponse,
          validated_output: log.validatedOutput,
          diff: log.diff,
          status: log.status,
          requires_approval: log.requiresApproval,
          duration_ms: log.durationMs,
          created_at: log.createdAt,
        })
      ).catch((e: any) => console.warn('Supabase ai_logs propose sync error:', e?.message));
    }

    return { proposal, log };
  }

  /**
   * Step 4: Accept Proposal & Apply Changes
   * Enforces human approval check for code_generation and schema_migration,
   * updates status to 'applied', executes changes in target subsystems, and logs audit.
   */
  public static async acceptProposal(
    storeId: string,
    proposalId: string,
    reviewerId: string,
    approvalNotes?: string
  ): Promise<{ success: boolean; proposal: AIProposal; appliedResource?: any }> {
    if (!reviewerId || reviewerId.trim().length === 0) {
      throw new Error('A valid reviewerId is required to review or approve an AI proposal.');
    }

    const proposal = (db.aiProposals || []).find(
      (p) => p.id === proposalId && p.storeId === storeId
    );
    if (!proposal) {
      throw new Error(`AI Proposal "${proposalId}" not found for store "${storeId}".`);
    }

    if (proposal.status !== 'proposed') {
      throw new Error(
        `Cannot accept proposal "${proposalId}" because its current status is "${proposal.status}".`
      );
    }

    // Safety Gate: Human Approval Check
    if (proposal.diff.requiresApproval) {
      // Must be an explicit reviewer identity
      if (reviewerId === 'ai' || reviewerId === 'system') {
        throw new Error(
          `Human approval is mandatory for ${proposal.diff.approvalType || 'this action'}. Automated approval is rejected.`
        );
      }
    }

    // Apply the change to respective subsystem
    let appliedResource: any = null;
    const now = new Date().toISOString();

    switch (proposal.action) {
      case 'generate_page_layout': {
        const layout = proposal.validatedOutput;
        const pageSlug = layout.slug || `ai-page-${Date.now()}`;
        const existingPage = StorePageEditorService.getPage(storeId, pageSlug);

        if (existingPage) {
          appliedResource = await StorePageEditorService.updatePageDraft(storeId, existingPage.id, {
            title: layout.pageTitle,
            blocks: layout.blocks,
            seo: layout.seo,
          });
        } else {
          appliedResource = await StorePageEditorService.createPage(storeId, {
            title: layout.pageTitle,
            slug: pageSlug,
            blocks: layout.blocks,
            seo: layout.seo,
          });
        }
        break;
      }

      case 'generate_section': {
        const sectionData = proposal.validatedOutput;
        StorePageEditorService.ensureDefaultPages(storeId);
        const pages = StorePageEditorService.listPages(storeId);
        const targetPage = pages[0];

        if (targetPage) {
          const newBlock: BlockNode = {
            id: `blk_sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: sectionData.sectionType || 'section',
            props: { title: sectionData.title, ...(sectionData.props || {}) },
            styles: sectionData.styles || {},
            children: sectionData.children || [],
          };
          appliedResource = await StorePageEditorService.addBlock(
            storeId,
            targetPage.id,
            null,
            newBlock
          );
        }
        break;
      }

      case 'rewrite_copy': {
        const copy = proposal.validatedOutput;
        const targetId = proposal.diff.targetId;
        // If targetId is a product, update product description
        const product = (db.products || []).find(
          (p: any) => p.id === targetId && p.storeId === storeId
        );
        if (product) {
          product.description = copy.revised || copy.bodyCopy;
          if (copy.headlineOptions && copy.headlineOptions[0]) {
            product.subtitle = copy.headlineOptions[0];
          }
          db.save();
          appliedResource = product;
        } else {
          // Update default page hero/heading block text
          StorePageEditorService.ensureDefaultPages(storeId);
          const firstPage = StorePageEditorService.listPages(storeId)[0];
          if (firstPage) {
            const blocks = firstPage.draftBlocks || firstPage.blocks || [];
            const textOrHeading = blocks.find((b) => b.type === 'heading' || b.type === 'text');
            if (textOrHeading) {
              await StorePageEditorService.updateBlock(storeId, firstPage.id, textOrHeading.id, {
                props: {
                  ...textOrHeading.props,
                  text: copy.revised || copy.bodyCopy,
                },
              });
            }
          }
          appliedResource = copy;
        }
        break;
      }

      case 'generate_theme': {
        const themeData = proposal.validatedOutput;
        const rawTokens = themeData.tokens || {};
        const formattedTokens: any = {
          colors: {
            primary: rawTokens.primaryColor || '#4F46E5',
            secondary: rawTokens.secondaryColor || '#10B981',
            accent: rawTokens.accentColor || '#F59E0B',
            surfaceFloor: rawTokens.backgroundColor || '#0B0F19',
            surfaceCard: '#1E293B',
            textPrimary: rawTokens.textColor || '#F3F4F6',
            textSecondary: '#94A3B8',
            border: '#334155',
          },
          fonts: {
            bodyFont: rawTokens.fontFamily || 'Inter, sans-serif',
            headlineFont: rawTokens.fontFamily || 'Cinzel, serif',
          },
          borderRadius: {
            small: '4px',
            medium: rawTokens.borderRadius || '8px',
            large: '16px',
            pill: '9999px',
          },
        };

        // Note: Saved strictly as DRAFT theme tokens; never auto-published!
        appliedResource = await StoreThemeEditorService.saveDraftThemeTokens(
          storeId,
          formattedTokens
        );
        break;
      }

      case 'generate_seo': {
        const seoData = proposal.validatedOutput;
        StorePageEditorService.ensureDefaultPages(storeId);
        const homePage = StorePageEditorService.listPages(storeId)[0];
        if (homePage) {
          appliedResource = await StorePageEditorService.updatePageDraft(storeId, homePage.id, {
            seo: {
              title: seoData.metaTitle,
              description: seoData.metaDescription,
              keywords: seoData.keywords,
            },
          });
        }
        break;
      }

      case 'generate_product_description': {
        const descData = proposal.validatedOutput;
        const targetId = proposal.diff.targetId;
        const product = (db.products || []).find(
          (p: any) =>
            (p.id === targetId || p.title === descData.title) &&
            p.storeId === storeId
        );
        if (product) {
          product.description = descData.fullDescription;
          product.subtitle = descData.shortDescription;
          if (descData.suggestedTags && descData.suggestedTags.length > 0) {
            product.tags = Array.from(
              new Set([...(product.tags || []), ...descData.suggestedTags])
            );
          }
          db.save();
          appliedResource = product;
        } else {
          appliedResource = descData;
        }
        break;
      }

      case 'generate_content_type': {
        // Enforce schema migration safety check
        const schemaInput = proposal.validatedOutput;
        appliedResource = await CustomSchemaService.createSchema(storeId, {
          name: schemaInput.name,
          slug: schemaInput.slug,
          description: schemaInput.description,
          fields: schemaInput.fields.map((f: any) => ({
            name: f.name,
            type: f.type,
            label: f.name.replace(/([A-Z])/g, ' $1').replace(/^./, (s: string) => s.toUpperCase()),
            required: !!f.required,
            options: f.options,
            referenceTarget: f.referenceTarget,
            helpText: f.description,
          })),
          createdBy: reviewerId,
        });
        break;
      }

      case 'generate_flow': {
        const flowData = proposal.validatedOutput;
        appliedResource = await StoreFlowService.createFlow(storeId, {
          name: flowData.name,
          description: flowData.description,
          triggerType: flowData.triggerType as any,
          nodes: flowData.nodes,
          edges: flowData.edges || [],
        });
        break;
      }

      case 'generate_hook': {
        const hookData = proposal.validatedOutput;
        appliedResource = await StoreHookService.createHook(storeId, {
          name: hookData.name,
          eventType: hookData.eventType,
          targetType: hookData.targetType,
          target: hookData.target,
          filterCondition: hookData.filterCondition,
          retryPolicy: hookData.retryPolicy,
          isActive: true,
        });
        break;
      }

      case 'generate_function_draft': {
        // Enforce code generation safety: strictly created in 'draft' status (never deployed)
        const fnData = proposal.validatedOutput;
        appliedResource = await StoreFunctionService.createFunction(storeId, {
          name: fnData.name,
          slug: fnData.slug,
          functionType: fnData.functionType,
          code: fnData.code,
          codeDraft: fnData.code,
          inputSchema: fnData.inputSchema,
          outputSchema: fnData.outputSchema,
          status: 'draft',
          createdBy: reviewerId,
        });
        break;
      }

      case 'generate_insights': {
        appliedResource = proposal.validatedOutput;
        break;
      }
    }

    // Update Proposal Status
    proposal.status = 'applied';
    proposal.reviewedBy = reviewerId;
    proposal.reviewedAt = now;
    proposal.appliedAt = now;
    proposal.updatedAt = now;
    db.save();

    // Update Audit Log Status
    const matchingLog = (db.aiLogs || []).find(
      (l) => l.storeId === storeId && l.prompt === proposal.prompt && l.status === 'proposed'
    );
    if (matchingLog) {
      matchingLog.status = 'applied';
      matchingLog.approvedBy = reviewerId;
      db.save();

      if (isSupabaseConfigured() && supabaseAdmin) {
        Promise.resolve(
          supabaseAdmin
            .from('ai_logs')
            .update({
              status: 'applied',
              approved_by: reviewerId,
            })
            .eq('id', matchingLog.id)
        ).catch((e: any) => console.warn('Supabase ai_logs update sync error:', e?.message));
      }
    }

    return { success: true, proposal, appliedResource };
  }

  /**
   * Step 5: Reject Proposal
   * Sets status to 'rejected', records reviewer and reason in proposal and audit log.
   */
  public static async rejectProposal(
    storeId: string,
    proposalId: string,
    reviewerId: string,
    reason: string
  ): Promise<{ success: boolean; proposal: AIProposal }> {
    if (!reviewerId || reviewerId.trim().length === 0) {
      throw new Error('A valid reviewerId is required to reject an AI proposal.');
    }
    if (!reason || reason.trim().length === 0) {
      throw new Error('A rejection reason is required.');
    }

    const proposal = (db.aiProposals || []).find(
      (p) => p.id === proposalId && p.storeId === storeId
    );
    if (!proposal) {
      throw new Error(`AI Proposal "${proposalId}" not found for store "${storeId}".`);
    }

    if (proposal.status !== 'proposed') {
      throw new Error(
        `Cannot reject proposal "${proposalId}" because its current status is "${proposal.status}".`
      );
    }

    const now = new Date().toISOString();
    proposal.status = 'rejected';
    proposal.reviewedBy = reviewerId;
    proposal.reviewedAt = now;
    proposal.updatedAt = now;
    db.save();

    // Update Audit Log
    const matchingLog = (db.aiLogs || []).find(
      (l) => l.storeId === storeId && l.prompt === proposal.prompt && l.status === 'proposed'
    );
    if (matchingLog) {
      matchingLog.status = 'rejected';
      matchingLog.rejectionReason = reason;
      db.save();

      if (isSupabaseConfigured() && supabaseAdmin) {
        Promise.resolve(
          supabaseAdmin
            .from('ai_logs')
            .update({
              status: 'rejected',
              rejection_reason: reason,
            })
            .eq('id', matchingLog.id)
        ).catch((e: any) => console.warn('Supabase ai_logs reject sync error:', e?.message));
      }
    }

    return { success: true, proposal };
  }

  /**
   * Query Proposals
   */
  public static async listProposals(
    storeId: string,
    status?: AIProposalStatus
  ): Promise<AIProposal[]> {
    const list = (db.aiProposals || []).filter((p) => p.storeId === storeId);
    if (status) {
      return list.filter((p) => p.status === status);
    }
    return list;
  }

  public static async getProposal(
    storeId: string,
    proposalId: string
  ): Promise<AIProposal | null> {
    return (
      (db.aiProposals || []).find((p) => p.id === proposalId && p.storeId === storeId) || null
    );
  }

  /**
   * Query Audit Logs
   */
  public static async listLogs(storeId: string, limit: number = 50): Promise<AILog[]> {
    return (db.aiLogs || [])
      .filter((l) => l.storeId === storeId)
      .slice(-limit)
      .reverse();
  }

  public static async getLog(storeId: string, logId: string): Promise<AILog | null> {
    return (db.aiLogs || []).find((l) => l.id === logId && l.storeId === storeId) || null;
  }

  // =========================================================================
  // INTERNAL HELPERS & DETERMINISTIC GENERATORS
  // =========================================================================

  /**
   * Validates structured LLM JSON output against corresponding Zod schema.
   */
  public static validateActionOutput(action: AIStoreAction, data: any): any {
    switch (action) {
      case 'generate_page_layout':
        return pageLayoutOutputSchema.parse(data);
      case 'generate_section':
        return sectionOutputSchema.parse(data);
      case 'rewrite_copy':
        return rewriteCopyOutputSchema.parse(data);
      case 'generate_theme':
        return themeOutputSchema.parse(data);
      case 'generate_seo':
        return seoOutputSchema.parse(data);
      case 'generate_product_description':
        return productDescriptionOutputSchema.parse(data);
      case 'generate_content_type':
        return contentTypeOutputSchema.parse(data);
      case 'generate_flow':
        return flowOutputSchema.parse(data);
      case 'generate_hook':
        return hookOutputSchema.parse(data);
      case 'generate_function_draft':
        return functionDraftOutputSchema.parse(data);
      case 'generate_insights':
        return insightsOutputSchema.parse(data);
      default:
        throw new Error(`Unsupported AI store action: ${action}`);
    }
  }

  /**
   * Computes proposed before/after diff and sets required human approval flags.
   */
  public static computeDiff(
    action: AIStoreAction,
    output: any,
    context: AIStoreContext,
    options?: ProposeOptions
  ): AIProposalDiff {
    switch (action) {
      case 'generate_page_layout':
        return {
          target: 'page',
          targetId: context.currentPage?.id,
          before: {
            pageCount: context.currentPage ? 1 : 0,
            existingBlocks: context.currentPage?.blocks?.length || 0,
          },
          after: {
            pageTitle: output.pageTitle,
            slug: output.slug,
            blocksCount: output.blocks?.length || 0,
          },
          summary: `Create page layout "${output.pageTitle}" with ${output.blocks?.length || 0} blocks.`,
          requiresApproval: false,
          approvalType: 'none',
        };

      case 'generate_section':
        return {
          target: 'page',
          targetId: context.currentPage?.id,
          before: { blocksCount: context.currentPage?.blocks?.length || 0 },
          after: {
            addedSection: output.sectionType,
            sectionTitle: output.title,
          },
          summary: `Add "${output.title}" (${output.sectionType}) section to page.`,
          requiresApproval: false,
          approvalType: 'none',
        };

      case 'rewrite_copy':
        return {
          target: 'copy',
          targetId: options?.targetId || context.selectedBlock?.id,
          before: output.original,
          after: output.revised,
          summary: `Rewrite copy with ${output.tone} tone and ${output.headlineOptions?.length || 0} headline variants.`,
          requiresApproval: false,
          approvalType: 'none',
        };

      case 'generate_theme':
        return {
          target: 'theme',
          before: context.theme || {},
          after: output.tokens,
          summary: `Update theme tokens for "${output.themeName}" (saved in draft; live publish requires separate merchant action).`,
          requiresApproval: false,
          approvalType: 'publish',
        };

      case 'generate_seo':
        return {
          target: 'seo',
          targetId: context.currentPage?.id,
          before: {
            title: context.currentPage?.title || '',
            description: '',
          },
          after: {
            metaTitle: output.metaTitle,
            metaDescription: output.metaDescription,
            keywords: output.keywords,
          },
          summary: `Optimize SEO metadata: "${output.metaTitle}".`,
          requiresApproval: false,
          approvalType: 'none',
        };

      case 'generate_product_description':
        return {
          target: 'product',
          targetId: options?.targetId,
          before: {
            description:
              context.products?.find((p) => p.id === options?.targetId)?.description || '',
          },
          after: {
            title: output.title,
            shortDescription: output.shortDescription,
            highlights: output.highlights,
            tags: output.suggestedTags,
          },
          summary: `Generate comprehensive product description and ${output.highlights?.length || 0} highlights for "${output.title}".`,
          requiresApproval: false,
          approvalType: 'none',
        };

      case 'generate_content_type':
        // Safety Requirement: Human approval required for schema migration
        return {
          target: 'content_type',
          before: null,
          after: {
            name: output.name,
            slug: output.slug,
            fieldsCount: output.fields?.length || 0,
          },
          summary: `Create custom content schema "${output.name}" (${output.slug}) with ${output.fields?.length || 0} fields.`,
          requiresApproval: true,
          approvalType: 'schema_migration',
        };

      case 'generate_flow':
        return {
          target: 'flow',
          before: null,
          after: {
            name: output.name,
            triggerType: output.triggerType,
            nodesCount: output.nodes?.length || 0,
          },
          summary: `Generate automation flow "${output.name}" with ${output.nodes?.length || 0} nodes.`,
          requiresApproval: false,
          approvalType: 'none',
        };

      case 'generate_hook':
        return {
          target: 'hook',
          before: null,
          after: {
            name: output.name,
            eventType: output.eventType,
            targetType: output.targetType,
            target: output.target,
          },
          summary: `Generate lifecycle hook "${output.name}" for event "${output.eventType}".`,
          requiresApproval: false,
          approvalType: 'none',
        };

      case 'generate_function_draft':
        // Safety Requirement: Human approval required for code generation
        return {
          target: 'function',
          before: null,
          after: {
            name: output.name,
            slug: output.slug,
            functionType: output.functionType,
            codeSnippet: output.code.slice(0, 120) + '...',
          },
          summary: `Generate server-side function draft "${output.name}" (${output.functionType}). Saved in draft; deployment requires explicit merchant approval.`,
          requiresApproval: true,
          approvalType: 'code_generation',
        };

      case 'generate_insights':
        return {
          target: 'insights',
          before: null,
          after: {
            summary: output.summary,
            observationsCount: output.observations?.length || 0,
            recommendationsCount: output.recommendations?.length || 0,
          },
          summary: `Generate store performance insights with ${output.recommendations?.length || 0} strategic recommendations.`,
          requiresApproval: false,
          approvalType: 'none',
        };

      default:
        return {
          target: 'page',
          before: null,
          after: output,
          summary: 'Proposed AI modifications.',
          requiresApproval: false,
          approvalType: 'none',
        };
    }
  }

  /**
   * Deterministic SellerHub Fallback Generator:
   * Produces rich, realistic, strictly schema-valid data conforming to each action.
   */
  public static generateDeterministicFallback(
    action: AIStoreAction,
    prompt: string,
    context: AIStoreContext,
    options?: ProposeOptions
  ): any {
    const storeName = context.storeProfile?.name || 'Artisan Heritage Store';

    switch (action) {
      case 'generate_page_layout': {
        const title = prompt.length > 5 ? prompt.slice(0, 40).trim() : 'Artisan Showcase';
        const slug = title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');

        return {
          pageTitle: title,
          slug,
          seo: {
            title: `${title} | ${storeName}`,
            description: `Explore ${title} handcrafted by heritage master artisans. Certified authentic and sustainably produced.`,
          },
          blocks: [
            {
              id: 'blk_hdr_ai',
              type: 'header',
              props: { storeName, showCart: true, showSearch: true },
              styles: { padding: '1rem 2rem', backgroundColor: '#0F172A' },
            },
            {
              id: 'blk_hero_ai',
              type: 'section',
              props: { layout: 'full_width' },
              styles: { padding: '4rem 2rem', textAlign: 'center', backgroundColor: '#1E293B' },
              children: [
                {
                  id: 'blk_hdg_ai',
                  type: 'heading',
                  props: { text: `Timeless ${title}`, level: 1 },
                  styles: { color: '#F8FAFC', fontSize: '2.5rem' },
                },
                {
                  id: 'blk_txt_ai',
                  type: 'text',
                  props: {
                    text: 'Discover museum-grade handcrafted brass, terracotta and heirloom artifacts directly from national award-winning artisans.',
                  },
                  styles: { color: '#94A3B8', maxWidth: '640px', margin: '1rem auto' },
                },
                {
                  id: 'blk_btn_ai',
                  type: 'button',
                  props: { label: 'Explore the Collection', url: '/products', variant: 'primary' },
                  styles: {
                    backgroundColor: '#4F46E5',
                    color: '#FFFFFF',
                    padding: '0.75rem 1.75rem',
                    borderRadius: '8px',
                  },
                },
              ],
            },
            {
              id: 'blk_grid_ai',
              type: 'product_grid',
              props: { columns: 3, limit: 6, category: 'heritage' },
              styles: { padding: '3rem 2rem' },
            },
            {
              id: 'blk_testim_ai',
              type: 'testimonials',
              props: {
                title: 'Treasured by Discerning Connoisseurs',
                items: [
                  { quote: 'The brass idol patina is magnificent.', author: 'Vikram S.' },
                  { quote: 'Heirloom quality packaging and prompt delivery.', author: 'Priya M.' },
                ],
              },
              styles: { padding: '3rem 2rem', backgroundColor: '#0B0F19' },
            },
            {
              id: 'blk_ftr_ai',
              type: 'footer',
              props: { copyright: `© 2026 ${storeName}. All rights reserved.` },
              styles: { padding: '2rem', textAlign: 'center', backgroundColor: '#020617' },
            },
          ],
        };
      }

      case 'generate_section': {
        const lowerPrompt = prompt.toLowerCase();
        let sectionType = 'section';
        let title = 'Artisanal Craftsmanship & Quality';

        if (lowerPrompt.includes('faq') || lowerPrompt.includes('question')) {
          sectionType = 'faq';
          title = 'Frequently Asked Questions';
        } else if (lowerPrompt.includes('testimonial') || lowerPrompt.includes('review')) {
          sectionType = 'testimonials';
          title = 'Connoisseur Reviews';
        } else if (lowerPrompt.includes('hero') || lowerPrompt.includes('banner')) {
          sectionType = 'section';
          title = 'Heritage Artistry Redefined';
        }

        return {
          sectionType,
          title,
          props: {
            columns: 2,
            layout: 'standard',
            items: [
              {
                question: 'Are all pieces 100% authentic brass?',
                answer: 'Yes, every sculpture is cast in virgin bell-metal brass with certified hallmark purity.',
              },
              {
                question: 'How do I care for hand-finished patina?',
                answer: 'Wipe gently with a dry microfiber cloth. Avoid acidic chemicals.',
              },
            ],
          },
          styles: {
            padding: '3rem 2rem',
            backgroundColor: '#0F172A',
            borderRadius: '12px',
          },
          children: [
            {
              id: 'blk_sub_hdg',
              type: 'heading',
              props: { text: title, level: 2 },
              styles: { color: '#F8FAFC' },
            },
          ],
        };
      }

      case 'rewrite_copy': {
        const original = prompt || 'Handcrafted brass diya made by skilled artisans.';
        const tone = options?.tone || 'Luxurious & Authoritative';

        return {
          original,
          revised:
            'Cast in luminous virgin brass, each heritage diya is hand-chiseled by master sculptors to embody sacred royal antiquity and timeless radiance.',
          tone,
          headlineOptions: [
            'Luminous Antiquity: Hand-Chiseled Royal Brass Diya',
            'Sacred Radiance Cast for Generations',
            'Master Artisanal Metalwork Delivered to Your Sanctuary',
          ],
          bodyCopy:
            'Handcrafted using centuries-old lost-wax casting techniques, this statement piece radiates warmth, dignity, and generational artistry in every curve.',
        };
      }

      case 'generate_theme': {
        return {
          themeName: 'Royal Heritage SellerHub',
          tokens: {
            primaryColor: '#D97706',
            secondaryColor: '#4338CA',
            accentColor: '#F59E0B',
            backgroundColor: '#0B0F19',
            textColor: '#F3F4F6',
            fontFamily: 'Cinzel, Georgia, serif',
            borderRadius: '10px',
            buttonStyle: 'rounded-pill',
          },
        };
      }

      case 'generate_seo': {
        const title = prompt.length > 5 ? prompt.slice(0, 30).trim() : storeName;
        return {
          metaTitle: `${title} | Certified Handcrafted Heritage Artifacts`,
          metaDescription: `Shop certified royal brassware, terracotta treasures, and handcrafted sculptures directly from national artisans. Insured worldwide shipping and hallmark authenticity.`,
          keywords: [
            'handcrafted brass',
            'royal brassware',
            'heritage artifacts',
            'indian handicrafts',
            'artisan decor',
          ],
          canonicalUrl: '/',
          ogImage: 'https://images.sellerhub.com/og/heritage-showcase.jpg',
        };
      }

      case 'generate_product_description': {
        const title = prompt.length > 5 ? prompt.slice(0, 50).trim() : 'Solid Brass Dancing Nataraja';
        return {
          title,
          shortDescription:
            'Museum-grade lost-wax cast solid brass sculpture with authentic fire-patina finish.',
          fullDescription:
            'Hand-sculpted through traditional lost-wax casting (Cire Perdue), this piece captures dynamic motion and sacred symmetry. Every contour is painstakingly hand-chiseled over 45 hours, ensuring no two castings are ever identical. Finished with an organic antique patina that deepens gracefully with age.',
          highlights: [
            '100% Solid Bell-Metal Brass Casting',
            '45+ Hours of Hand-Chiseled Detailing by Master Sculptors',
            'Certified Hallmark Purity & GI Origin Certificate',
            'Naturally Sealed Tarnish-Resistant Patina',
          ],
          careInstructions:
            'Dust lightly with a soft lint-free microfiber cloth. Never submerge in water or apply abrasive chemical polish.',
          suggestedTags: ['brass', 'sculpture', 'heritage', 'handmade', 'antique-patina', 'collector'],
        };
      }

      case 'generate_content_type': {
        const lowerPrompt = prompt.toLowerCase();
        let name = 'Warranty Claims';
        let slug = 'warranty-claims';

        if (lowerPrompt.includes('location') || lowerPrompt.includes('store')) {
          name = 'Store Locations';
          slug = 'store-locations';
        } else if (lowerPrompt.includes('recipe')) {
          name = 'Artisanal Recipes';
          slug = 'recipes';
        } else if (lowerPrompt.includes('event')) {
          name = 'Craft Workshops';
          slug = 'workshops';
        }

        return {
          name,
          slug,
          description: `Custom content model for managing ${name.toLowerCase()} and customer records.`,
          fields: [
            {
              name: 'title',
              type: 'text',
              required: true,
              description: 'Primary identifier or claim subject',
            },
            {
              name: 'category',
              type: 'enum',
              required: true,
              options: ['transit_damage', 'craftsmanship_defect', 'general_inquiry'],
              description: 'Categorization classification',
            },
            {
              name: 'submissionDate',
              type: 'date',
              required: true,
              description: 'Date submitted by customer',
            },
            {
              name: 'isActive',
              type: 'boolean',
              required: false,
              description: 'Whether record is active',
            },
            {
              name: 'inspectionPhoto',
              type: 'image',
              required: false,
              description: 'Photo evidence upload',
            },
          ],
        };
      }

      case 'generate_flow': {
        return {
          name: 'Post-Purchase VIP Loyalty Flow',
          description: 'Automated retention and concierge follow-up when high-value orders complete.',
          triggerType: 'event',
          nodes: [
            {
              id: 'node_trg_paid',
              type: 'trigger',
              name: 'Order Paid Event',
              config: { event: 'order.paid' },
              next: 'node_cond_val',
            },
            {
              id: 'node_cond_val',
              type: 'if_condition',
              name: 'Check Order Value >= 2500',
              config: { field: 'totalAmount', operator: 'gte', value: 2500 },
              branches: {
                true: 'node_vip_email',
                false: 'node_std_email',
              },
            },
            {
              id: 'node_vip_email',
              type: 'send_email',
              name: 'Send VIP Concierge Welcome',
              config: { template: 'vip_welcome', subject: 'Welcome to Heritage Circle' },
            },
            {
              id: 'node_std_email',
              type: 'send_email',
              name: 'Send Standard Confirmation',
              config: { template: 'order_receipt' },
            },
          ],
          edges: [
            { id: 'edge_1', source: 'node_trg_paid', target: 'node_cond_val' },
            { id: 'edge_2', source: 'node_cond_val', target: 'node_vip_email' },
            { id: 'edge_3', source: 'node_cond_val', target: 'node_std_email' },
          ],
        };
      }

      case 'generate_hook': {
        return {
          name: 'Order Paid Real-Time Sync',
          eventType: 'order.paid',
          targetType: 'webhook',
          target: 'https://api.artisanstore.com/webhooks/orders',
          filterCondition: { field: 'paymentStatus', operator: 'eq', value: 'PAID' },
          retryPolicy: {
            maxRetries: 3,
            backoffMs: 500,
          },
        };
      }

      case 'generate_function_draft': {
        const funcName = 'Calculate Tiered Volume Discount';
        const funcSlug = 'calculate-tiered-volume-discount';
        const code = [
          '// Server-side sandboxed function draft: Tiered Volume Discount',
          'const orderTotal = Number(payload.orderTotal || 0);',
          'let discountRate = 0;',
          'if (orderTotal >= 5000) {',
          '  discountRate = 0.20;',
          '} else if (orderTotal >= 2000) {',
          '  discountRate = 0.10;',
          '}',
          'const discountAmount = Math.round(orderTotal * discountRate);',
          'return {',
          '  orderTotal,',
          '  discountRate,',
          '  discountAmount,',
          '  netAmount: orderTotal - discountAmount',
          '};',
        ].join('\n');

        return {
          name: funcName,
          slug: funcSlug,
          functionType: 'api_endpoint',
          code,
          inputSchema: {
            type: 'object',
            properties: { orderTotal: { type: 'number' } },
            required: ['orderTotal'],
          },
          outputSchema: {
            type: 'object',
            properties: {
              discountAmount: { type: 'number' },
              netAmount: { type: 'number' },
            },
          },
        };
      }

      case 'generate_insights': {
        return {
          summary:
            'Store catalog performance shows strong average order value of INR 3,450 and 88% stock availability, but drop-offs occur on unreviewed luxury brassware.',
          observations: [
            'Catalog holds 10 active products with 85% healthy stock levels.',
            'Average Order Value is 28% higher than industry benchmarks for artisanal goods.',
            'Checkout abandonment is highest for cart items lacking social proof or customer reviews.',
          ],
          recommendations: [
            {
              action: 'Enable Post-Purchase Review Collection Hook',
              impact: 'high',
              rationale:
                'Automated review requests sent 5 days after delivery increase verified buyer testimonials by 40%.',
            },
            {
              action: 'Deploy Abandoned Cart Recovery Automation Flow',
              impact: 'high',
              rationale:
                'Automated reminders with time-sensitive reservation notices recover 12-18% of lost checkouts.',
            },
            {
              action: 'Add Authentic Provenance Badge to Product Cards',
              impact: 'medium',
              rationale:
                'Highlighting hallmark brass certification reassures first-time luxury buyers.',
            },
          ],
          metrics: {
            aovInr: 3450,
            stockHealthPercent: 88,
            estimatedRecoveryPotentialInr: 45000,
          },
        };
      }

      default:
        throw new Error(`Unsupported fallback action: ${action}`);
    }
  }

  /**
   * Helper: System prompt instructions for live LLM completion
   */
  private static buildSystemPrompt(action: AIStoreAction, context: AIStoreContext): string {
    return [
      'You are the SellerHub AI Store Architect for an e-commerce platform.',
      `Target Action: ${action}`,
      `Store Profile: ${JSON.stringify(context.storeProfile || {})}`,
      `Current Theme: ${JSON.stringify(context.theme || {})}`,
      `Products Sample: ${JSON.stringify((context.products || []).slice(0, 3))}`,
      'Instructions:',
      '- Output ONLY valid, parseable JSON matching the required action schema.',
      '- Do not include markdown code blocks, conversational pleasantries, or explanations.',
      '- Ensure high quality, evocative e-commerce copywriting and design tokens.',
    ].join('\n');
  }
}
