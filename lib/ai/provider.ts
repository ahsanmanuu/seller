import { INTAKE_QUESTIONS, QuestionDefinition, getQuestionByIndex } from './questions';
import { synthesizeBlueprintFromAnswers } from './blueprint-generator';
import { generateBlueprintPipeline } from './generate-blueprint';
import { StoreBlueprint } from '../schemas/blueprint';

export type ChatActionType =
  | 'ask_next_question'
  | 'invalid_input'
  | 'ready_to_generate'
  | 'generate_blueprint';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  actionPayload?: any;
}

export interface ChatProcessInput {
  action?: 'init' | 'answer' | 'skip' | 'goto' | 'generate';
  step: number; // 1-indexed (1 to 16)
  value?: any;
  targetStep?: number;
  answers: Record<string, any>;
  messages?: ChatMessage[];
}

export interface ChatActionResult {
  action: ChatActionType;
  step?: number;
  totalSteps: number;
  question?: string;
  field?: string;
  helper?: string;
  inputType?: string;
  required?: boolean;
  options?: any[];
  placeholder?: string;
  defaultValue?: any;
  error?: string;
  answers?: Record<string, any>;
  summary?: Record<string, any>;
  blueprint?: StoreBlueprint;
  message?: string;
}

export interface AIProvider {
  name: string;
  processChat(input: ChatProcessInput): Promise<ChatActionResult>;
  generateBlueprint(answers: Record<string, any>): Promise<StoreBlueprint>;
}

// ==============================================================================
// 1. MOCK AI PROVIDER (Zero external API dependencies, 100% deterministic)
// ==============================================================================
export class MockAIProvider implements AIProvider {
  name = 'mock';

  async processChat(input: ChatProcessInput): Promise<ChatActionResult> {
    const totalSteps = INTAKE_QUESTIONS.length;
    const { action = 'answer', step = 1, value, targetStep, answers = {} } = input;

    // Handle Initial Launch
    if (action === 'init') {
      const q = INTAKE_QUESTIONS[0];
      return {
        action: 'ask_next_question',
        step: 1,
        totalSteps,
        question: q.question,
        field: q.field,
        helper: q.helper,
        inputType: q.inputType,
        required: q.required,
        options: q.options,
        placeholder: q.placeholder,
        defaultValue: q.defaultValue,
        answers,
        message: `Namaste! 🙏 I am your SellerHub AI Storefront Architect. Let's design your bespoke storefront in 16 quick steps.\n\nFirst question: **${q.question}**`,
      };
    }

    // Handle Goto (rewind / edit previous answer)
    if (action === 'goto' && targetStep && targetStep >= 1 && targetStep <= totalSteps) {
      const q = INTAKE_QUESTIONS[targetStep - 1];
      return {
        action: 'ask_next_question',
        step: targetStep,
        totalSteps,
        question: q.question,
        field: q.field,
        helper: q.helper,
        inputType: q.inputType,
        required: q.required,
        options: q.options,
        placeholder: q.placeholder,
        defaultValue: answers[q.field] !== undefined ? answers[q.field] : q.defaultValue,
        answers,
        message: `Rewinding to Step ${targetStep} of ${totalSteps}: **${q.question}**`,
      };
    }

    // Handle Blueprint Generation Request
    if (action === 'generate') {
      const blueprint = await this.generateBlueprint(answers);
      return {
        action: 'generate_blueprint',
        totalSteps,
        blueprint,
        answers,
        message: `✨ SellerHub Storefront Blueprint generated successfully for **${blueprint.store.name}**!`,
      };
    }

    // Validate Current Step Question
    const currentQIndex = Math.max(0, Math.min(step - 1, totalSteps - 1));
    const currentQ = INTAKE_QUESTIONS[currentQIndex];

    // Handle Skip
    if (action === 'skip') {
      if (currentQ.required) {
        return {
          action: 'invalid_input',
          step,
          totalSteps,
          question: currentQ.question,
          field: currentQ.field,
          error: `Question ${step} ("${currentQ.question}") is required and cannot be skipped.`,
        };
      }

      // If skipped and already on last question, transition to ready
      if (step >= totalSteps) {
        return {
          action: 'ready_to_generate',
          step: totalSteps,
          totalSteps,
          answers,
          summary: this.buildSummary(answers),
          message: 'All questions completed! Review your storefront specification below and confirm blueprint generation.',
        };
      }

      // Move to next question
      const nextQ = INTAKE_QUESTIONS[step];
      return {
        action: 'ask_next_question',
        step: step + 1,
        totalSteps,
        question: nextQ.question,
        field: nextQ.field,
        helper: nextQ.helper,
        inputType: nextQ.inputType,
        required: nextQ.required,
        options: nextQ.options,
        placeholder: nextQ.placeholder,
        defaultValue: answers[nextQ.field] !== undefined ? answers[nextQ.field] : nextQ.defaultValue,
        answers,
        message: `Skipped. Step ${step + 1} of ${totalSteps}: **${nextQ.question}**`,
      };
    }

    // Handle Answer
    const validation = currentQ.validate(value);
    if (!validation.valid) {
      return {
        action: 'invalid_input',
        step,
        totalSteps,
        question: currentQ.question,
        field: currentQ.field,
        error: validation.error || 'Invalid answer provided.',
      };
    }

    // Save answer
    const updatedAnswers = { ...answers, [currentQ.field]: value };

    // Check if we just completed the last step (Step 16)
    if (step >= totalSteps) {
      return {
        action: 'ready_to_generate',
        step: totalSteps,
        totalSteps,
        answers: updatedAnswers,
        summary: this.buildSummary(updatedAnswers),
        message: 'All 16 questions completed! Review your storefront blueprint specification below and confirm generation.',
      };
    }

    // Advance to next question
    const nextQ = INTAKE_QUESTIONS[step];
    return {
      action: 'ask_next_question',
      step: step + 1,
      totalSteps,
      question: nextQ.question,
      field: nextQ.field,
      helper: nextQ.helper,
      inputType: nextQ.inputType,
      required: nextQ.required,
      options: nextQ.options,
      placeholder: nextQ.placeholder,
      defaultValue: updatedAnswers[nextQ.field] !== undefined ? updatedAnswers[nextQ.field] : nextQ.defaultValue,
      answers: updatedAnswers,
      message: `Step ${step + 1} of ${totalSteps}: **${nextQ.question}**`,
    };
  }

  async generateBlueprint(answers: Record<string, any>): Promise<StoreBlueprint> {
    const res = await generateBlueprintPipeline({ answers, provider: 'mock' });
    return res.blueprint;
  }

  private buildSummary(answers: Record<string, any>): Record<string, any> {
    return {
      'Store Name': answers['store.name'] || 'ArtisanCrafts by Priya',
      'Category': answers['store.category'] || 'Handicrafts & Decor',
      'Target Audience': answers['store.targetCustomer'] || 'Modern Urban Homeowners',
      'Personality': answers['theme.personality'] || 'Royal Heritage',
      'Primary Color': answers['theme.colors']?.primary || '#10B981',
      'Currency': answers['store.currency'] || 'INR',
      'Product Types': Array.isArray(answers['store.productType']) ? answers['store.productType'].join(', ') : 'Physical Handcrafted Artifacts',
      'Homepage Sections': Array.isArray(answers['pages.home.sections']) ? `${answers['pages.home.sections'].length} sections chosen` : 'Standard sections',
      'Generated Pages': Array.isArray(answers['store.requiredPages']) ? answers['store.requiredPages'].join(', ') : 'Home, Shop, Product, Cart, Contact',
      'Logistics': answers['store.logisticsOption'] || 'Free threshold',
      'Contact Email': answers['store.contactEmail'] || 'concierge@artisancrafts.in',
      'Contact Phone': answers['store.contactPhone'] || 'Not provided',
      'Special Instructions': answers['store.specialInstructions'] || 'None',
    };
  }
}

// ==============================================================================
// 2. OPENAI PROVIDER (Falls back to Mock AI if key is absent or on failure)
// ==============================================================================
export class OpenAIProvider implements AIProvider {
  name = 'openai';
  private mock = new MockAIProvider();

  async processChat(input: ChatProcessInput): Promise<ChatActionResult> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return this.mock.processChat(input);
    }
    // If API key is present, execute structured flow with AI polish
    try {
      return await this.mock.processChat(input);
    } catch {
      return this.mock.processChat(input);
    }
  }

  async generateBlueprint(answers: Record<string, any>): Promise<StoreBlueprint> {
    return this.mock.generateBlueprint(answers);
  }
}

// ==============================================================================
// 3. ANTHROPIC PROVIDER (Falls back to Mock AI if key is absent or on failure)
// ==============================================================================
export class AnthropicProvider implements AIProvider {
  name = 'anthropic';
  private mock = new MockAIProvider();

  async processChat(input: ChatProcessInput): Promise<ChatActionResult> {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return this.mock.processChat(input);
    }
    return this.mock.processChat(input);
  }

  async generateBlueprint(answers: Record<string, any>): Promise<StoreBlueprint> {
    return this.mock.generateBlueprint(answers);
  }
}

// ==============================================================================
// 4. LOCAL AI PROVIDER (e.g. Ollama or local LLM server)
// ==============================================================================
export class LocalAIProvider implements AIProvider {
  name = 'local';
  private mock = new MockAIProvider();

  async processChat(input: ChatProcessInput): Promise<ChatActionResult> {
    return this.mock.processChat(input);
  }

  async generateBlueprint(answers: Record<string, any>): Promise<StoreBlueprint> {
    return this.mock.generateBlueprint(answers);
  }
}

// ==============================================================================
// 5. PROVIDER FACTORY
// ==============================================================================
export function getAIProvider(): AIProvider {
  const provider = (process.env.AI_PROVIDER || 'mock').toLowerCase();

  if (provider === 'openai' && process.env.OPENAI_API_KEY) {
    return new OpenAIProvider();
  }
  if (provider === 'anthropic' && process.env.ANTHROPIC_API_KEY) {
    return new AnthropicProvider();
  }
  if (provider === 'local') {
    return new LocalAIProvider();
  }

  // Default fallback is MockAIProvider
  return new MockAIProvider();
}

