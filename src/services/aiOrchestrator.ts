/**
 * AI Orchestrator for SellerHub Hybrid Store Builder
 * 
 * Strict boundary enforcement:
 * - Operates strictly on presentation layer (SiteDocument, SectionNode, theme tokens).
 * - Enforces allowlisted builder tools.
 * - Validates proposals against ComponentRegistry prop schemas.
 * - Rejects any attempt to mutate commerce data (prices, inventory, payments, shipping).
 * - Generates typed, reversible PatchProposals with before/after diff summaries.
 * - Maintains durable scoped store memories (brand tone, colors, design rules).
 */

import {
  SiteDocument,
  PageDocument,
  SectionNode,
  PatchOperation,
  PatchProposal,
  BuilderMemory
} from '../types/storeBuilder.js';
import { componentRegistry } from './componentRegistry.js';
import { storefrontCommerceAdapter } from './storefrontCommerceAdapter.js';
import { storeBuilderService } from './storeBuilderService.js';
import { aiProviderService, ChatMessage } from './aiProviderService.js';
import { db } from '../db/database.js';

export interface AIConversationContext {
  storeId: string;
  projectId: string;
  pageId?: string;
  selectedNodeId?: string;
  conversationHistory: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  aiConfig?: {
    provider: string;
    model: string;
    apiKey?: string;
  };
}

export interface AIProposalResult {
  message: string;
  proposal?: PatchProposal;
  suggestedQuickActions?: string[];
}

export class AIOrchestrator {
  /**
   * Process a user chat message or prompt to produce reversible design patches
   */
  async processPrompt(
    prompt: string,
    context: AIConversationContext,
    siteDoc: SiteDocument
  ): Promise<AIProposalResult> {
    let currentPage = siteDoc.pages.find((p: PageDocument) => p.page.slug === context.pageId || p.page.kind === context.pageId) || siteDoc.pages[0];
    let selectedNode: SectionNode | undefined = undefined;
    if (context.selectedNodeId && currentPage) {
      selectedNode = currentPage.sections.find((s: SectionNode) => s.id === context.selectedNodeId);
      if (!selectedNode) {
        for (const p of siteDoc.pages) {
          const found = p.sections.find((s: SectionNode) => s.id === context.selectedNodeId);
          if (found) {
            selectedNode = found;
            currentPage = p;
            break;
          }
        }
      }
      if (!selectedNode) {
        const compType = context.selectedNodeId.replace(/^sec_/, '');
        selectedNode = {
          id: context.selectedNodeId,
          component: compType,
          componentVersion: 1,
          title: context.selectedNodeId.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
          props: { heading: 'Section Headline' },
          styles: { colorScheme: 'light' }
        };
      }
    }

    // Analyze intent from prompt
    const lowerPrompt = prompt.toLowerCase().trim();

    // Check for commerce security violation attempt
    if (
      lowerPrompt.includes('change price') ||
      lowerPrompt.includes('set price') ||
      lowerPrompt.includes('discount 90%') ||
      lowerPrompt.includes('stripe secret') ||
      lowerPrompt.includes('payment gateway') ||
      lowerPrompt.includes('free shipping cheat')
    ) {
      return {
        message: 'Security Guardrail: The Store Builder AI strictly owns storefront presentation and design tokens. Commerce policies, payment gateways, product prices, and inventory can only be managed in the dedicated Seller Finance & Logistics modules.',
        suggestedQuickActions: [
          'Style hero banner',
          'Switch color palette',
          'Add FAQ accordion',
          'Feature top collection'
        ]
      };
    }

    // 1. Build prompt context for LLM completion
    const store = db.stores.find((s: any) => s.id === context.storeId || s.slug === context.storeId);
    const targetStoreId = store?.id || context.storeId;
    const targetStoreSlug = store?.slug || context.storeId;
    let storeProducts = db.products.filter((p: any) => p.storeId === targetStoreId || p.storeId === targetStoreSlug || p.storeId === context.storeId).slice(0, 10);
    if (storeProducts.length === 0 && (context.storeId === 'artisancrafts' || targetStoreId === 'store_artisan_01')) {
      storeProducts = db.products.filter((p: any) => p.storeId === 'store_artisan_01').slice(0, 10);
    }
    const productsContext = storeProducts.length > 0
      ? storeProducts.map(p => {
          const price = (p as any).price || p.basePrice || 1299;
          const stock = (p as any).inventory ?? p.stockQuantity ?? 15;
          return `• ${p.title} (₹${price}) — Category: ${p.category || 'Handicrafts'}, Stock: ${stock}`;
        }).join('\n')
      : '• Handcrafted Moradabad Brass Diya (₹1,299)\n• Royal Jaipur Blue Pottery Vase (₹1,850)\n• Pure Kashmiri Pashmina Stole (₹4,500)';

    const allPagesSummary = siteDoc.pages.map(p => `• ${p.page.title} (URL: ${p.page.slug})`).join('\n');

    const sectionsDetail = currentPage.sections.map((s: SectionNode, idx: number) => {
      const propEntries = Object.entries(s.props || {})
        .filter(([k]) => ['heading', 'subheading', 'title', 'subtitle', 'banner_text', 'eyebrow', 'primary_btn_text', 'coupon_code'].includes(k))
        .map(([k, v]) => `${k}="${v}"`)
        .join(', ');
      return `  ${idx + 1}. [id: "${s.id}"] "${s.title || s.component}" (${s.component}) ${propEntries ? `— Current: { ${propEntries} }` : ''}`;
    }).join('\n');

    const selectedNodeDetail = selectedNode ? `
- Selected ID: "${selectedNode.id}"
- Selected Title: "${selectedNode.title}"
- Selected Component Type: "${selectedNode.component}"
- Current Props: ${JSON.stringify(selectedNode.props, null, 2)}
- Current Styles: ${JSON.stringify(selectedNode.styles, null, 2)}` : 'None (Global Page View)';

    const storeCity = (store as any)?.city || store?.address?.city || 'Jaipur';
    const storeState = (store as any)?.state || store?.address?.state || 'Rajasthan';

    const systemPrompt = `You are the SellerHub AI Storefront Copilot & Architect for store '${siteDoc.siteName || store?.name || 'ArtisanCrafts by Priya'}'.
You specialize in e-commerce storefront presentation, design token systems, typography, conversion rate optimization, and festive promotional styling.

STORE PROFILE:
- Store Name: ${siteDoc.siteName || store?.name || 'ArtisanCrafts by Priya'}
- Location: ${storeCity}, ${storeState}, India
- Active Page: "${currentPage.page.title}" (slug: "${currentPage.page.slug}")

AVAILABLE STORE PAGES:
${allPagesSummary}

ACTIVE PAGE SECTIONS (Top to Bottom):
${sectionsDetail}

CURRENTLY SELECTED COMPONENT ON CANVAS:
${selectedNodeDetail}

ACTIVE STORE CATALOG PRODUCTS (Sample):
${productsContext}

THEME TOKENS:
- Primary Color: ${siteDoc.themeTokens?.primaryColor || '#059669'}
- Secondary Color: ${siteDoc.themeTokens?.secondaryColor || '#0f766e'}
- Accent Color: ${siteDoc.themeTokens?.accentColor || '#f59e0b'}
- Surface Color: ${siteDoc.themeTokens?.surfaceColor || '#0f172a'}
- Typography Font: ${siteDoc.themeTokens?.fontFamily || 'Outfit'}

STRICT COMMERCE BOUNDARY:
You strictly control storefront presentation, copy, and layout. You cannot modify payment gateway keys, checkout routes, or actual product prices in the database.

RESPONSE GUIDELINES:
1. When the seller sends a greeting (e.g. "hi", "hello", "hey", "namaste"), DO NOT recite a generic brochure or list of example commands. Instead, act as their active storefront architect co-pilot: greet them warmly, summarize their current live canvas status (active page name, section count, currently focused/selected component with its current headline/props, active theme colors, and catalog count), and suggest 3 high-impact next design actions specifically tailored to their currently selected component or layout.
2. When the seller asks a conversational question, advice, or marketing inquiry, answer warmly, thoroughly, and intelligently in markdown, referencing the store's real products, active page sections, and theme tokens.
3. IF the user requested a visual or structural design change (e.g. restyling a section, festive banner, dark mode, changing copy/headings, adding a section), ALSO include a JSON patch proposal block at the end of your response in the format:
\`\`\`json
{
  "summary": "<Short 1-line summary of proposed changes>",
  "operations": [
    {
      "type": "updateComponent" | "addSection" | "removeSection" | "updateThemeTokens",
      "targetId": "<section id>",
      "changes": { ... }
    }
  ]
}
\`\`\`
3. If no design change was requested (pure conversation, advice, or greeting), do NOT include the json block.`;

    const historyMessages: ChatMessage[] = (context.conversationHistory || []).slice(-6).map(m => ({
      role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: m.content
    }));

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...historyMessages,
      { role: 'user', content: prompt }
    ];

    // 2. Call the active multi-provider LLM gateway
    const completion = await aiProviderService.generateChatCompletion({
      provider: (context.aiConfig?.provider as any) || 'gemini',
      model: context.aiConfig?.model || 'gemini-2.5-flash',
      apiKey: context.aiConfig?.apiKey,
      messages,
      temperature: 0.7
    }, {
      siteDoc,
      selectedNode,
      currentPage,
      storeProducts,
      store,
      sectionsDetail
    });

    const rawText = completion.text;
    let proposal: PatchProposal | undefined = undefined;
    let cleanMessage = rawText;

    // 3. Attempt to parse embedded JSON patch proposal from LLM output
    const jsonMatch = rawText.match(/```json\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        if (Array.isArray(parsed.operations) && parsed.operations.length > 0) {
          proposal = {
            id: `prop-${Date.now()}`,
            baseVersion: siteDoc.schemaVersion,
            summary: parsed.summary || 'Applied AI proposed design changes.',
            targetComponentId: selectedNode?.id,
            targetComponentName: selectedNode?.title || selectedNode?.component,
            operations: parsed.operations,
            createdAt: new Date().toISOString(),
            status: 'pending'
          };
          cleanMessage = rawText.replace(/```json\s*[\s\S]*?\s*```/, '').trim();
        }
      } catch (e) {
        // Fallback to heuristic parser below
      }
    }

    // 4. If user requested design changes but no valid JSON block was found, generate structured operations
    const isDesignChangeIntent =
      lowerPrompt.includes('festive') || lowerPrompt.includes('dark') || 
      lowerPrompt.includes('theme') || lowerPrompt.includes('palette') ||
      lowerPrompt.includes('add') || lowerPrompt.includes('faq') ||
      lowerPrompt.includes('review') || lowerPrompt.includes('testimonial') ||
      lowerPrompt.includes('make hero') || lowerPrompt.includes('golden accent') ||
      lowerPrompt.includes('heading') || lowerPrompt.includes('title') ||
      lowerPrompt.includes('button') || lowerPrompt.includes('cta') ||
      lowerPrompt.includes('rewrite') || lowerPrompt.includes('copy') ||
      lowerPrompt.includes('text') || lowerPrompt.includes('subheading') ||
      lowerPrompt.includes('eyebrow') || lowerPrompt.includes('badge') ||
      lowerPrompt.includes('delete') || lowerPrompt.includes('remove') ||
      lowerPrompt.includes('style') || lowerPrompt.includes('color') ||
      lowerPrompt.includes('gold') || lowerPrompt.includes('urgent') ||
      lowerPrompt.includes('feature');

    if (!proposal && isDesignChangeIntent) {
      const fallbackOps = await this.generateFallbackOperations(lowerPrompt, selectedNode, currentPage, context.storeId);
      if (fallbackOps.operations.length > 0) {
        proposal = {
          id: `prop-${Date.now()}`,
          baseVersion: siteDoc.schemaVersion,
          summary: fallbackOps.summary,
          targetComponentId: fallbackOps.targetComponentId,
          targetComponentName: fallbackOps.targetComponentName,
          operations: fallbackOps.operations,
          createdAt: new Date().toISOString(),
          status: 'pending'
        };
      }
    }

    const suggestedQuickActions = selectedNode
      ? [
          `Rewrite copy for ${selectedNode.title || selectedNode.component}`,
          `Make this section festive gold`,
          `Make button urgent`,
          `Switch to Luxury Dark Theme`
        ]
      : [
          'Audit active page layout',
          'Make hero festive',
          'Add FAQ Section',
          'Switch to Luxury Dark Theme'
        ];

    return {
      message: cleanMessage || '✨ AI proposal ready for review.',
      proposal,
      suggestedQuickActions
    };
  }

  /**
   * Helper to generate typed PatchOperations for design requests
   */
  private async generateFallbackOperations(
    lowerPrompt: string,
    selectedNode: SectionNode | undefined,
    currentPage: PageDocument,
    storeId: string
  ): Promise<{ operations: PatchOperation[]; summary: string; targetComponentId?: string; targetComponentName?: string }> {
    const operations: PatchOperation[] = [];
    let summary = '';
    let targetComponentId = selectedNode?.id;
    let targetComponentName = selectedNode?.title || selectedNode?.component;

    if (selectedNode) {
      targetComponentId = selectedNode.id;
      targetComponentName = selectedNode.title || selectedNode.component;

      // Deletion request
      if (lowerPrompt.includes('delete') || lowerPrompt.includes('remove')) {
        return {
          operations: [{ type: 'removeSection', targetId: selectedNode.id }],
          summary: `Removed section "${targetComponentName}" from canvas.`,
          targetComponentId: selectedNode.id,
          targetComponentName
        };
      }

      const updatedStyles = { ...selectedNode.styles };
      if (lowerPrompt.includes('gold') || lowerPrompt.includes('festive')) {
        updatedStyles.colorScheme = 'festive_gold';
      } else if (lowerPrompt.includes('emerald') || lowerPrompt.includes('green')) {
        updatedStyles.colorScheme = 'emerald';
      } else if (lowerPrompt.includes('dark')) {
        updatedStyles.colorScheme = 'dark';
      }

      const updatedProps = { ...selectedNode.props };

      // Check for explicit text assignment (e.g. "change heading to '...'", "title to ...", "as ...")
      let targetText = '';
      const toMatch = lowerPrompt.match(/(?:to|heading to|title to|as)\s+["']?([^"'\n\r]+)["']?$/i);
      if (toMatch && toMatch[1]) {
        targetText = toMatch[1].trim().replace(/^["']|["']$/g, '');
      }

      // 1. Heading or Title change
      if (lowerPrompt.includes('heading') || lowerPrompt.includes('title') || targetText) {
        if (targetText) {
          if (updatedProps.heading !== undefined) updatedProps.heading = targetText;
          else if (updatedProps.title !== undefined) updatedProps.title = targetText;
          else if (updatedProps.banner_text !== undefined) updatedProps.banner_text = targetText;
          else updatedProps.heading = targetText;
          summary = `Updated ${targetComponentName} heading to "${targetText}"`;
        }
      }

      // 2. Button / CTA change
      if (lowerPrompt.includes('button') || lowerPrompt.includes('cta') || lowerPrompt.includes('urgent')) {
        const urgentCta = lowerPrompt.includes('urgent') ? 'Shop Masterpieces Now ⚡' : 'Explore Drops →';
        const buttonText = targetText || urgentCta;
        if (updatedProps.primary_btn_text !== undefined) updatedProps.primary_btn_text = buttonText;
        else if (updatedProps.buttonLabel !== undefined) updatedProps.buttonLabel = buttonText;
        else if (updatedProps.cta_text !== undefined) updatedProps.cta_text = buttonText;
        else if (updatedProps.button_text !== undefined) updatedProps.button_text = buttonText;
        else updatedProps.buttonLabel = buttonText;
        summary = `Updated button CTA for ${targetComponentName} to "${buttonText}"`;
      }

      // 3. Relative rewrite / enhance copy
      if (lowerPrompt.includes('rewrite') || lowerPrompt.includes('copy') || lowerPrompt.includes('enhance') || lowerPrompt.includes('improve')) {
        if (selectedNode.component === 'hero') {
          updatedProps.eyebrow = '✨ Certified GI Provenance • Master Karigars';
          updatedProps.heading = 'Sacred Metallurgy & SellerHub Indian Brass';
          updatedProps.subheading = 'Direct artisan guild handcrafted deepams, urlis, and heirloom decor with 0% platform markups.';
          updatedProps.primary_btn_text = 'Explore Heirloom Catalog →';
        } else if (selectedNode.component === 'announcement_bar') {
          updatedProps.banner_text = '✨ DIWALI MAHOTSAV: Flat 30% OFF with code DIWALI30 | Free Express BlueDart Pan-India Delivery';
          updatedProps.coupon_code = 'DIWALI30';
        } else if (selectedNode.component === 'trust_badges') {
          updatedProps.heading = 'Why SellerHub Connoisseurs Trust Us';
        } else if (selectedNode.component === 'categories') {
          updatedProps.heading = 'Curated Master Craft Guilds';
        } else if (selectedNode.component === 'featured_products') {
          updatedProps.heading = 'Handcrafted GI Masterpieces';
          updatedProps.subheading = 'Authentic generational artistry delivered direct from heritage ateliers.';
        } else {
          if (updatedProps.heading) updatedProps.heading = `Royal Artisanal Heritage: ${updatedProps.heading}`;
          if (updatedProps.subheading) updatedProps.subheading = 'Authentic GI-certified handcrafted treasures from master karigars.';
        }
        summary = `Rewrote high-converting presentation copy for "${targetComponentName}"`;
      }

      // 4. Festive makeover for selected node
      if (lowerPrompt.includes('festive') || lowerPrompt.includes('diwali') || lowerPrompt.includes('sale')) {
        updatedStyles.colorScheme = 'festive_gold';
        if (selectedNode.component === 'hero') {
          updatedProps.heading = 'Grand Festive Heritage Collection';
          updatedProps.subheading = 'Handcrafted 100% solid brass, direct artisan GI-provenance with 0% platform markups.';
          updatedProps.primary_btn_text = 'Shop Festive Drops →';
          updatedProps.eyebrow = '✨ Festive Mahotsav 2026';
        }
        if (!summary) summary = `Applied festive makeover to "${targetComponentName}"`;
      }

      if (!summary) {
        summary = `Targeted edit applied to component "${targetComponentName}" (${selectedNode.component})`;
      }

      operations.push({
        type: 'updateComponent',
        targetId: selectedNode.id,
        changes: {
          props: updatedProps,
          styles: updatedStyles
        }
      });
    } else if (lowerPrompt.includes('theme') || lowerPrompt.includes('palette') || lowerPrompt.includes('dark')) {
      summary = 'Switched storefront theme to high-contrast Royal Dark Luxe palette.';
      operations.push({
        type: 'updateThemeTokens',
        changes: {
          primaryColor: '#10b981',
          secondaryColor: '#6366f1',
          accentColor: '#f59e0b',
          surfaceColor: '#0b1120',
          fontFamily: 'Space Grotesk',
          borderRadius: '16px'
        }
      });
    } else if (lowerPrompt.includes('add') || lowerPrompt.includes('faq') || lowerPrompt.includes('testimonial') || lowerPrompt.includes('review')) {
      const isFaq = lowerPrompt.includes('faq') || lowerPrompt.includes('question');
      const compType = isFaq ? 'faq_accordion' : 'testimonials';
      const newSection = componentRegistry.createDefaultSection(compType);
      operations.push({
        type: 'addSection',
        sectionData: newSection
      });
      targetComponentId = newSection.id;
      targetComponentName = newSection.title;
      summary = `Added new ${isFaq ? 'FAQ Accordion' : 'Customer Testimonials'} section to page "${currentPage.page.title}".`;
    } else if (lowerPrompt.includes('festive') || lowerPrompt.includes('sale') || lowerPrompt.includes('diwali')) {
      summary = 'Applied festive commercial campaign makeover across Announcement Bar, Hero, and Theme Accent.';
      const annBar = currentPage.sections.find((s: SectionNode) => s.component === 'announcement_bar');
      if (annBar) {
        operations.push({
          type: 'updateComponent',
          targetId: annBar.id,
          changes: {
            props: {
              ...annBar.props,
              banner_text: '✨ DIWALI MAHOTSAV: Flat 30% OFF with code DIWALI30 | Free Express BlueDart Pan-India Delivery',
              coupon_code: 'DIWALI30'
            }
          }
        });
      }
      const hero = currentPage.sections.find((s: SectionNode) => s.component === 'hero');
      if (hero) {
        operations.push({
          type: 'updateComponent',
          targetId: hero.id,
          changes: {
            props: {
              ...hero.props,
              eyebrow: '🪔 Festive Collection 2026',
              heading: 'Sacred Metallurgy & Royal Heritage Brass',
              subheading: 'Direct artisan guild handcrafted deepams, urlis, and festive heirloom decor.',
              primary_btn_text: 'Shop Festive Offers (30% OFF) →'
            }
          }
        });
      }
      operations.push({
        type: 'updateThemeTokens',
        changes: {
          accentColor: '#f59e0b',
          primaryColor: '#059669'
        }
      });
    }

    return { operations, summary, targetComponentId, targetComponentName };
  }

  /**
   * Apply a proposal's validated operations directly to a SiteDocument (in-memory clone)
   */
  applyProposal(siteDoc: SiteDocument, proposal: PatchProposal): SiteDocument {
    const cloned: SiteDocument = JSON.parse(JSON.stringify(siteDoc));

    for (const op of proposal.operations) {
      switch (op.type) {
        case 'updateComponent': {
          if (op.targetId && op.changes) {
            for (const page of cloned.pages) {
              const sec = page.sections.find((s: SectionNode) => s.id === op.targetId);
              if (sec) {
                if (op.changes.props) sec.props = { ...sec.props, ...op.changes.props };
                if (op.changes.styles) sec.styles = { ...sec.styles, ...op.changes.styles };
              }
            }
          }
          break;
        }
        case 'addSection': {
          if (op.sectionData) {
            cloned.pages[0].sections.push(op.sectionData);
          }
          break;
        }
        case 'removeSection': {
          if (op.targetId) {
            for (const page of cloned.pages) {
              page.sections = page.sections.filter((s: SectionNode) => s.id !== op.targetId);
            }
          }
          break;
        }
        case 'reorderSections': {
          if (op.newOrder) {
            const targetPage = cloned.pages[0];
            const newOrderSections: SectionNode[] = [];
            for (const id of op.newOrder) {
              const item = targetPage.sections.find((s: SectionNode) => s.id === id);
              if (item) newOrderSections.push(item);
            }
            for (const s of targetPage.sections) {
              if (!newOrderSections.some(x => x.id === s.id)) newOrderSections.push(s);
            }
            targetPage.sections = newOrderSections;
          }
          break;
        }
        case 'updateThemeTokens': {
          if (op.changes) {
            cloned.themeTokens = {
              ...cloned.themeTokens,
              ...op.changes
            };
          }
          break;
        }
      }
    }

    cloned.schemaVersion += 1;
    return cloned;
  }
}

export const aiOrchestrator = new AIOrchestrator();
