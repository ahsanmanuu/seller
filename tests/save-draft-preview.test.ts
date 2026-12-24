import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '../stores/builder-store';
import { useEditorStore } from '../stores/editor-store';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { blueprintStorage } from '../lib/data/blueprint-storage';
import { PageRenderer } from '../components/preview/PageRenderer';
import { TopToolbar } from '../components/editor/TopToolbar';

describe('Phase 12: Save and Draft Preview', () => {
  beforeEach(() => {
    useBuilderStore.getState().resetBlueprint(sampleStoreBlueprint);
    useEditorStore.getState().clearHistory();
    useEditorStore.getState().setSelectedComponentId(null);
  });

  // ==============================================================================
  // 1. STORAGE SERVICE SPECIFICATION & FALLBACK
  // ==============================================================================
  describe('Blueprint Storage Service (lib/data/blueprint-storage.ts)', () => {
    it('should validate and save a valid blueprint envelope', async () => {
      const blueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      blueprint.store.name = 'Royal Craft Emporium';

      const saveResult = await blueprintStorage.save({
        storeId: 'store_test_royal',
        blueprint,
        dataSourceMode: 'sample',
        selectedPageId: 'page_home',
      });

      expect(saveResult.success).toBe(true);
      expect(saveResult.storeId).toBeDefined();
      expect(saveResult.version).toBeGreaterThanOrEqual(1);
      expect(saveResult.lastEditedAt).toBeDefined();
    });

    it('should reject invalid blueprint without corrupting storage', async () => {
      const invalidBlueprint = {
        store: { name: 'Broken Store' },
        // Missing version, pages, theme, dataSources
      } as any;

      const saveResult = await blueprintStorage.save({
        storeId: 'store_broken',
        blueprint: invalidBlueprint,
      });

      expect(saveResult.success).toBe(false);
      expect(saveResult.error).toContain('Invalid blueprint schema');
      expect(Array.isArray(saveResult.validationErrors)).toBe(true);
      expect(saveResult.validationErrors!.length).toBeGreaterThan(0);
    });

    it('should load saved blueprint by store ID', async () => {
      const blueprint = JSON.parse(JSON.stringify(sampleStoreBlueprint));
      blueprint.store.name = 'Jaipur Block Print Co';

      await blueprintStorage.save({
        storeId: 'store_jaipur_print',
        blueprint,
        selectedPageId: 'page_shop',
        dataSourceMode: 'live',
      });

      const loadResult = await blueprintStorage.load({ storeId: 'store_jaipur_print' });
      expect(loadResult.success).toBe(true);
      expect(loadResult.data).toBeDefined();
      expect(loadResult.data?.storeName).toBe('Jaipur Block Print Co');
      expect(loadResult.data?.selectedPageId).toBe('page_shop');
      expect(loadResult.data?.dataSourceMode).toBe('live');
    });

    it('should list saved blueprints with summary metadata', async () => {
      const listResult = await blueprintStorage.list();
      expect(listResult.success).toBe(true);
      expect(Array.isArray(listResult.data)).toBe(true);
      expect(listResult.data.length).toBeGreaterThan(0);

      const first = listResult.data[0];
      expect(first.storeId).toBeDefined();
      expect(first.version).toBeGreaterThanOrEqual(1);
      expect(first.pageCount).toBeGreaterThanOrEqual(1);
    });
  });

  // ==============================================================================
  // 2. BUILDER STORE SAVE & DIRTY STATE INTEGRATION
  // ==============================================================================
  describe('Builder Store Save & Dirty State Tracking', () => {
    it('should track dirty state on edit and clear it on save', async () => {
      const store = useBuilderStore.getState();
      expect(store.dirty).toBe(false);

      // Mutate a component prop
      store.updateComponentProps('page_home', 'sec_home_hero', {
        title: 'Heirloom Handlooms of Bengal',
      });

      expect(useBuilderStore.getState().dirty).toBe(true);

      // Perform Save
      const saveRes = await useBuilderStore.getState().saveBlueprint();
      expect(saveRes.success).toBe(true);
      expect(useBuilderStore.getState().dirty).toBe(false);
      expect(useBuilderStore.getState().saveState).toBe('saved');
      expect(useBuilderStore.getState().savedVersion).toBeGreaterThanOrEqual(1);
    });

    it('should prevent save and report validation warning if blueprint schema is corrupted', async () => {
      const store = useBuilderStore.getState();

      // Intentionally corrupt in-memory blueprint
      (store.blueprint as any).pages = 'corrupted_string_not_array';

      const saveRes = await store.saveBlueprint();
      expect(saveRes.success).toBe(false);
      expect(saveRes.error).toContain('Validation failed');
      expect(useBuilderStore.getState().saveState).toBe('error');
    });
  });

  // ==============================================================================
  // 3. CROSS-VERIFICATION MATRIX
  // ==============================================================================
  describe('Cross-Verification Matrix: Save, Reload & Preview Fidelity', () => {
    // 1. Edit hero text, save, reload, verify text persists
    it('Matrix 1: Edit hero text, save, reload, verify text persists', async () => {
      const heroId = 'sec_home_hero';
      const updatedTitle = 'Royal Chanderi Gold Weaves Atelier';

      // 1. Edit hero title
      useBuilderStore.getState().updateComponentProps('page_home', heroId, {
        title: updatedTitle,
      });

      const heroBeforeSave = useBuilderStore.getState().findComponent(heroId);
      expect(heroBeforeSave?.props.title).toBe(updatedTitle);

      // 2. Save blueprint
      const saveRes = await useBuilderStore.getState().saveBlueprint();
      expect(saveRes.success).toBe(true);

      // 3. Reset in-memory store to clean sample
      useBuilderStore.getState().resetBlueprint(sampleStoreBlueprint);
      const heroAfterReset = useBuilderStore.getState().findComponent(heroId);
      expect(heroAfterReset?.props.title).not.toBe(updatedTitle);

      // 4. Reload saved blueprint
      const loaded = await useBuilderStore.getState().loadSavedBlueprint();
      expect(loaded).toBe(true);

      const heroAfterReload = useBuilderStore.getState().findComponent(heroId);
      expect(heroAfterReload?.props.title).toBe(updatedTitle);
    });

    // 2. Change theme color, save, reload, verify color persists
    it('Matrix 2: Change theme color, save, reload, verify color persists', async () => {
      const customPrimaryColor = '#6366F1'; // Indigo
      const customAccentColor = '#F43F5E'; // Rose

      // 1. Update theme
      useBuilderStore.getState().updateTheme({
        colors: {
          ...sampleStoreBlueprint.theme.colors,
          primary: customPrimaryColor,
          accent: customAccentColor,
        },
      });

      expect(useBuilderStore.getState().blueprint.theme.colors.primary).toBe(customPrimaryColor);
      expect(useBuilderStore.getState().dirty).toBe(true);

      // 2. Save
      const saveRes = await useBuilderStore.getState().saveBlueprint();
      expect(saveRes.success).toBe(true);

      // 3. Reset store
      useBuilderStore.getState().resetBlueprint(sampleStoreBlueprint);
      expect(useBuilderStore.getState().blueprint.theme.colors.primary).not.toBe(customPrimaryColor);

      // 4. Reload saved
      const loaded = await useBuilderStore.getState().loadSavedBlueprint();
      expect(loaded).toBe(true);

      expect(useBuilderStore.getState().blueprint.theme.colors.primary).toBe(customPrimaryColor);
      expect(useBuilderStore.getState().blueprint.theme.colors.accent).toBe(customAccentColor);
    });

    // 3. Change page settings, save, reload, verify settings persist
    it('Matrix 3: Change page settings, save, reload, verify settings persist', async () => {
      const pageId = 'page_home';
      const updatedPageTitle = 'Sovereign Heritage Master Collection';
      const updatedSeoTitle = 'Mastercraft Silk & Brass Heritage';

      // 1. Update page settings
      useBuilderStore.getState().updatePageSettings(pageId, {
        title: updatedPageTitle,
        seo: { title: updatedSeoTitle, description: 'Direct from master artisans' },
        containerWidth: '1440px',
      });

      const pageBeforeSave = useBuilderStore.getState().blueprint.pages.find((p) => p.id === pageId);
      expect(pageBeforeSave?.title).toBe(updatedPageTitle);
      expect(pageBeforeSave?.seo?.title).toBe(updatedSeoTitle);

      // 2. Save
      const saveRes = await useBuilderStore.getState().saveBlueprint();
      expect(saveRes.success).toBe(true);

      // 3. Reset store
      useBuilderStore.getState().resetBlueprint(sampleStoreBlueprint);

      // 4. Reload saved
      const loaded = await useBuilderStore.getState().loadSavedBlueprint();
      expect(loaded).toBe(true);

      const pageAfterReload = useBuilderStore.getState().blueprint.pages.find((p) => p.id === pageId);
      expect(pageAfterReload?.title).toBe(updatedPageTitle);
      expect(pageAfterReload?.seo?.title).toBe(updatedSeoTitle);
      expect(pageAfterReload?.containerWidth).toBe('1440px');
    });

    // 4. Open draft preview and verify it matches editor state
    it('Matrix 4: Draft preview rendering reflects latest in-memory and saved edits', async () => {
      const customHeroTitle = 'Exquisite GI-Tagged Indian Artifacts';
      useBuilderStore.getState().updateComponentProps('page_home', 'sec_home_hero', {
        title: customHeroTitle,
      });

      const state = useBuilderStore.getState();
      const activePage = state.blueprint.pages.find((p) => p.id === 'page_home')!;

      const html = renderToStaticMarkup(
        React.createElement(PageRenderer, {
          page: activePage,
          theme: state.blueprint.theme,
          interactive: true,
        })
      );

      expect(html).toContain('Exquisite GI-Tagged Indian Artifacts');
    });

    // 5. TopToolbar reflects dirty state and saved version indicator
    it('Matrix 5: TopToolbar renders unsaved and saved version indicators reactively', () => {
      // Unsaved state
      useBuilderStore.getState().setDirty(true);
      const unsavedHtml = renderToStaticMarkup(React.createElement(TopToolbar));
      expect(unsavedHtml).toContain('Unsaved');

      // Saved state
      useBuilderStore.getState().setDirty(false);
      useBuilderStore.getState().setSaveState('saved');
      const savedHtml = renderToStaticMarkup(React.createElement(TopToolbar));
      expect(savedHtml).toContain('Saved');
    });

    it('should dynamically show saved v ✓ and save draft ✕ on the save button and vice versa', () => {
      // 1. Unsaved / dirty state: displays Save Draft with ✕
      useBuilderStore.getState().setDirty(true);
      const unsavedHtml = renderToStaticMarkup(React.createElement(TopToolbar));
      expect(unsavedHtml).toContain('Save Draft');
      expect(unsavedHtml).toContain('✕');

      // 2. Saved state: dynamically shows Saved v... with ✓
      useBuilderStore.getState().setDirty(false);
      useBuilderStore.getState().setSaveState('saved');
      const savedHtml = renderToStaticMarkup(React.createElement(TopToolbar));
      expect(savedHtml).toContain('Saved');
      expect(savedHtml).toContain('✓');

      // 3. Vice versa: user edits canvas -> dirty turns true -> dynamically flips back to Save Draft with ✕
      useBuilderStore.getState().setDirty(true);
      const revertedHtml = renderToStaticMarkup(React.createElement(TopToolbar));
      expect(revertedHtml).toContain('Save Draft');
      expect(revertedHtml).toContain('✕');

      // 4. Verify Concierge & Enquiries menu control & responsive width in toolbar
      expect(revertedHtml).toContain('Concierge<span');
      expect(revertedHtml).toContain('&amp; Enquiries');
      expect(revertedHtml).toContain('whitespace-nowrap hidden md:inline');
      expect(revertedHtml).toContain('w-[340px]');
    });
  });
});
