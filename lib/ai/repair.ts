import { z } from 'zod';
import { StoreBlueprint, StoreBlueprintSchema } from '../schemas/blueprint';
import { buildRepairPrompt } from './prompts';

export const MAX_REPAIR_ATTEMPTS = 3;

export interface RepairResult {
  success: boolean;
  blueprint?: StoreBlueprint;
  errors: string[];
  attempts: number;
}

export type AIRepairHandler = (repairPrompt: string) => Promise<string>;

/**
 * Extracts and cleans raw JSON string from AI output, stripping code fences and extraneous text.
 */
export function extractCleanJson(raw: string): string {
  let cleaned = raw.trim();

  // Strip ```json ... ``` or ``` ... ```
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }

  // Find first { and last }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  }

  // Remove trailing commas before closing braces/brackets
  cleaned = cleaned.replace(/,(\s*[}\]])/g, '$1');

  return cleaned.trim();
}

/**
 * Extracts and parses JSON from raw AI output.
 */
export function repairBlueprintJson(raw: string): any {
  const cleaned = extractCleanJson(raw);
  return JSON.parse(cleaned);
}

/**
 * Executes the repair loop (up to 3 retries) on raw AI output.
 */
export async function repairBlueprint(
  initialRaw: string,
  aiRepairHandler?: AIRepairHandler
): Promise<RepairResult> {
  let currentRaw = initialRaw;
  const recordedErrors: string[] = [];

  for (let attempt = 1; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
    const cleaned = extractCleanJson(currentRaw);

    // 1. Attempt JSON Parse
    let parsedObj: any;
    try {
      parsedObj = JSON.parse(cleaned);
    } catch (parseErr: any) {
      const msg = `JSON parse failed on attempt ${attempt}: ${parseErr.message}`;
      recordedErrors.push(msg);

      if (attempt < MAX_REPAIR_ATTEMPTS && aiRepairHandler) {
        const prompt = buildRepairPrompt(currentRaw, [msg], attempt);
        try {
          currentRaw = await aiRepairHandler(prompt);
          continue;
        } catch (repairCallErr: any) {
          recordedErrors.push(`AI repair invocation failed: ${repairCallErr.message}`);
          break;
        }
      } else {
        break;
      }
    }

    // 2. Validate against StoreBlueprint Zod Schema
    const result = StoreBlueprintSchema.safeParse(parsedObj);

    if (result.success) {
      return {
        success: true,
        blueprint: result.data,
        errors: [],
        attempts: attempt,
      };
    }

    // 3. Schema errors detected
    const zodErrors = result.error.issues.map(
      (e: z.ZodIssue) => `Path [${e.path.join('.') || 'root'}]: ${e.message}`
    );
    recordedErrors.push(...zodErrors);

    // 4. Try heuristic self-repair on common missing properties
    const selfRepaired = attemptHeuristicRepair(parsedObj);
    if (selfRepaired) {
      const selfResult = StoreBlueprintSchema.safeParse(selfRepaired);
      if (selfResult.success) {
        return {
          success: true,
          blueprint: selfResult.data,
          errors: recordedErrors,
          attempts: attempt,
        };
      }
    }

    // 5. Send errors back to AI provider if retries remain
    if (attempt < MAX_REPAIR_ATTEMPTS && aiRepairHandler) {
      const repairPrompt = buildRepairPrompt(cleaned, zodErrors, attempt);
      try {
        currentRaw = await aiRepairHandler(repairPrompt);
      } catch (callErr: any) {
        recordedErrors.push(`AI repair call error: ${callErr.message}`);
        break;
      }
    }
  }

  return {
    success: false,
    errors: recordedErrors,
    attempts: MAX_REPAIR_ATTEMPTS,
  };
}

/**
 * Heuristically repairs common minor schema omissions (e.g. version=1, dataSources, default layout).
 */
function attemptHeuristicRepair(obj: any): any {
  if (!obj || typeof obj !== 'object') return null;

  const clone = JSON.parse(JSON.stringify(obj));

  if (!clone.version) clone.version = 1;
  if (!clone.store) clone.store = {};
  if (!clone.store.name) clone.store.name = 'SellerHub Store';
  if (!clone.store.slug) clone.store.slug = 'sovereign-store';
  if (!clone.store.currency) clone.store.currency = 'INR';

  if (!clone.theme) clone.theme = {};
  if (!clone.theme.preset) clone.theme.preset = 'midnight-bazaar';
  if (!clone.theme.colors) {
    clone.theme.colors = {
      primary: '#10B981',
      secondary: '#F59E0B',
      background: '#090D16',
      surface: '#0F172A',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#1E293B',
      accent: '#8B5CF6',
    };
  }
  if (!clone.theme.typography) {
    clone.theme.typography = {
      fontHeading: "'Cinzel', serif",
      fontBody: "'Plus Jakarta Sans', sans-serif",
      fontSizeBase: '16px',
      lineHeightBase: '1.6',
    };
  }
  if (!clone.theme.layout) {
    clone.theme.layout = {
      maxWidth: '1280px',
      borderRadius: '12px',
      spacingScale: 'comfortable',
    };
  }

  if (!clone.dataSources) {
    clone.dataSources = {
      products: { endpoint: '/api/products' },
      inventory: { endpoint: '/api/inventory' },
      orders: { endpoint: '/api/orders' },
      logistics: { endpoint: '/api/logistics' },
      settings: { endpoint: '/api/settings' },
    };
  }

  // Ensure sections have valid IDs, props, styles, children, and visibility
  if (Array.isArray(clone.pages)) {
    for (const page of clone.pages) {
      if (!page.layout) page.layout = 'default';
      if (!page.seo) page.seo = { title: page.title || page.name };
      if (Array.isArray(page.sections)) {
        for (const sec of page.sections) {
          if (!sec.id) sec.id = `sec_${Math.random().toString(36).substring(2, 9)}`;
          if (!sec.props) sec.props = {};
          if (!sec.styles) sec.styles = {};
          if (!sec.children) sec.children = [];
          if (!sec.visibility) {
            sec.visibility = { desktop: true, tablet: true, mobile: true, hidden: false };
          }
        }
      }
    }
  }

  return clone;
}
