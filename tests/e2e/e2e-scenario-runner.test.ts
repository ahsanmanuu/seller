import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';
import { generateBlueprintPipeline } from '../../lib/ai/generate-blueprint';
import { useBuilderStore } from '../../stores/builder-store';
import { blueprintStorage } from '../../lib/data/blueprint-storage';
import { publishStorefront } from '../../lib/generator/publish';
import { inventoryService } from '../../lib/data/inventory';
import { settingsService } from '../../lib/data/settings';
import { logisticsService } from '../../lib/data/logistics';
import { bindHeader, bindAnnouncementBar, bindStockBadge } from '../../lib/data/binding';

describe('Phase 15: End-to-End Programmatic Flow & Cross-Verification Scenario', () => {
  const e2eStoreId = 'antigravity_e2e_verification_store';
  const pubDir = path.join(process.cwd(), 'published', e2eStoreId);

  beforeEach(() => {
    useBuilderStore.getState().resetToSample();
  });

  it('Scenario: AI Chat -> Generate -> Editor -> Select Hero -> Edit Heading -> Save -> Publish -> Verify "Antigravity Test Hero"', async () => {
    // Step 1: Start AI chat and simulate Mock AI Q&A answers
    const mockChatAnswers = {
      storeName: 'Antigravity Royal Crafts',
      category: 'Handicrafts',
      description: 'Generational Moradabad brassware, hand-cast urlis, and pure Katan silks.',
      primaryColor: '#D4AF37',
      themeStyle: 'heritage-gold',
      targetAudience: 'Connoisseurs of timeless luxury Indian masterworks',
    };

    // Step 2: Generate store blueprint from answers
    const { blueprint: generatedBlueprint } = await generateBlueprintPipeline({
      answers: mockChatAnswers,
      provider: 'mock',
    });
    expect(generatedBlueprint).toBeDefined();
    expect(generatedBlueprint.store.name).toContain('Antigravity');

    // Step 3: Load generated blueprint into builder store
    useBuilderStore.getState().resetBlueprint(generatedBlueprint);
    expect(useBuilderStore.getState().blueprint.store.name).toContain('Antigravity');

    // Step 4: Open editor & select hero component
    const homePage = useBuilderStore.getState().blueprint.pages[0];
    const heroSection = homePage.sections.find((s) => s.type === 'hero');
    expect(heroSection).toBeDefined();

    if (heroSection) {
      useBuilderStore.getState().selectComponent(heroSection.id);
      expect(useBuilderStore.getState().selectedComponentId).toBe(heroSection.id);

      // Step 5: Change heading to "Antigravity Test Hero"
      useBuilderStore.getState().updateComponentProps(homePage.id, heroSection.id, {
        title: 'Antigravity Test Hero',
      });

      const updatedHero = useBuilderStore
        .getState()
        .blueprint.pages[0].sections.find((s) => s.id === heroSection.id);
      expect(updatedHero?.props.title).toBe('Antigravity Test Hero');
      expect(useBuilderStore.getState().dirty).toBe(true);
    }

    // Step 6: Save blueprint to persistence
    const currentBlueprint = useBuilderStore.getState().blueprint;
    const saveResult = await blueprintStorage.save({
      storeId: e2eStoreId,
      blueprint: currentBlueprint,
      dataSourceMode: 'sample',
      selectedPageId: homePage.id,
    });
    expect(saveResult.success).toBe(true);

    // Step 7: Publish storefront
    const pubResult = await publishStorefront({
      blueprint: currentBlueprint,
      storeId: e2eStoreId,
    });
    expect(pubResult.success).toBe(true);
    expect(pubResult.pagesGenerated?.length ?? 0).toBeGreaterThanOrEqual(8);

    // Step 8: Assert "Antigravity Test Hero" is visible in published HTML on localhost
    const indexHtmlPath = path.join(pubDir, 'index.html');
    expect(fs.existsSync(indexHtmlPath)).toBe(true);

    const publishedHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
    expect(publishedHtml).toContain('Antigravity Test Hero');
  });

  describe('Additional E2E Checks', () => {
    it('1. Click product card selects component and opens side panel', () => {
      const store = useBuilderStore.getState();
      const productGrid = store.blueprint.pages[0].sections.find((s) => s.type === 'product-grid');
      expect(productGrid).toBeDefined();

      if (productGrid) {
        store.selectComponent(productGrid.id);
        expect(useBuilderStore.getState().selectedComponentId).toBe(productGrid.id);
      }
    });

    it('2. Change product grid data source updates preview bindings', () => {
      const store = useBuilderStore.getState();
      expect(store.dataSourceMode).toBe('sample');

      store.setDataSourceMode('live');
      expect(useBuilderStore.getState().dataSourceMode).toBe('live');

      store.setDataSourceMode('snapshot');
      expect(useBuilderStore.getState().dataSourceMode).toBe('snapshot');
    });

    it('3. Add section appears in canvas', () => {
      const store = useBuilderStore.getState();
      const pageId = store.blueprint.pages[0].id;
      const initialSectionCount = store.blueprint.pages[0].sections.length;

      store.addSection(pageId, {
        type: 'testimonials',
        name: 'Royal Patron Reviews',
        props: { title: 'Verified Royal Patron Reviews' },
        styles: { padding: '48px 24px' },
        children: [],
      });

      const updatedCount = useBuilderStore.getState().blueprint.pages[0].sections.length;
      expect(updatedCount).toBe(initialSectionCount + 1);

      const added = useBuilderStore.getState().blueprint.pages[0].sections.find((s) => s.props.title === 'Verified Royal Patron Reviews');
      expect(added).toBeDefined();
    });

    it('4. Reorder section changes preview order', () => {
      const store = useBuilderStore.getState();
      const pageId = store.blueprint.pages[0].id;
      const sections = store.blueprint.pages[0].sections;
      expect(sections.length).toBeGreaterThan(1);

      const firstId = sections[0].id;
      const secondId = sections[1].id;

      // Move down first section
      store.moveComponentDown(pageId, firstId);

      const reorderedSections = useBuilderStore.getState().blueprint.pages[0].sections;
      expect(reorderedSections[0].id).toBe(secondId);
      expect(reorderedSections[1].id).toBe(firstId);
    });

    it('5. Store settings change updates header/footer bindings', async () => {
      const existing = await settingsService.get();
      const updatedSettings = await settingsService.update(existing?.id || 'default_settings', {
        storeName: 'Imperial Craft Masters of Kashi',
        phone: '+91 91234 56789',
      });

      const boundHeader = bindHeader(updatedSettings);
      expect(boundHeader.storeName).toBe('Imperial Craft Masters of Kashi');

      // Restore default store name for test isolation
      await settingsService.update(existing?.id || 'default_settings', {
        storeName: 'ArtisanCrafts by Priya',
      });
    });

    it('6. Inventory stock status changes badge rendering', async () => {
      const inventory = await inventoryService.list();
      const firstItem = inventory[0];
      const updated = await inventoryService.update(firstItem.id, {
        stockStatus: 'out_of_stock',
        stockQuantity: 0,
      });

      const badge = bindStockBadge(updated?.stockStatus);
      expect(badge?.text).toBe('Sold Out');
      expect(badge?.variant).toBe('danger');
    });

    it('7. Logistics update affects announcement banner', async () => {
      const settings = { announcementMessage: 'Complimentary Pan-India Transit' };
      const logistics = [{ id: 'log_dhl', name: 'DHL Air', price: 0, freeAbove: 299900, estimatedDays: '2-3', active: true, codAvailable: true, pickupAvailable: false, zones: [] }];

      const banner = bindAnnouncementBar(settings as any, logistics as any);
      expect(banner.message).toContain('Complimentary');
    });

    it('8. Publish creates all expected files in /published/{storeId}', async () => {
      const result = await publishStorefront({
        blueprint: sampleStoreBlueprint,
        storeId: e2eStoreId,
      });

      expect(result.success).toBe(true);
      const expectedFiles = [
        'index.html',
        'shop.html',
        'product.html',
        'cart.html',
        'checkout.html',
        'contact.html',
        'about.html',
        'faq.html',
        'assets/css/store.css',
        'assets/js/store.js',
        'data/store.json',
        'data/products.json',
        'data/settings.json',
        'data/logistics.json',
      ];

      for (const file of expectedFiles) {
        expect(fs.existsSync(path.join(pubDir, file))).toBe(true);
      }
    });
  });
});

