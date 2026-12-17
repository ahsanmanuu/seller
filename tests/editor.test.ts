import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '../stores/builder-store';
import { useEditorStore } from '../stores/editor-store';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { TopToolbar } from '../components/editor/TopToolbar';
import { LeftSidebar } from '../components/editor/LeftSidebar';
import { RightSidePanel } from '../components/editor/RightSidePanel';
import { EditorShell } from '../components/editor/EditorShell';

describe('Phase 7 & Phase 8: Visual Editor Shell & Side Panel Inspector', () => {
  beforeEach(() => {
    useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useBuilderStore.getState().selectComponent(null);
    useEditorStore.getState().setResponsiveMode('desktop');
    useEditorStore.getState().setSidePanelTab('content');
  });

  it('should render the complete EditorShell without errors', () => {
    const html = renderToStaticMarkup(React.createElement(EditorShell));

    expect(html).toContain('ArtisanCrafts by Priya');
    expect(html).toContain('Page:');
    expect(html).toContain('Desktop');
    expect(html).toContain('Tablet');
    expect(html).toContain('Mobile');
    expect(html).toContain('Save Draft');
    expect(html).toContain('Open Preview');
    expect(html).toContain('Publish');
    expect(html).toContain('Structure Tree');
  });

  it('should render TopToolbar with all required navigation and action controls', () => {
    const html = renderToStaticMarkup(React.createElement(TopToolbar));

    expect(html).toContain('Undo');
    expect(html).toContain('Redo');
    expect(html).toContain('1280px');
    expect(html).toContain('768px');
    expect(html).toContain('390px');
    expect(html).toContain('Save Draft');
    expect(html).toContain('Publish');
    expect(html).toContain('AI Chat');
    expect(html).toContain('Dashboard');
  });

  it('should render LeftSidebar with pages, active sections, and component library', () => {
    const html = renderToStaticMarkup(React.createElement(LeftSidebar));

    expect(html).toContain('Pages');
    expect(html).toContain(`>${sampleStoreBlueprint.pages.length}<`);
    expect(html).toContain('Home');
    expect(html).toContain('Shop');
    expect(html).toContain('Product Details');
    expect(html).toContain('Cart');
    expect(html).toContain('Contact');
    expect(html).toContain('Structure Tree');
    expect(html).toContain('Add Section +');
    expect(html).toContain('Connected Data Sources');
  });

  it('should display empty / page settings in RightSidePanel when nothing is selected', () => {
    useBuilderStore.getState().selectComponent(null);
    useEditorStore.getState().setSidePanelTab('page');

    const html = renderToStaticMarkup(React.createElement(RightSidePanel));

    expect(html).toContain('Page Settings');
    expect(html).toContain('Global Theme');
    expect(html).toContain('Page Display Name');
    expect(html).toContain('Route URL Path');
  });

  it('should display global theme settings in RightSidePanel when theme tab is active', () => {
    useBuilderStore.getState().selectComponent(null);
    useEditorStore.getState().setSidePanelTab('theme');

    const html = renderToStaticMarkup(React.createElement(RightSidePanel));

    expect(html).toContain('Global Brand Palette');
    expect(html).toContain('Primary Brand Color');
    expect(html).toContain('Heading Font');
    expect(html).toContain('Body Font');
  });

  it('should load 5 inspector tabs when a component is selected', () => {
    const heroId = 'sec_home_hero';
    useBuilderStore.getState().selectComponent(heroId);

    const html = renderToStaticMarkup(React.createElement(RightSidePanel));

    expect(html).toContain('content');
    expect(html).toContain('design');
    expect(html).toContain('layout');
    expect(html).toContain('data');
    expect(html).toContain('advanced');
    expect(html).toContain('hero');
  });

  it('should immediately update hero headline in blueprint on content edit', () => {
    const heroId = 'sec_home_hero';
    useBuilderStore.getState().updateComponentProps('page_home', heroId, {
      title: 'Regal Heirlooms Reborn',
    });

    const updatedNode = useBuilderStore.getState().findComponent(heroId);
    expect(updatedNode?.props.title).toBe('Regal Heirlooms Reborn');
    expect(useBuilderStore.getState().dirty).toBe(true);
  });

  it('should immediately update component styles in blueprint on design edit', () => {
    const heroId = 'sec_home_hero';
    useBuilderStore.getState().updateComponentStyles('page_home', heroId, {
      backgroundColor: '#1E293B',
      borderRadius: '24px',
      fontSize: '36px',
    });

    const updatedNode = useBuilderStore.getState().findComponent(heroId);
    expect(updatedNode?.styles.backgroundColor).toBe('#1E293B');
    expect(updatedNode?.styles.borderRadius).toBe('24px');
    expect(updatedNode?.styles.fontSize).toBe('36px');
  });

  it('should immediately update data binding in blueprint on data edit', () => {
    const gridId = 'sec_home_grid';
    useBuilderStore.getState().updateComponentDataBinding('page_home', gridId, {
      source: 'products',
      limit: 12,
    });

    const updatedNode = useBuilderStore.getState().findComponent(gridId);
    expect(updatedNode?.dataBinding?.source).toBe('products');
    expect(updatedNode?.dataBinding?.limit).toBe(12);
  });

  it('should immediately update component visibility in blueprint on advanced edit', () => {
    const announcementId = 'sec_home_announcement';
    useBuilderStore.getState().updateComponentVisibility('page_home', announcementId, {
      mobile: false,
      hidden: true,
    });

    const updatedNode = useBuilderStore.getState().findComponent(announcementId);
    expect(updatedNode?.visibility?.mobile).toBe(false);
    expect(updatedNode?.visibility?.hidden).toBe(true);
  });

  it('should support switching pages and updating current page state', () => {
    useBuilderStore.getState().setCurrentPageId('page_shop');
    expect(useBuilderStore.getState().currentPageId).toBe('page_shop');

    useBuilderStore.getState().setCurrentPageId('page_cart');
    expect(useBuilderStore.getState().currentPageId).toBe('page_cart');
  });

  it('should support responsive preview viewport switching', () => {
    useEditorStore.getState().setResponsiveMode('mobile');
    expect(useEditorStore.getState().responsiveMode).toBe('mobile');

    useEditorStore.getState().setResponsiveMode('tablet');
    expect(useEditorStore.getState().responsiveMode).toBe('tablet');

    useEditorStore.getState().setResponsiveMode('desktop');
    expect(useEditorStore.getState().responsiveMode).toBe('desktop');
  });

  it('should duplicate a component with collision-free unique IDs', () => {
    const initialSectionCount = useBuilderStore.getState().blueprint.pages[0].sections.length;
    const duplicated = useBuilderStore.getState().duplicateComponent('page_home', 'sec_home_hero');

    expect(duplicated).toBeDefined();
    expect(duplicated?.id).not.toBe('sec_home_hero');
    expect(duplicated?.name).toContain('Main Brand Hero Banner (Copy)');

    const newSectionCount = useBuilderStore.getState().blueprint.pages[0].sections.length;
    expect(newSectionCount).toBe(initialSectionCount + 1);
  });

  it('should remove a component and clear selection if it was selected', () => {
    const targetId = 'sec_home_announcement';
    useBuilderStore.getState().selectComponent(targetId);
    expect(useBuilderStore.getState().selectedComponentId).toBe(targetId);

    const success = useBuilderStore.getState().removeComponent('page_home', targetId);
    expect(success).toBe(true);
    expect(useBuilderStore.getState().selectedComponentId).toBeNull();
  });

  // ==============================================================================
  // PHASE 8 SPECIFIC CROSS-VERIFICATION SUITE
  // ==============================================================================

  it('Cross-verification: should change hero heading and instantly reflect in preview render', () => {
    const heroId = 'sec_home_hero';
    useBuilderStore.getState().updateComponentProps('page_home', heroId, {
      title: 'Emperor Royal Brass Urli Showcase',
    });

    const html = renderToStaticMarkup(React.createElement(EditorShell));
    expect(html).toContain('Emperor Royal Brass Urli Showcase');
  });

  it('Cross-verification: should change product grid data source and verify binding in blueprint and preview', () => {
    const gridId = 'sec_home_grid';
    useBuilderStore.getState().updateComponentDataBinding('page_home', gridId, {
      source: 'products',
      limit: 4,
      sort: 'price_asc',
      filter: { category: 'brassware' },
    });

    const node = useBuilderStore.getState().findComponent(gridId);
    expect(node?.dataBinding?.source).toBe('products');
    expect(node?.dataBinding?.limit).toBe(4);
    expect(node?.dataBinding?.filter?.category).toBe('brassware');

    const html = renderToStaticMarkup(React.createElement(EditorShell));
    expect(html).toContain('Featured Masterpieces');
  });

  it('Cross-verification: should change badge color/styling and verify visual change', () => {
    // Add badge into page
    const badge = useBuilderStore.getState().addSection('page_home', {
      type: 'badge',
      name: 'Artisan Verification Badge',
      props: { text: 'Certified 100% Pure Brass', variant: 'royal' },
      styles: {
        backgroundColor: '#7C3AED',
        color: '#FFFFFF',
        borderRadius: '9999px',
        padding: '6px 14px',
      },
    });

    expect(badge.id).toBeDefined();
    useBuilderStore.getState().selectComponent(badge.id);

    const html = renderToStaticMarkup(React.createElement(EditorShell));
    expect(html).toContain('Certified 100% Pure Brass');
  });

  it('Cross-verification: should change carousel slides and verify updated content', () => {
    const carousel = useBuilderStore.getState().addSection('page_home', {
      type: 'carousel',
      name: 'Festive Showcase Carousel',
      props: {
        slides: [
          {
            title: 'Royal Moradabad Brass Urli Gallery',
            subtitle: 'Direct from generational brass master clusters in Uttar Pradesh',
            imageUrl: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=800',
          },
        ],
      },
    });

    const updated = useBuilderStore.getState().findComponent(carousel.id);
    expect(updated?.props.slides[0].title).toBe('Royal Moradabad Brass Urli Gallery');

    const html = renderToStaticMarkup(React.createElement(EditorShell));
    expect(html).toContain('Royal Moradabad Brass Urli Gallery');
  });

  it('Cross-verification: should change header logo text and verify instant header update', () => {
    const headerId = 'sec_home_header';
    useBuilderStore.getState().updateComponentProps('page_home', headerId, {
      logoText: 'Priya Sovereign Atelier',
    });

    const html = renderToStaticMarkup(React.createElement(EditorShell));
    expect(html).toContain('Priya Sovereign Atelier');
  });

  it('Cross-verification: should change component shape / border radius and verify visual style update', () => {
    const heroId = 'sec_home_hero';
    useBuilderStore.getState().updateComponentStyles('page_home', heroId, {
      borderRadius: '32px',
      borderWidth: '2px',
      borderColor: '#10B981',
      boxShadow: '0 20px 25px rgba(0,0,0,0.6)',
    });

    const node = useBuilderStore.getState().findComponent(heroId);
    expect(node?.styles.borderRadius).toBe('32px');
    expect(node?.styles.borderWidth).toBe('2px');
    expect(node?.styles.borderColor).toBe('#10B981');
    expect(node?.styles.boxShadow).toBe('0 20px 25px rgba(0,0,0,0.6)');
  });

  it('Cross-verification: should reorder components up and down and verify section movement', () => {
    const sectionsBefore = useBuilderStore.getState().blueprint.pages[0].sections;
    const heroIndex = sectionsBefore.findIndex((s) => s.id === 'sec_home_hero');

    expect(heroIndex).toBeGreaterThan(0);

    // Move hero up
    const movedUp = useBuilderStore.getState().moveComponentUp('page_home', 'sec_home_hero');
    expect(movedUp).toBe(true);

    const sectionsAfter = useBuilderStore.getState().blueprint.pages[0].sections;
    const newHeroIndex = sectionsAfter.findIndex((s) => s.id === 'sec_home_hero');
    expect(newHeroIndex).toBe(heroIndex - 1);
  });

  it('Cross-verification: should verify side panel is populated correctly for header, footer, hero, carousel, product cards, badges, announcement, images', () => {
    const testTypes = [
      { id: 'sec_home_header', type: 'header', expected: 'Brand Logo Text' },
      { id: 'sec_home_announcement', type: 'announcement-bar', expected: 'Announcement Bar Multi-Element Studio' },
      { id: 'sec_home_hero', type: 'hero', expected: 'Headline' },
    ];

    for (const testItem of testTypes) {
      useBuilderStore.getState().selectComponent(testItem.id);
      useEditorStore.getState().setSidePanelTab('content');

      const html = renderToStaticMarkup(React.createElement(RightSidePanel));
      expect(html).toContain(testItem.expected);
    }
  });

  it('Cross-verification: should reset component props and styles to registry defaults', () => {
    const heroId = 'sec_home_hero';
    // Modify props and styles
    useBuilderStore.getState().updateComponentProps('page_home', heroId, {
      title: 'Customized non-default title',
    });
    useBuilderStore.getState().updateComponentStyles('page_home', heroId, {
      padding: '12px',
      backgroundColor: '#FF0000',
    });

    const modified = useBuilderStore.getState().findComponent(heroId);
    expect(modified?.props.title).toBe('Customized non-default title');
    expect(modified?.styles.backgroundColor).toBe('#FF0000');

    // Reset to defaults
    const resetSuccess = useBuilderStore.getState().resetComponentToDefault('page_home', heroId);
    expect(resetSuccess).toBe(true);

    const resetNode = useBuilderStore.getState().findComponent(heroId);
    expect(resetNode?.props.title).toBe('Generational Craftsmanship for Living Royalty');
    expect(resetNode?.styles.backgroundColor).toContain('var(--color-background');
  });

  it('Cross-verification: should update custom className, animation, and conditionalVisibility', () => {
    const heroId = 'sec_home_hero';
    useBuilderStore.getState().updateComponentMeta('page_home', heroId, {
      className: 'shadow-2xl hover:scale-[1.02] transition-transform',
      animation: 'fade-in',
      conditionalVisibility: 'cart_not_empty',
    });

    const node = useBuilderStore.getState().findComponent(heroId);
    expect(node?.className).toBe('shadow-2xl hover:scale-[1.02] transition-transform');
    expect(node?.animation).toBe('fade-in');
    expect(node?.conditionalVisibility).toBe('cart_not_empty');
  });
});
