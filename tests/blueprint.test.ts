import { describe, it, expect, beforeEach } from 'vitest';
import {
  StoreBlueprintSchema,
  validateStoreBlueprint,
  StoreBlueprint,
  ComponentNode,
  PageModel,
} from '../lib/schemas/blueprint';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { useBuilderStore } from '../stores/builder-store';
import { useEditorStore } from '../stores/editor-store';
import { validateNoDuplicateIds, generateUniqueId } from '../lib/schemas/id-generator';

describe('Phase 3 - Blueprint Schema and State Management', () => {
  // ============================================================================
  // 1. ZOD BLUEPRINT SCHEMA VALIDATION
  // ============================================================================
  describe('Blueprint Schema Validation', () => {
    it('valid sample blueprint passes schema validation', () => {
      const validation = validateStoreBlueprint(sampleStoreBlueprint);
      expect(validation.success).toBe(true);
      expect(validation.data).toBeDefined();
      expect(validation.data?.store.name).toBe('ArtisanCrafts by Priya');
      expect(validation.data?.pages.length).toBeGreaterThanOrEqual(5);
    });

    it('contains all 5 required pages: Home, Shop, Product, Cart, Contact', () => {
      const paths = sampleStoreBlueprint.pages.map((p) => p.path);
      expect(paths).toContain('/');
      expect(paths).toContain('/shop');
      expect(paths).toContain('/product/:id');
      expect(paths).toContain('/cart');
      expect(paths).toContain('/contact');

      for (const page of sampleStoreBlueprint.pages) {
        expect(page.sections.length).toBeGreaterThanOrEqual(2);
      }
    });

    it('invalid blueprint fails: missing store profile', () => {
      const invalid = {
        version: 1,
        theme: sampleStoreBlueprint.theme,
        pages: sampleStoreBlueprint.pages,
      };
      const result = StoreBlueprintSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('invalid blueprint fails: empty pages array', () => {
      const invalid = {
        ...sampleStoreBlueprint,
        pages: [],
      };
      const result = StoreBlueprintSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('invalid data binding source fails validation', () => {
      const invalid = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      invalid.pages[0].sections[0].dataBinding = {
        source: 'unauthorized_external_db',
      };
      const result = StoreBlueprintSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('invalid style property fails validation', () => {
      const invalid = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      invalid.pages[0].sections[0].styles.borderStyle = 'zigzag-invalid';
      const result = StoreBlueprintSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('validates no duplicate component IDs in sample blueprint', () => {
      const check = validateNoDuplicateIds(sampleStoreBlueprint);
      expect(check.valid).toBe(true);
      expect(check.duplicateIds).toEqual([]);
    });
  });

  // ============================================================================
  // 2. BUILDER & EDITOR STATE UPDATES
  // ============================================================================
  describe('Builder Store Update Functions', () => {
    beforeEach(() => {
      useBuilderStore.getState().resetBlueprint(sampleStoreBlueprint);
      useEditorStore.getState().clearHistory();
    });

    it('updates component props', () => {
      const pageId = 'page_home';
      const componentId = 'sec_home_hero';

      useBuilderStore.getState().updateComponentProps(pageId, componentId, {
        headline: 'Updated Royal Heritage Headline',
        primaryCtaText: 'Shop Festive Drop',
      });

      const updated = useBuilderStore.getState().findComponent(componentId, pageId);
      expect(updated?.props.headline).toBe('Updated Royal Heritage Headline');
      expect(updated?.props.primaryCtaText).toBe('Shop Festive Drop');
      expect(useBuilderStore.getState().dirty).toBe(true);
    });

    it('updates component styles with style overrides', () => {
      const pageId = 'page_home';
      const componentId = 'sec_home_hero';

      useBuilderStore.getState().updateComponentStyles(pageId, componentId, {
        backgroundColor: '#0F172A',
        borderRadius: '24px',
        padding: '120px 48px',
        color: '#FEF08A',
      });

      const updated = useBuilderStore.getState().findComponent(componentId, pageId);
      expect(updated?.styles.backgroundColor).toBe('#0F172A');
      expect(updated?.styles.borderRadius).toBe('24px');
      expect(updated?.styles.padding).toBe('120px 48px');
      expect(updated?.styles.color).toBe('#FEF08A');
    });

    it('updates component data binding and visibility', () => {
      const pageId = 'page_home';
      const componentId = 'sec_home_grid';

      useBuilderStore.getState().updateComponentDataBinding(pageId, componentId, {
        source: 'products',
        filter: { category: 'Brass Decor' },
        limit: 12,
      });

      useBuilderStore.getState().updateComponentVisibility(pageId, componentId, {
        mobile: false,
      });

      const updated = useBuilderStore.getState().findComponent(componentId, pageId);
      expect(updated?.dataBinding?.source).toBe('products');
      expect(updated?.dataBinding?.limit).toBe(12);
      expect(updated?.visibility?.mobile).toBe(false);
    });

    it('updates page settings and theme', () => {
      useBuilderStore.getState().updatePageSettings('page_home', {
        title: 'Updated Custom Home Title',
        seo: { title: 'SEO Title Override', description: 'SEO Description' },
      });

      const page = useBuilderStore.getState().blueprint.pages.find((p: PageModel) => p.id === 'page_home');
      expect(page?.title).toBe('Updated Custom Home Title');
      expect(page?.seo.title).toBe('SEO Title Override');

      useBuilderStore.getState().updateTheme({
        colors: {
          primary: '#059669',
          secondary: '#D97706',
          background: '#020617',
          surface: '#0F172A',
          text: '#FFFFFF',
          muted: '#64748B',
          border: '#334155',
          accent: '#10B981',
        },
      });

      expect(useBuilderStore.getState().blueprint.theme.colors.primary).toBe('#059669');
    });

    it('adds and reorders sections', () => {
      const pageId = 'page_home';
      const initialCount = useBuilderStore.getState().blueprint.pages[0].sections.length;

      const added = useBuilderStore.getState().addSection(pageId, {
        type: 'faq',
        name: 'New Custom FAQ Section',
        props: { title: 'FAQ Title' },
      });

      expect(added.id).toBeDefined();
      const afterAdd = useBuilderStore.getState().blueprint.pages[0].sections;
      expect(afterAdd.length).toBe(initialCount + 1);
      expect(afterAdd[afterAdd.length - 1].id).toBe(added.id);

      // Reorder section to top (index 0)
      const lastIndex = afterAdd.length - 1;
      const reordered = useBuilderStore.getState().reorderSection(pageId, lastIndex, 0);
      expect(reordered).toBe(true);

      const afterReorder = useBuilderStore.getState().blueprint.pages[0].sections;
      expect(afterReorder[0].id).toBe(added.id);
    });
  });

  // ============================================================================
  // 3. UNDO / REDO STATE VERIFICATION
  // ============================================================================
  describe('Undo / Redo Functionality', () => {
    beforeEach(() => {
      useBuilderStore.getState().resetBlueprint(sampleStoreBlueprint);
      useEditorStore.getState().clearHistory();
    });

    it('undo restores previous state after property update, redo reapplies it', () => {
      const pageId = 'page_home';
      const componentId = 'sec_home_hero';
      const originalHeadline = useBuilderStore.getState().findComponent(componentId, pageId)?.props.headline;

      // Mutation 1
      useBuilderStore.getState().updateComponentProps(pageId, componentId, {
        headline: 'First Mutation Headline',
      });
      expect(useBuilderStore.getState().findComponent(componentId, pageId)?.props.headline).toBe('First Mutation Headline');

      // Trigger Undo
      const undoSuccess = useBuilderStore.getState().undo();
      expect(undoSuccess).toBe(true);
      expect(useBuilderStore.getState().findComponent(componentId, pageId)?.props.headline).toBe(originalHeadline);

      // Trigger Redo
      const redoSuccess = useBuilderStore.getState().redo();
      expect(redoSuccess).toBe(true);
      expect(useBuilderStore.getState().findComponent(componentId, pageId)?.props.headline).toBe('First Mutation Headline');
    });
  });

  // ============================================================================
  // 4. DUPLICATE COMPONENT CREATES UNIQUE ID
  // ============================================================================
  describe('Component Duplication', () => {
    beforeEach(() => {
      useBuilderStore.getState().resetBlueprint(sampleStoreBlueprint);
    });

    it('duplicate component creates a new unique ID and preserves validity', () => {
      const pageId = 'page_home';
      const originalId = 'sec_home_hero';

      const cloned = useBuilderStore.getState().duplicateComponent(pageId, originalId);
      expect(cloned).not.toBeNull();
      expect(cloned?.id).toBeDefined();
      expect(cloned?.id).not.toBe(originalId);
      expect(cloned?.name).toContain('(Copy)');

      // Verify no duplicate IDs anywhere in the blueprint
      const check = validateNoDuplicateIds(useBuilderStore.getState().blueprint);
      expect(check.valid).toBe(true);
      expect(check.duplicateIds).toEqual([]);
    });

    it('duplicates nested components with unique IDs recursively', () => {
      const pageId = 'page_product';
      const addedContainer = useBuilderStore.getState().addSection(pageId, {
        type: 'grid-container',
        name: 'Nested Showcase Container',
        props: { columns: 2 },
      });
      useBuilderStore.getState().addBlock(pageId, addedContainer.id, {
        type: 'heading',
        name: 'Nested Heading',
        props: { text: 'Heirloom Quality' },
      });

      const containerId = addedContainer.id;
      const clonedContainer = useBuilderStore.getState().duplicateComponent(pageId, containerId);
      expect(clonedContainer).not.toBeNull();
      expect(clonedContainer?.id).not.toBe(containerId);
      expect(clonedContainer?.children?.length).toBeGreaterThan(0);

      // Every child in clonedContainer must have a different ID than the original children
      const original = useBuilderStore.getState().findComponent(containerId, pageId);
      const originalChildIds = (original?.children || []).map((c: ComponentNode) => c.id);
      const clonedChildIds = (clonedContainer?.children || []).map((c: ComponentNode) => c.id);

      for (const clonedChildId of clonedChildIds) {
        expect(originalChildIds).not.toContain(clonedChildId);
      }

      const check = validateNoDuplicateIds(useBuilderStore.getState().blueprint);
      expect(check.valid).toBe(true);
    });
  });

  // ============================================================================
  // 5. DELETE SELECTED COMPONENT CLEARS SELECTION
  // ============================================================================
  describe('Component Removal and Selection Sync', () => {
    beforeEach(() => {
      useBuilderStore.getState().resetBlueprint(sampleStoreBlueprint);
      useEditorStore.getState().clearHistory();
    });

    it('delete selected component clears selectedComponentId in both builder and editor stores', () => {
      const pageId = 'page_home';
      const componentId = 'sec_home_hero';

      // Select component
      useBuilderStore.getState().selectComponent(componentId);
      expect(useBuilderStore.getState().selectedComponentId).toBe(componentId);
      expect(useEditorStore.getState().selectedComponentId).toBe(componentId);

      // Delete the selected component
      const removed = useBuilderStore.getState().removeComponent(pageId, componentId);
      expect(removed).toBe(true);

      // Selection must now be null
      expect(useBuilderStore.getState().selectedComponentId).toBeNull();
      expect(useEditorStore.getState().selectedComponentId).toBeNull();
    });

    it('deleting an unselected component preserves current selection', () => {
      const pageId = 'page_home';
      const selectedId = 'sec_home_hero';
      const removeTargetId = 'sec_home_announcement';

      useBuilderStore.getState().selectComponent(selectedId);
      useBuilderStore.getState().removeComponent(pageId, removeTargetId);

      expect(useBuilderStore.getState().selectedComponentId).toBe(selectedId);
      expect(useEditorStore.getState().selectedComponentId).toBe(selectedId);
    });
  });
});
