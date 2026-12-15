import { describe, it, expect, beforeEach } from 'vitest';
import { StoreBlueprintSchema, StoreBlueprint, ComponentNode } from '../../lib/schemas/blueprint';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';
import { useBuilderStore } from '../../stores/builder-store';
import { repairBlueprintJson } from '../../lib/ai/repair';
import { getFallbackTemplate } from '../../lib/ai/fallback-templates';
import {
  resolveDataBinding,
  bindHeader,
  bindFooter,
  bindAnnouncementBar,
  bindStockBadge,
} from '../../lib/data/binding';
import { generateStoreCss } from '../../lib/generator/css';
import { generateStoreJs } from '../../lib/generator/js';
import { generateThemeCssVariables } from '../../lib/theme/inheritance';

describe('Phase 15: Unit Test Suite', () => {
  beforeEach(() => {
    // Reset builder store to pristine sample state before each test
    useBuilderStore.getState().resetToSample();
  });

  // ============================================================================
  // 1. Blueprint Schema Validation
  // ============================================================================
  describe('1. Blueprint Schema Validation', () => {
    it('should validate a complete, well-formed StoreBlueprint schema successfully', () => {
      const result = StoreBlueprintSchema.safeParse(sampleStoreBlueprint);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.store.name).toBe('ArtisanCrafts by Priya');
        expect(result.data.pages.length).toBeGreaterThanOrEqual(1);
        expect(result.data.theme.colors.primary).toBeDefined();
      }
    });

    it('should reject blueprint if required store metadata is missing', () => {
      const invalid = {
        ...sampleStoreBlueprint,
        store: { ...sampleStoreBlueprint.store, name: '' },
      };
      const result = StoreBlueprintSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject blueprint if pages array is empty or missing', () => {
      const invalid = {
        ...sampleStoreBlueprint,
        pages: [],
      };
      const result = StoreBlueprintSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  // ============================================================================
  // 2. Editor State Updates
  // ============================================================================
  describe('2. State Updates in Editor Store', () => {
    it('should update selectedComponentId and open right panel in store', () => {
      const store = useBuilderStore.getState();
      expect(store.selectedComponentId).toBeNull();

      store.selectComponent('sec_home_hero');
      expect(useBuilderStore.getState().selectedComponentId).toBe('sec_home_hero');
    });

    it('should update component props and automatically flag dirty state', () => {
      const store = useBuilderStore.getState();
      expect(store.dirty).toBe(false);

      store.updateComponentProps('page_home', 'sec_home_hero', {
        title: 'New Sovereign Royal Crown',
      });

      const updatedStore = useBuilderStore.getState();
      expect(updatedStore.dirty).toBe(true);

      const hero = updatedStore.blueprint.pages[0].sections.find((s) => s.id === 'sec_home_hero');
      expect(hero?.props.title).toBe('New Sovereign Royal Crown');
    });

    it('should update component styles seamlessly', () => {
      const store = useBuilderStore.getState();
      store.updateComponentStyles('page_home', 'sec_home_hero', {
        backgroundColor: '#1E293B',
        padding: '100px 32px',
      });

      const hero = useBuilderStore.getState().blueprint.pages[0].sections.find((s) => s.id === 'sec_home_hero');
      expect(hero?.styles.backgroundColor).toBe('#1E293B');
      expect(hero?.styles.padding).toBe('100px 32px');
    });

    it('should switch active pages properly', () => {
      const store = useBuilderStore.getState();
      const shopPage = store.blueprint.pages.find((p) => p.id === 'page_shop');
      expect(shopPage).toBeDefined();

      if (shopPage) {
        store.setCurrentPageId(shopPage.id);
        expect(useBuilderStore.getState().currentPageId).toBe(shopPage.id);
      }
    });
  });

  // ============================================================================
  // 3. AI Validation & Repair
  // ============================================================================
  describe('3. AI Validation & Repair Loop', () => {
    it('should repair raw AI text with markdown fences and trailing commas into valid JSON', () => {
      const rawAiOutput = `
\`\`\`json
{
  "store": {
    "name": "Kashmir Pashmina Heritage",
    "slug": "kashmir-pashmina",
    "category": "Fashion",
  },
}
\`\`\`
      `;

      const parsed = repairBlueprintJson(rawAiOutput);
      expect(parsed).toBeDefined();
      expect(parsed.store.name).toBe('Kashmir Pashmina Heritage');
      expect(parsed.store.category).toBe('Fashion');
    });

    it('should provide complete fallback category template when AI generation fails', () => {
      const fallback = getFallbackTemplate('jewelry');
      expect(fallback).toBeDefined();
      expect(fallback.store.category?.toLowerCase()).toContain('jewelry');
      expect(fallback.theme.colors.primary).toBeDefined();
      expect(fallback.pages.length).toBeGreaterThan(0);

      const validation = StoreBlueprintSchema.safeParse(fallback);
      expect(validation.success).toBe(true);
    });
  });

  // ============================================================================
  // 4. Data Binding Mapper
  // ============================================================================
  describe('4. Data Binding Mapper', () => {
    it('should resolve data binding slot paths accurately', () => {
      const context = {
        settings: { storeName: 'Royal Moradabad Brassware', currency: 'INR' },
        logistics: [{ name: 'Express Air', price: 0, freeAbove: 199900 }],
      };

      const boundStoreName = resolveDataBinding('settings.storeName', context);
      expect(boundStoreName).toBe('Royal Moradabad Brassware');

      const freeAbove = resolveDataBinding('logistics[0].freeAbove', context);
      expect(freeAbove).toBe(199900);
    });

    it('should map header data binding from store settings', () => {
      const settings = {
        storeName: 'Jaipur Blue Pottery Atelier',
        logoUrl: 'https://example.com/logo.svg',
      };
      const headerBound = bindHeader(settings);
      expect(headerBound.storeName).toBe('Jaipur Blue Pottery Atelier');
      expect(headerBound.logoUrl).toBe('https://example.com/logo.svg');
    });

    it('should map announcement bar message from logistics thresholds', () => {
      const settings = { storeName: 'Artisan', announcementMessage: 'Special Diwali Showcase' } as any;
      const logistics = [{ name: 'BlueDart Express', freeAbove: 249900 }] as any;

      const banner = bindAnnouncementBar(settings, logistics);
      expect(banner.message).toContain('Special Diwali Showcase');
    });

    it('should map stock badge colors and text accurately', () => {
      const featuredBadge = bindStockBadge('in_stock', true);
      expect(featuredBadge?.text).toBe('Featured Masterwork');
      expect(featuredBadge?.variant).toBe('royal');

      const lowStock = bindStockBadge('low_stock');
      expect(lowStock?.text).toBe('Low Stock');
      expect(lowStock?.variant).toBe('warning');

      const outOfStock = bindStockBadge('out_of_stock');
      expect(outOfStock?.text).toBe('Sold Out');
      expect(outOfStock?.variant).toBe('danger');
    });
  });

  // ============================================================================
  // 5. Publisher File Generation
  // ============================================================================
  describe('5. Publisher File Generation', () => {
    it('should generate standalone CSS containing theme variables and reset styles', () => {
      const css = generateStoreCss(sampleStoreBlueprint.theme);
      expect(css).toContain(':root {');
      expect(css).toContain('--color-primary:');
      expect(css).toContain('--font-body:');
      expect(css).toContain('.sovereign-header');
      expect(css).toContain('.sovereign-footer');
    });

    it('should generate standalone JavaScript runtime without builder references', () => {
      const js = generateStoreJs();
      expect(js).toContain('window.SovereignCart = Cart;');
      expect(js).toContain('initMobileMenu');
      expect(js).toContain('initCarousels');
      expect(js).toContain('initFaqAccordions');
      expect(js).not.toContain('useBuilderStore');
    });
  });

  // ============================================================================
  // 6. Component ID Uniqueness
  // ============================================================================
  describe('6. Component ID Uniqueness', () => {
    it('should verify all component IDs across all pages and sections are strictly unique', () => {
      const seenIds = new Set<string>();
      const duplicateIds: string[] = [];

      function traverse(node: ComponentNode) {
        if (seenIds.has(node.id)) {
          duplicateIds.push(node.id);
        } else {
          seenIds.add(node.id);
        }
        if (node.children) {
          node.children.forEach(traverse);
        }
      }

      sampleStoreBlueprint.pages.forEach((page) => {
        page.sections.forEach(traverse);
      });

      expect(duplicateIds).toEqual([]);
      expect(seenIds.size).toBeGreaterThan(5);
    });
  });

  // ============================================================================
  // 7. Undo / Redo Mechanism
  // ============================================================================
  describe('7. Undo / Redo Mechanism', () => {
    it('should restore previous state on undo and restore future state on redo', () => {
      const store = useBuilderStore.getState();

      const getHero = () =>
        useBuilderStore
          .getState()
          .blueprint.pages[0].sections.find((s) => s.id === 'sec_home_hero');

      const initialTitle = getHero()?.props.title;

      // 1. Make first edit
      store.updateComponentProps('page_home', 'sec_home_hero', { title: 'First Edit Title' });
      expect(getHero()?.props.title).toBe('First Edit Title');

      // 2. Make second edit
      store.updateComponentProps('page_home', 'sec_home_hero', { title: 'Second Edit Title' });
      expect(getHero()?.props.title).toBe('Second Edit Title');

      // 3. Undo second edit -> should revert to 'First Edit Title'
      store.undo();
      expect(getHero()?.props.title).toBe('First Edit Title');

      // 4. Undo first edit -> should revert to initialTitle
      store.undo();
      expect(getHero()?.props.title).toBe(initialTitle);

      // 5. Redo -> should restore 'First Edit Title'
      store.redo();
      expect(getHero()?.props.title).toBe('First Edit Title');
    });
  });

  // ============================================================================
  // 8. Style Override Inheritance
  // ============================================================================
  describe('8. Style Override Inheritance', () => {
    it('should compute theme CSS variables and allow page-level style overrides', () => {
      const theme = sampleStoreBlueprint.theme;
      const homePage = sampleStoreBlueprint.pages[0];

      // Page with custom background override
      const customPage = {
        ...homePage,
        backgroundColor: '#05070D',
      };

      const vars = generateThemeCssVariables(theme, customPage) as Record<string, string>;

      expect(vars['--color-primary']).toBe(theme.colors.primary);
      // Page-level override overrides theme background
      expect(vars['--color-background']).toBe(customPage.backgroundColor);
      expect(vars['--radius-button']).toBeDefined();
    });
  });
});

