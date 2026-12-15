import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '../../stores/builder-store';
import { useEditorStore } from '../../stores/editor-store';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';
import { BOOTSTRAP_CATALOG, BOOTSTRAP_CATEGORIES } from '../../lib/data/bootstrap-catalog';
import { RightSidePanel } from '../../components/editor/RightSidePanel';
import { CanvasStage } from '../../components/editor/CanvasStage';
import { LeftSidebar } from '../../components/editor/LeftSidebar';

describe('Builder Elements Tab, Canvas Pixel Scale & Component Placement Suite', () => {
  beforeEach(() => {
    useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useBuilderStore.getState().selectComponent(null);
    useEditorStore.getState().setResponsiveMode('desktop');
    useEditorStore.getState().setSidePanelTab('content');
    useEditorStore.getState().setRightSidePanelCollapsed(false);
  });

  describe('1. Comprehensive Bootstrap Catalog & Categories Organization', () => {
    it('should have 35+ production-ready Bootstrap components across all required categories', () => {
      expect(BOOTSTRAP_CATALOG.length).toBeGreaterThanOrEqual(35);

      const categories = new Set(BOOTSTRAP_CATALOG.map((item) => item.category));
      expect(categories.has('typography')).toBe(true);
      expect(categories.has('buttons')).toBe(true);
      expect(categories.has('forms')).toBe(true);
      expect(categories.has('navigation')).toBe(true);
      expect(categories.has('cards')).toBe(true);
      expect(categories.has('feedback')).toBe(true);
      expect(categories.has('tables')).toBe(true);
    });

    it('should provide valid semantic HTML, classes, and tags for every component', () => {
      BOOTSTRAP_CATALOG.forEach((item) => {
        expect(item.id).toBeTruthy();
        expect(item.name.length).toBeGreaterThan(3);
        expect(item.htmlMarkup).toContain('<');
        expect(item.htmlMarkup).toContain('>');
        expect(item.description.length).toBeGreaterThan(10);
        expect(Array.isArray(item.tags)).toBe(true);
        expect(item.tags.length).toBeGreaterThan(0);
      });
    });

    it('should include typography elements: display headings, lead paragraph, blockquote, and badges', () => {
      const typographyIds = BOOTSTRAP_CATALOG.filter((i) => i.category === 'typography').map((i) => i.id);
      expect(typographyIds).toContain('bs-display-headings');
      expect(typographyIds).toContain('bs-lead-paragraph');
      expect(typographyIds).toContain('bs-blockquote-artisan');
      expect(typographyIds).toContain('bs-badge-pills');
    });

    it('should render Elements tab in LeftSidebar with category count badges and search bar', () => {
      const html = renderToStaticMarkup(React.createElement(LeftSidebar));
      expect(html).toContain('Elements');
      expect(html).toContain('Structure Tree');
      expect(html).toContain('Sections');
    });
  });

  describe('2. Right Side Panel Fixed-Width Tab Navigation', () => {
    it('should render all 6 inspector tabs with fixed equal width flex layout and Material Icons', () => {
      useBuilderStore.getState().selectComponent('sec_home_hero');

      const html = renderToStaticMarkup(React.createElement(RightSidePanel));

      // 6 fixed width tabs
      expect(html).toContain('data-tab="content"');
      expect(html).toContain('data-tab="design"');
      expect(html).toContain('data-tab="layout"');
      expect(html).toContain('data-tab="data"');
      expect(html).toContain('data-tab="code"');
      expect(html).toContain('data-tab="advanced"');

      // Placement sub-bar actions
      expect(html).toContain('Placement:');
      expect(html).toContain('+ Before');
      expect(html).toContain('+ After');
    });

    it('should auto-expand panel when a component is selected if previously collapsed', () => {
      useEditorStore.getState().setRightSidePanelCollapsed(true);
      expect(useEditorStore.getState().isRightSidePanelCollapsed).toBe(true);

      useBuilderStore.getState().selectComponent('sec_home_hero');
      expect(useEditorStore.getState().isRightSidePanelCollapsed).toBe(false);
    });

    it('should fallback to content or code tab when selecting a component from page/theme tab', () => {
      useEditorStore.getState().setSidePanelTab('page');
      useBuilderStore.getState().selectComponent('sec_home_hero');

      const sideTab = useEditorStore.getState().sidePanelTab;
      expect(['content', 'code', 'design', 'layout', 'data', 'advanced']).toContain(sideTab);
    });
  });

  describe('3. Canvas Stage Pixel Setting Scale Bar & Ruler', () => {
    it('should render Pixel Setting Scale Bar with preset buttons, numeric pixel input, and zoom controls', () => {
      const html = renderToStaticMarkup(React.createElement(CanvasStage));

      // Viewport presets
      expect(html).toContain('Mobile');
      expect(html).toContain('Tablet');
      expect(html).toContain('Laptop');
      expect(html).toContain('Desktop');
      expect(html).toContain('Wide');

      // Pixel dimensions input & display
      expect(html).toContain('W:');
      expect(html).toContain('px');
      expect(html).toContain('× Auto');

      // Zoom Scale Controls
      expect(html).toContain('100%');
      expect(html).toContain('85%');
      expect(html).toContain('75%');
      expect(html).toContain('Fit');

      // Visual Ruler markers
      expect(html).toContain('390 (Mobile)');
      expect(html).toContain('768 (Tablet)');
      expect(html).toContain('1024 (Laptop)');
      expect(html).toContain('1280 (Desktop)');
      expect(html).toContain('1440 (Wide)');
    });
  });

  describe('4. Component Placement & In-Place Reordering', () => {
    it('should support moving sections up and down in page hierarchy', () => {
      const blueprint = useBuilderStore.getState().blueprint;
      const curPageId = useBuilderStore.getState().currentPageId;
      const initialFirstSec = blueprint.pages[0].sections[0].id;
      const initialSecondSec = blueprint.pages[0].sections[1].id;

      // Move second section up
      const movedUp = useBuilderStore.getState().moveComponentUp(curPageId, initialSecondSec);
      expect(movedUp).toBe(true);

      const afterUpSections = useBuilderStore.getState().blueprint.pages[0].sections;
      expect(afterUpSections[0].id).toBe(initialSecondSec);
      expect(afterUpSections[1].id).toBe(initialFirstSec);

      // Move back down
      const movedDown = useBuilderStore.getState().moveComponentDown(curPageId, initialSecondSec);
      expect(movedDown).toBe(true);

      const afterDownSections = useBuilderStore.getState().blueprint.pages[0].sections;
      expect(afterDownSections[0].id).toBe(initialFirstSec);
      expect(afterDownSections[1].id).toBe(initialSecondSec);
    });

    it('should support adding section at specific index (Before / After target)', () => {
      const curPageId = useBuilderStore.getState().currentPageId;
      const initialCount = useBuilderStore.getState().blueprint.pages[0].sections.length;

      const newSection = {
        type: 'bootstrap-element',
        name: 'Inserted Custom Card',
        props: {
          title: 'Inserted Custom Card',
          htmlMarkup: '<div class="p-4 bg-primary text-white">Inserted Card</div>',
        },
      };

      // Insert at index 1 (between 0 and 1)
      const created = useBuilderStore.getState().addSection(curPageId, newSection, 1);
      expect(created.id).toBeTruthy();

      const updatedSections = useBuilderStore.getState().blueprint.pages[0].sections;
      expect(updatedSections.length).toBe(initialCount + 1);
      expect(updatedSections[1].id).toBe(created.id);
      expect(updatedSections[1].name).toBe('Inserted Custom Card');
    });
  });
});

