import { describe, it, expect, beforeEach } from 'vitest';
import { INTAKE_QUESTIONS, getQuestionByIndex, getQuestionById, getTotalQuestions } from '../lib/ai/questions';
import { MockAIProvider, getAIProvider } from '../lib/ai/provider';
import { synthesizeBlueprintFromAnswers } from '../lib/ai/blueprint-generator';
import { StoreBlueprintSchema } from '../lib/schemas/blueprint';

describe('Phase 4: AI Chat Intake & Question Engine', () => {
  it('should define exactly 16 sequential intake questions', () => {
    expect(getTotalQuestions()).toBe(16);
    expect(INTAKE_QUESTIONS).toHaveLength(16);

    // Verify all IDs are sequential 1..16
    INTAKE_QUESTIONS.forEach((q, idx) => {
      expect(q.id).toBe(idx + 1);
      expect(q.field).toBeTruthy();
      expect(q.question).toBeTruthy();
      expect(typeof q.validate).toBe('function');
    });
  });

  it('should correctly identify required vs optional questions', () => {
    const requiredQuestions = INTAKE_QUESTIONS.filter((q) => q.required);
    const optionalQuestions = INTAKE_QUESTIONS.filter((q) => !q.required);

    expect(requiredQuestions.length).toBe(12);
    expect(optionalQuestions.length).toBe(4);

    // Optional questions should be: Announcement (11), Contact Phone (14), Social Links (15), Special Instructions (16)
    const optionalIds = optionalQuestions.map((q) => q.id);
    expect(optionalIds).toEqual([11, 14, 15, 16]);
  });

  it('should validate required fields and reject invalid values', () => {
    // Step 1: Store Name
    const q1 = getQuestionById(1)!;
    expect(q1.validate('').valid).toBe(false);
    expect(q1.validate('A').valid).toBe(false);
    expect(q1.validate('ArtisanCrafts by Priya').valid).toBe(true);

    // Step 13: Contact Email
    const q13 = getQuestionById(13)!;
    expect(q13.validate('invalid-email').valid).toBe(false);
    expect(q13.validate('priya@artisancrafts.in').valid).toBe(true);

    // Step 8: Product Type (multi-select)
    const q8 = getQuestionById(8)!;
    expect(q8.validate([]).valid).toBe(false);
    expect(q8.validate(['physical-craft']).valid).toBe(true);
  });

  it('should allow optional questions to pass validation or be empty', () => {
    const q11 = getQuestionById(11)!; // announcement message
    expect(q11.validate('').valid).toBe(true);

    const q15 = getQuestionById(15)!; // social links
    expect(q15.validate('').valid).toBe(true);

    const q16 = getQuestionById(16)!; // special instructions
    expect(q16.validate('').valid).toBe(true);
  });
});

describe('Phase 4: AI Provider Adapter', () => {
  let provider: MockAIProvider;

  beforeEach(() => {
    provider = new MockAIProvider();
  });

  it('should default to MockAIProvider when no API key exists', () => {
    const activeProvider = getAIProvider();
    expect(activeProvider).toBeDefined();
    expect(activeProvider.name).toBe('mock');
  });

  it('should initialize chat and return question 1', async () => {
    const res = await provider.processChat({
      action: 'init',
      step: 1,
      answers: {},
    });

    expect(res.action).toBe('ask_next_question');
    expect(res.step).toBe(1);
    expect(res.totalSteps).toBe(16);
    expect(res.field).toBe('store.name');
    expect(res.question).toBe('What is your store name?');
  });

  it('should progress one-by-one upon valid answers', async () => {
    // Step 1: Answer Store Name
    const res1 = await provider.processChat({
      action: 'answer',
      step: 1,
      value: 'Sovereign Handicrafts',
      answers: {},
    });

    expect(res1.action).toBe('ask_next_question');
    expect(res1.step).toBe(2);
    expect(res1.field).toBe('store.category');
    expect(res1.answers?.['store.name']).toBe('Sovereign Handicrafts');

    // Step 2: Answer Category
    const res2 = await provider.processChat({
      action: 'answer',
      step: 2,
      value: 'Handicrafts & Decor',
      answers: res1.answers || {},
    });

    expect(res2.action).toBe('ask_next_question');
    expect(res2.step).toBe(3);
    expect(res2.field).toBe('store.targetCustomer');
  });

  it('should reject invalid input and keep user on the same step', async () => {
    const res = await provider.processChat({
      action: 'answer',
      step: 1,
      value: ' ', // Invalid: empty string
      answers: {},
    });

    expect(res.action).toBe('invalid_input');
    expect(res.step).toBe(1);
    expect(res.error).toBeDefined();
  });

  it('should prevent skipping a required question', async () => {
    const res = await provider.processChat({
      action: 'skip',
      step: 1, // Store name is required
      answers: {},
    });

    expect(res.action).toBe('invalid_input');
    expect(res.error).toContain('required and cannot be skipped');
  });

  it('should allow skipping optional questions (e.g. step 11)', async () => {
    const res = await provider.processChat({
      action: 'skip',
      step: 11, // Announcement is optional
      answers: { 'store.name': 'ArtisanCrafts' },
    });

    expect(res.action).toBe('ask_next_question');
    expect(res.step).toBe(12);
  });

  it('should support rewinding (goto) to a previous step without losing answers', async () => {
    const currentAnswers = {
      'store.name': 'ArtisanCrafts by Priya',
      'store.category': 'Handicrafts & Decor',
    };

    const res = await provider.processChat({
      action: 'goto',
      step: 3,
      targetStep: 1,
      answers: currentAnswers,
    });

    expect(res.action).toBe('ask_next_question');
    expect(res.step).toBe(1);
    expect(res.field).toBe('store.name');
    expect(res.defaultValue).toBe('ArtisanCrafts by Priya');
  });

  it('should trigger ready_to_generate when answering the final question 16', async () => {
    const answersBefore16: Record<string, any> = {
      'store.name': 'Heritage Crafts',
      'store.category': 'Handicrafts & Decor',
      'store.targetCustomer': 'Modern Urban Homeowners',
      'theme.personality': 'royal-heritage',
      'theme.colors': {
        primary: '#10B981',
        secondary: '#F59E0B',
        background: '#090D16',
        surface: '#0F172A',
        text: '#F8FAFC',
        muted: '#94A3B8',
        border: '#1E293B',
        accent: '#8B5CF6',
      },
      'store.logo': 'monogram',
      'store.currency': 'INR',
      'store.productType': ['physical-craft'],
      'pages.home.sections': ['announcement-bar', 'hero', 'product-grid'],
      'store.requiredPages': ['home', 'shop', 'product', 'cart', 'contact'],
      'store.announcementMessage': 'Special Festival Offer!',
      'store.logisticsOption': 'free_threshold',
      'store.contactEmail': 'support@heritagecrafts.in',
      'store.contactPhone': '+91 98765 43210',
      'store.socialLinks': 'instagram.com/heritagecrafts',
    };

    const res = await provider.processChat({
      action: 'answer',
      step: 16,
      value: 'Include dark royal theme with golden accents',
      answers: answersBefore16,
    });

    expect(res.action).toBe('ready_to_generate');
    expect(res.answers?.['store.specialInstructions']).toBe('Include dark royal theme with golden accents');
    expect(res.summary).toBeDefined();
    expect(res.summary?.['Store Name']).toBe('Heritage Crafts');
  });

  it('should synthesize a fully compliant StoreBlueprint matching answers', async () => {
    const sampleAnswers = {
      'store.name': 'Kashmir Royale Handlooms',
      'store.category': 'Apparel & Ethnic Fashion',
      'store.targetCustomer': 'Global NRI Diaspora',
      'theme.personality': 'royal-heritage',
      'theme.colors': {
        primary: '#E11D48',
        secondary: '#D97706',
        background: '#1A0B0E',
        surface: '#2B1217',
        text: '#FFFBEB',
        muted: '#A8A29E',
        border: '#3F1820',
        accent: '#F59E0B',
      },
      'store.currency': 'USD',
      'store.requiredPages': ['home', 'shop', 'product', 'contact'],
      'store.contactEmail': 'concierge@kashmirroyale.com',
      'store.announcementMessage': 'Global Air Shipping with Free Insurance on Pashminas',
    };

    const blueprint = await provider.generateBlueprint(sampleAnswers);

    // Validate with Zod
    const validated = StoreBlueprintSchema.safeParse(blueprint);
    expect(validated.success).toBe(true);

    // Verify user customization applied
    expect(blueprint.store.name).toBe('Kashmir Royale Handlooms');
    expect(blueprint.store.currency).toBe('USD');
    expect(blueprint.store.contactEmail).toBe('concierge@kashmirroyale.com');
    expect(blueprint.theme.colors.primary).toBe('#E11D48');
    expect(blueprint.theme.colors.background).toBe('#1A0B0E');

    // Verify generated pages
    const pageIds = blueprint.pages.map((p) => p.id);
    expect(pageIds).toContain('page_home');
    expect(pageIds).toContain('page_shop');
    expect(pageIds).toContain('page_cart');
  });
});

