import { StoreBlueprint, StoreBlueprintSchema } from '../schemas/blueprint';
import { getFallbackTemplate, resolveCategoryKey } from './fallback-templates';
import { buildGenerationPrompt, BLUEPRINT_SYSTEM_PROMPT } from './prompts';
import { repairBlueprint } from './repair';
import { prisma } from '../prisma';

export interface GenerationOptions {
  answers: Record<string, any>;
  storeId?: string;
  provider?: 'mock' | 'openai' | 'anthropic' | 'local';
}

export interface GenerationResult {
  success: boolean;
  blueprint: StoreBlueprint;
  source: 'ai_direct' | 'ai_repaired' | 'fallback_template';
  provider: string;
  category: string;
  savedRecordId?: string;
}

/**
 * Customizes and merges chat intake answers into a template blueprint.
 */
export function mergeAnswersIntoBlueprint(
  baseBlueprint: StoreBlueprint,
  answers: Record<string, any>
): StoreBlueprint {
  const blueprint: StoreBlueprint = JSON.parse(JSON.stringify(baseBlueprint));

  const storeName = (
    answers['store.name'] ||
    answers['storeName'] ||
    answers.name ||
    blueprint.store.name ||
    'SellerHub Store'
  ).trim();
  const slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || blueprint.store.slug;
  const category = answers['store.category'] || answers['category'] || blueprint.store.category;
  const targetCustomer = answers['store.targetCustomer'] || 'Discerning Connoisseurs';
  const personality = answers['theme.personality'] || blueprint.theme.preset;
  const colors = answers['theme.colors'] || blueprint.theme.colors;
  const logoOption = answers['store.logo'] || 'monogram';
  const currency = answers['store.currency'] || blueprint.store.currency || 'INR';
  const announcement = answers['store.announcementMessage'] ||
    `✨ Welcome to ${storeName} | Free Express Insured Shipping`;
  const contactEmail = answers['store.contactEmail'] || blueprint.store.contactEmail;
  const contactPhone = answers['store.contactPhone'] || blueprint.store.contactPhone;
  const socialLinksRaw = answers['store.socialLinks'] || '';
  const specialInstructions = answers['store.specialInstructions'] || '';

  const selectedHomeSections: string[] = Array.isArray(answers['pages.home.sections']) && answers['pages.home.sections'].length > 0
    ? answers['pages.home.sections']
    : ['announcement-bar', 'header', 'hero', 'product-grid', 'testimonials', 'newsletter', 'footer'];

  const requiredPages: string[] = Array.isArray(answers['store.requiredPages']) && answers['store.requiredPages'].length > 0
    ? answers['store.requiredPages']
    : ['home', 'shop', 'product', 'cart', 'contact'];

  // 1. Update Store Profile
  blueprint.store.name = storeName;
  blueprint.store.slug = slug;
  blueprint.store.category = category;
  blueprint.store.currency = currency;
  blueprint.store.contactEmail = contactEmail;
  blueprint.store.contactPhone = contactPhone;
  blueprint.store.description = `${blueprint.store.description || ''} Tailored for ${targetCustomer}. ${specialInstructions}`.trim();

  if (logoOption === 'monogram' || logoOption === 'text_only') {
    blueprint.store.logoUrl = '';
  } else if (typeof logoOption === 'string' && logoOption.startsWith('http')) {
    blueprint.store.logoUrl = logoOption;
  }

  if (socialLinksRaw) {
    blueprint.store.socialLinks = {
      ...blueprint.store.socialLinks,
      instagram: socialLinksRaw.includes('instagram') ? `https://${socialLinksRaw.replace(/^https?:\/\//, '')}` : `https://instagram.com/${slug}`,
    };
  }

  // 2. Update Theme (sync mode with background luminance so light/dark never conflict)
  blueprint.theme.preset = personality;
  const aiBg = (colors as any)?.background || blueprint.theme.colors?.background;
  const isAiBgLight = typeof aiBg === 'string' && /^#(f|e|d|fff|faf|fdf)/i.test(aiBg.trim());
  blueprint.theme.mode = isAiBgLight ? 'light' : 'dark';
  blueprint.theme.colors = {
    ...blueprint.theme.colors,
    ...colors,
  };

  // 3. Filter and Customize Pages
  const pageMap: Record<string, string> = {
    home: 'page_home',
    shop: 'page_shop',
    product: 'page_product',
    cart: 'page_cart',
    contact: 'page_contact',
  };

  const allowedPageIds = new Set(requiredPages.map((k) => pageMap[k] || k));
  // Home is always mandatory
  allowedPageIds.add('page_home');

  blueprint.pages = blueprint.pages
    .filter((p) => allowedPageIds.has(p.id))
    .map((page) => {
      page.title = `${page.name} | ${storeName}`;
      if (page.seo) {
        page.seo.title = `${storeName} - ${page.name}`;
      }

      // Filter sections on Home page
      if (page.id === 'page_home') {
        page.sections = page.sections.filter((sec) => {
          // Always keep header and footer
          if (sec.type === 'header' || sec.type === 'footer') return true;
          return selectedHomeSections.includes(sec.type);
        });

        // Apply customized copy & styles to home sections
        for (const sec of page.sections) {
          if (sec.type === 'announcement-bar') {
            sec.props.message = announcement;
            sec.styles.backgroundColor = colors.primary;
            sec.styles.color = colors.background;
          }
          if (sec.type === 'header') {
            sec.props.logoText = storeName;
            sec.styles.backgroundColor = colors.surface;
          }
          if (sec.type === 'hero') {
            sec.props.title = `${category} Masterpieces for Living Royalty`;
            sec.props.subtitle = `Curated by ${storeName} for ${targetCustomer}.`;
            sec.styles.backgroundColor = colors.background;
          }
          if (sec.type === 'footer') {
            sec.props.brandName = storeName;
            sec.props.contactEmail = contactEmail;
            sec.props.contactPhone = contactPhone;
            sec.styles.backgroundColor = colors.surface;
          }
        }
      } else {
        // Update header & footer on non-home pages cleanly (keep consistent colors across pages)
        for (const sec of page.sections) {
          if (sec.type === 'header') {
            sec.props.logoText = storeName;
            sec.styles.backgroundColor = colors.surface;
          }
          if (sec.type === 'footer') {
            sec.props.brandName = storeName;
            sec.props.contactEmail = contactEmail;
            sec.styles.backgroundColor = colors.surface;
          }
        }
      }

      return page;
    });

  // Ensure all 5 required pages exist
  const existingPageIds = new Set(blueprint.pages.map((p) => p.id));
  const fallback = getFallbackTemplate(category);
  for (const requiredP of fallback.pages) {
    if (!existingPageIds.has(requiredP.id)) {
      blueprint.pages.push(requiredP);
    }
  }

  return StoreBlueprintSchema.parse(blueprint);
}

/**
 * Persists the generated blueprint to the database (if store exists).
 */
async function saveBlueprintToDatabase(
  blueprint: StoreBlueprint,
  preferredStoreId?: string
): Promise<string | undefined> {
  try {
    let storeId = preferredStoreId;
    if (!storeId) {
      const firstStore = await prisma.store.findFirst();
      storeId = firstStore?.id;
    }

    if (storeId) {
      const record = await prisma.blueprintRecord.create({
        data: {
          storeId,
          blueprintJson: JSON.stringify(blueprint),
          version: blueprint.version || 1,
        },
      });
      return record.id;
    }
  } catch (err) {
    // Database save is non-blocking (gracefully handles SQLite disconnected during tests)
    console.warn('[saveBlueprintToDatabase] Notice: DB record skipped:', err);
  }
  return undefined;
}

/**
 * Main Generation Pipeline: converts intake answers into a validated StoreBlueprint.
 */
export async function generateBlueprintPipeline(
  options: GenerationOptions
): Promise<GenerationResult> {
  const { answers = {}, storeId } = options || {};
  const categoryAnswer = answers['store.category'] || answers['category'] || 'general';
  const categoryKey = resolveCategoryKey(categoryAnswer);
  const activeProvider = options?.provider || (process.env.AI_PROVIDER as any) || 'mock';

  // 1. Mock AI Execution (Default & Deterministic)
  if (
    activeProvider === 'mock' ||
    (!process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY && activeProvider !== 'local')
  ) {
    const template = getFallbackTemplate(categoryAnswer);
    const customizedBlueprint = mergeAnswersIntoBlueprint(template, answers);
    const savedId = await saveBlueprintToDatabase(customizedBlueprint, storeId);

    return {
      success: true,
      blueprint: customizedBlueprint,
      source: 'fallback_template',
      provider: 'mock',
      category: categoryKey,
      savedRecordId: savedId,
    };
  }

  // 2. Real AI Provider Execution (with Repair Loop)
  try {
    const prompt = buildGenerationPrompt(answers);
    let rawAiResponse = '';

    // Provider call stub
    if (activeProvider === 'openai' && process.env.OPENAI_API_KEY) {
      // In production, invoke OpenAI API here
      rawAiResponse = '';
    }

    if (!rawAiResponse) {
      // Fallback if AI returned empty
      const template = getFallbackTemplate(answers['store.category']);
      const customizedBlueprint = mergeAnswersIntoBlueprint(template, answers);
      const savedId = await saveBlueprintToDatabase(customizedBlueprint, storeId);

      return {
        success: true,
        blueprint: customizedBlueprint,
        source: 'fallback_template',
        provider: activeProvider,
        category: categoryKey,
        savedRecordId: savedId,
      };
    }

    // 3. Execute Repair Loop on AI output
    const repairResult = await repairBlueprint(rawAiResponse);

    if (repairResult.success && repairResult.blueprint) {
      const finalBlueprint = mergeAnswersIntoBlueprint(repairResult.blueprint, answers);
      const savedId = await saveBlueprintToDatabase(finalBlueprint, storeId);

      return {
        success: true,
        blueprint: finalBlueprint,
        source: repairResult.attempts === 1 ? 'ai_direct' : 'ai_repaired',
        provider: activeProvider,
        category: categoryKey,
        savedRecordId: savedId,
      };
    }

    // 4. If all 3 repair retries failed, fall back safely to category template
    console.warn('[generateBlueprintPipeline] AI repair retries exhausted, utilizing category fallback template.');
    const template = getFallbackTemplate(answers['store.category']);
    const customizedBlueprint = mergeAnswersIntoBlueprint(template, answers);
    const savedId = await saveBlueprintToDatabase(customizedBlueprint, storeId);

    return {
      success: true,
      blueprint: customizedBlueprint,
      source: 'fallback_template',
      provider: activeProvider,
      category: categoryKey,
      savedRecordId: savedId,
    };
  } catch (err: any) {
    console.error('[generateBlueprintPipeline] Error in generation pipeline, falling back to template:', err);
    const template = getFallbackTemplate(answers['store.category']);
    const customizedBlueprint = mergeAnswersIntoBlueprint(template, answers);
    const savedId = await saveBlueprintToDatabase(customizedBlueprint, storeId);

    return {
      success: true,
      blueprint: customizedBlueprint,
      source: 'fallback_template',
      provider: activeProvider,
      category: categoryKey,
      savedRecordId: savedId,
    };
  }
}

