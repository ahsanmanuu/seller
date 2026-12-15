import { describe, it, expect, beforeEach } from 'vitest';
import {
  BOOTSTRAP_CATALOG,
  BOOTSTRAP_CATEGORIES,
  BootstrapElementTemplate,
} from '@/lib/data/bootstrap-catalog';
import { getComponentDefinition, COMPONENT_REGISTRY } from '@/components/registry';
import { COMPONENT_CATEGORY_MAP } from '@/lib/schemas/nesting-rules';
import {
  getCustomHtmlComponents,
  saveCustomHtmlComponent,
  deleteCustomHtmlComponent,
} from '@/lib/data/custom-components';

describe('Bootstrap 6.0 & HTML Elements Studio Palette', () => {
  describe('1. Bootstrap Catalog Integrity', () => {
    it('should have a rich collection of standard Bootstrap HTML elements', () => {
      expect(BOOTSTRAP_CATALOG.length).toBeGreaterThanOrEqual(18);
    });

    it('should cover all official categories (buttons, forms, navigation, cards, feedback, tables)', () => {
      const categoriesInCatalog = new Set(BOOTSTRAP_CATALOG.map((item) => item.category));
      expect(categoriesInCatalog.has('buttons')).toBe(true);
      expect(categoriesInCatalog.has('forms')).toBe(true);
      expect(categoriesInCatalog.has('navigation')).toBe(true);
      expect(categoriesInCatalog.has('cards')).toBe(true);
      expect(categoriesInCatalog.has('feedback')).toBe(true);
      expect(categoriesInCatalog.has('tables')).toBe(true);
    });

    it('should validate every template has required fields and valid HTML markup', () => {
      BOOTSTRAP_CATALOG.forEach((item: BootstrapElementTemplate) => {
        expect(item.id).toBeTruthy();
        expect(item.name).toBeTruthy();
        expect(item.category).toBeTruthy();
        expect(item.htmlMarkup).toBeTruthy();
        expect(item.icon).toBeTruthy();
        expect(Array.isArray(item.tags)).toBe(true);
        expect(item.tags.length).toBeGreaterThan(0);
        // HTML must contain tags
        expect(item.htmlMarkup).toMatch(/<[a-z0-9-]+/i);
      });
    });

    it('should include key components specified by user: navbar, form, button, card, modal, accordion', () => {
      const ids = BOOTSTRAP_CATALOG.map((b) => b.id);
      expect(ids).toContain('bs-btn-primary');
      expect(ids).toContain('bs-floating-input');
      expect(ids).toContain('bs-validated-form');
      expect(ids).toContain('bs-navbar-responsive');
      expect(ids).toContain('bs-card-product');
      expect(ids).toContain('bs-accordion-faq');
      expect(ids).toContain('bs-modal-dialog');
      expect(ids).toContain('bs-table-responsive');
    });
  });

  describe('2. Component Registry & Nesting Rules Integration', () => {
    it('should register "bootstrap-element" in the global component registry', () => {
      const def = getComponentDefinition('bootstrap-element');
      expect(def).toBeDefined();
      expect(def?.type).toBe('bootstrap-element');
      expect(def?.label).toBe('Bootstrap Element');
      expect(typeof def?.renderer).toBe('function');
      expect(typeof def?.exportTemplate).toBe('function');
    });

    it('should map "bootstrap-element" to Content category in studio nesting rules', () => {
      expect(COMPONENT_CATEGORY_MAP['bootstrap-element']).toBe('Content');
    });

    it('should correctly generate export template for published storefront', () => {
      const def = getComponentDefinition('bootstrap-element');
      const mockNode: any = {
        id: 'node_bs_test',
        type: 'bootstrap-element',
        props: {
          htmlMarkup: '<button class="btn btn-primary">Click Me</button>',
          bootstrapClasses: 'shadow-lg p-2',
          customCss: '.btn { font-weight: bold; }',
          customJs: 'console.log("ready");',
        },
        styles: { margin: '10px 0px' },
      };

      const html = def?.exportTemplate?.(mockNode) || '';
      expect(html).toContain('sovereign-bootstrap-component shadow-lg p-2');
      expect(html).toContain('<button class="btn btn-primary">Click Me</button>');
      expect(html).toContain('<style>.btn { font-weight: bold; }</style>');
      expect(html).toContain('<script>(function(){ try { console.log("ready"); } catch(e){ console.error(e); } })();</script>');
    });
  });

  describe('3. Custom HTML Components Data Layer & CRUD', () => {
    const testCompId = `test_comp_${Date.now()}`;

    beforeEach(async () => {
      // Cleanup if exists
      await deleteCustomHtmlComponent(testCompId);
    });

    it('should save, retrieve, and delete a custom HTML component', async () => {
      const saved = await saveCustomHtmlComponent({
        id: testCompId,
        storeId: 'test-store',
        name: 'Custom Artisan Badge',
        category: 'custom',
        description: 'Test artisan badge component',
        icon: 'verified',
        htmlMarkup: '<span class="badge bg-success">Certified GI</span>',
        bootstrapClasses: 'badge bg-success',
        customCss: '.badge { font-size: 14px; }',
        customJs: 'console.log("badge active");',
        customAttributes: JSON.stringify({ role: 'status' }),
      });

      expect(saved).toBeDefined();
      expect(saved.id).toBe(testCompId);
      expect(saved.name).toBe('Custom Artisan Badge');

      // Fetch
      const all = await getCustomHtmlComponents('test-store');
      const found = all.find((c) => c.id === testCompId);
      expect(found).toBeDefined();
      expect(found?.htmlMarkup).toContain('Certified GI');

      // Delete
      const deleted = await deleteCustomHtmlComponent(testCompId);
      expect(deleted).toBe(true);

      const afterDelete = await getCustomHtmlComponents('test-store');
      expect(afterDelete.find((c) => c.id === testCompId)).toBeUndefined();
    });
  });
});

