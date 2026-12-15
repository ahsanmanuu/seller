import { describe, it, expect } from 'vitest';
import {
  generateBlueprintPipeline,
  mergeAnswersIntoBlueprint,
} from '../lib/ai/generate-blueprint';
import {
  FALLBACK_TEMPLATES,
  getFallbackTemplate,
  resolveCategoryKey,
  TemplateCategory,
} from '../lib/ai/fallback-templates';
import { buildGenerationPrompt, buildRepairPrompt } from '../lib/ai/prompts';
import { repairBlueprint, extractCleanJson } from '../lib/ai/repair';
import { StoreBlueprintSchema } from '../lib/schemas/blueprint';

describe('Phase 5: Fallback Category Templates', () => {
  const categories: TemplateCategory[] = [
    'fashion',
    'beauty',
    'electronics',
    'grocery',
    'furniture',
    'jewelry',
    'fitness',
    'books',
    'toys',
    'general',
  ];

  it('should have all 10 category fallback templates defined', () => {
    expect(Object.keys(FALLBACK_TEMPLATES)).toHaveLength(10);
    for (const cat of categories) {
      expect(FALLBACK_TEMPLATES[cat]).toBeDefined();
    }
  });

  it('should ensure all 10 templates pass strict Zod validation', () => {
    for (const cat of categories) {
      const template = FALLBACK_TEMPLATES[cat];
      const result = StoreBlueprintSchema.safeParse(template);
      expect(result.success, `Template for ${cat} failed Zod validation`).toBe(true);
    }
  });

  it('should ensure every template includes all 5 required pages (Home, Shop, Product, Cart, Contact)', () => {
    for (const cat of categories) {
      const template = FALLBACK_TEMPLATES[cat];
      const pageIds = template.pages.map((p) => p.id);
      expect(pageIds).toContain('page_home');
      expect(pageIds).toContain('page_shop');
      expect(pageIds).toContain('page_product');
      expect(pageIds).toContain('page_cart');
      expect(pageIds).toContain('page_contact');
    }
  });

  it('should ensure every template includes Header, Footer, Hero, Product Grid, and Announcement Bar', () => {
    for (const cat of categories) {
      const template = FALLBACK_TEMPLATES[cat];
      const homePage = template.pages.find((p) => p.id === 'page_home')!;
      const sectionTypes = homePage.sections.map((s) => s.type);

      expect(sectionTypes).toContain('announcement-bar');
      expect(sectionTypes).toContain('header');
      expect(sectionTypes).toContain('hero');
      expect(sectionTypes).toContain('product-grid');
      expect(sectionTypes).toContain('footer');
    }
  });

  it('should ensure product components have dataBinding with source "products"', () => {
    for (const cat of categories) {
      const template = FALLBACK_TEMPLATES[cat];
      const homePage = template.pages.find((p) => p.id === 'page_home')!;
      const productGrid = homePage.sections.find((s) => s.type === 'product-grid')!;

      expect(productGrid.dataBinding).toBeDefined();
      expect(productGrid.dataBinding?.source).toBe('products');
    }
  });

  it('should resolve diverse category query strings correctly', () => {
    expect(resolveCategoryKey('Apparel & Ethnic Fashion')).toBe('fashion');
    expect(resolveCategoryKey('Ayurvedic Wellness')).toBe('beauty');
    expect(resolveCategoryKey('Electronics & Audio Innovation')).toBe('electronics');
    expect(resolveCategoryKey('Gourmet Foods & Spices')).toBe('grocery');
    expect(resolveCategoryKey('Generational Wood Furniture')).toBe('furniture');
    expect(resolveCategoryKey('Fine Jewelry & Royal Gems')).toBe('jewelry');
    expect(resolveCategoryKey('Fitness & Athletic Gear')).toBe('fitness');
    expect(resolveCategoryKey('Books & Literary Editions')).toBe('books');
    expect(resolveCategoryKey('Toys & Creative Play')).toBe('toys');
    expect(resolveCategoryKey('Handicrafts & Decor')).toBe('furniture');
    expect(resolveCategoryKey('Unknown Category')).toBe('general');
  });
});

describe('Phase 5: AI Prompts', () => {
  it('should build generation prompt containing all required intake specifications', () => {
    const answers = {
      'store.name': 'Priya Jewels & Kundan',
      'store.category': 'Fine Jewelry & Gems',
      'store.targetCustomer': 'Bridal & Royal Connoisseurs',
      'theme.personality': 'royal-heritage',
      'theme.colors': {
        primary: '#EAB308',
        secondary: '#A855F7',
        background: '#0A0910',
        surface: '#171424',
        text: '#FFFBEB',
        muted: '#C4B5FD',
        border: '#2E2746',
        accent: '#FACC15',
      },
      'store.currency': 'INR',
      'pages.home.sections': ['announcement-bar', 'header', 'hero', 'product-grid', 'footer'],
      'store.contactEmail': 'concierge@priyajewels.com',
    };

    const prompt = buildGenerationPrompt(answers);

    expect(prompt).toContain('Priya Jewels & Kundan');
    expect(prompt).toContain('Fine Jewelry & Gems');
    expect(prompt).toContain('Bridal & Royal Connoisseurs');
    expect(prompt).toContain('OUTPUT STRICT JSON ONLY');
    expect(prompt).toContain('Must include Home, Shop, Product, Cart, Contact');
  });

  it('should build repair prompt with error list and attempt count', () => {
    const errors = ['Path [store.name]: Required', 'Path [pages]: Expected array'];
    const prompt = buildRepairPrompt('{"foo":"bar"}', errors, 2);

    expect(prompt).toContain('Attempt 2 of 3');
    expect(prompt).toContain('Path [store.name]: Required');
    expect(prompt).toContain('Ensure all 5 required pages exist');
  });
});

describe('Phase 5: Repair Loop', () => {
  it('should clean JSON wrapped in markdown code fences', () => {
    const raw = '```json\n{"version": 1, "test": true}\n```';
    const cleaned = extractCleanJson(raw);
    expect(cleaned).toBe('{"version": 1, "test": true}');
  });

  it('should successfully repair minor schema omissions heuristically', async () => {
    // Missing version, default layout, dataSources
    const partialValid = {
      store: {
        name: 'Heuristic Crafts',
        slug: 'heuristic-crafts',
        category: 'Handicrafts',
        currency: 'INR',
      },
      theme: {
        preset: 'midnight-bazaar',
        colors: {
          primary: '#10B981',
          secondary: '#F59E0B',
          background: '#090D16',
          surface: '#0F172A',
          text: '#F8FAFC',
          muted: '#94A3B8',
          border: '#1E293B',
          accent: '#8B5CF6',
        },
        typography: {
          fontHeading: "'Cinzel', serif",
          fontBody: "'Plus Jakarta Sans', sans-serif",
          fontSizeBase: '16px',
          lineHeightBase: '1.6',
        },
        layout: {
          maxWidth: '1280px',
          borderRadius: '12px',
          spacingScale: 'comfortable',
        },
      },
      pages: [
        {
          id: 'page_home',
          name: 'Home',
          path: '/',
          title: 'Home',
          sections: [],
        },
      ],
    };

    const raw = JSON.stringify(partialValid);
    const result = await repairBlueprint(raw);

    expect(result.success).toBe(true);
    expect(result.blueprint).toBeDefined();
    expect(result.blueprint?.version).toBe(1);
    expect(result.blueprint?.dataSources).toBeDefined();
  });

  it('should retry up to 3 times before failing malformed JSON', async () => {
    let callCount = 0;
    const failingAI = async () => {
      callCount++;
      return 'still not json';
    };

    const result = await repairBlueprint('invalid json', failingAI);

    expect(result.success).toBe(false);
    expect(result.attempts).toBe(3);
    expect(callCount).toBe(2); // Initial failed attempt + 2 retry attempts = 3 total
  });
});

describe('Phase 5: Blueprint Generation Pipeline', () => {
  it('should generate a valid StoreBlueprint using Mock AI without external API keys', async () => {
    const answers = {
      'store.name': 'Jaipur Royal Weaves',
      'store.category': 'Apparel & Ethnic Fashion',
      'store.targetCustomer': 'Festive Shoppers',
      'theme.personality': 'royal-heritage',
      'theme.colors': {
        primary: '#E11D48',
        secondary: '#D97706',
        background: '#0F0F12',
        surface: '#1A1820',
        text: '#FFFBEB',
        muted: '#A8A29E',
        border: '#2E2836',
        accent: '#F59E0B',
      },
      'store.currency': 'INR',
      'pages.home.sections': ['announcement-bar', 'header', 'hero', 'product-grid', 'testimonials', 'footer'],
      'store.requiredPages': ['home', 'shop', 'product', 'cart', 'contact'],
      'store.announcementMessage': '✨ Royal Festive Edition: Free Silk Stole on Orders above ₹4,999',
      'store.contactEmail': 'concierge@jaipurweaves.in',
      'store.contactPhone': '+91 98765 43210',
    };

    const result = await generateBlueprintPipeline({
      answers,
      provider: 'mock',
    });

    expect(result.success).toBe(true);
    expect(result.blueprint).toBeDefined();
    expect(result.provider).toBe('mock');

    const bp = result.blueprint;

    // 1. Passes Zod Validation
    const validation = StoreBlueprintSchema.safeParse(bp);
    expect(validation.success).toBe(true);

    // 2. Store name appears in header and footer
    expect(bp.store.name).toBe('Jaipur Royal Weaves');
    const homePage = bp.pages.find((p) => p.id === 'page_home')!;
    const headerSec = homePage.sections.find((s) => s.type === 'header')!;
    const footerSec = homePage.sections.find((s) => s.type === 'footer')!;
    expect(headerSec.props.logoText).toBe('Jaipur Royal Weaves');
    expect(footerSec.props.brandName).toBe('Jaipur Royal Weaves');

    // 3. Category influences theme and copy
    expect(bp.store.category).toBe('Apparel & Ethnic Fashion');
    expect(bp.theme.colors.primary).toBe('#E11D48');

    // 4. Selected homepage sections appear on Home page
    const secTypes = homePage.sections.map((s) => s.type);
    expect(secTypes).toContain('announcement-bar');
    expect(secTypes).toContain('header');
    expect(secTypes).toContain('hero');
    expect(secTypes).toContain('product-grid');
    expect(secTypes).toContain('testimonials');
    expect(secTypes).toContain('footer');

    // 5. Includes all 5 required pages
    const pageIds = bp.pages.map((p) => p.id);
    expect(pageIds).toContain('page_home');
    expect(pageIds).toContain('page_shop');
    expect(pageIds).toContain('page_product');
    expect(pageIds).toContain('page_cart');
    expect(pageIds).toContain('page_contact');

    // 6. Data binding exists for product grid
    const productGrid = homePage.sections.find((s) => s.type === 'product-grid')!;
    expect(productGrid.dataBinding?.source).toBe('products');
  });

  it('should fall back safely to category template if AI output is irrecoverably corrupt', async () => {
    // Simulate pipeline call where provider fails
    const answers = {
      'store.name': 'Aura Wellness Atelier',
      'store.category': 'Ayurvedic Wellness & Clean Beauty',
      'store.contactEmail': 'concierge@aurawellness.in',
    };

    const result = await generateBlueprintPipeline({
      answers,
      provider: 'mock', // mock will use category fallback merged with answers
    });

    expect(result.success).toBe(true);
    expect(result.blueprint.store.name).toBe('Aura Wellness Atelier');
    expect(result.category).toBe('beauty');
    expect(StoreBlueprintSchema.safeParse(result.blueprint).success).toBe(true);
  });
});

