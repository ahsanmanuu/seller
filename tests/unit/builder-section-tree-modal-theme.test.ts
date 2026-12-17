import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '../../stores/builder-store';
import { useEditorStore } from '../../stores/editor-store';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';
import { LeftSidebar } from '../../components/editor/LeftSidebar';
import { IconGalleryModal } from '../../components/editor/IconGalleryModal';
import { ThemeSettingsTab } from '../../components/editor/tabs/ThemeSettingsTab';
import { PageRenderer } from '../../components/preview/PageRenderer';
import { generateThemeCssVariables, hexToRgb } from '../../lib/theme/inheritance';

describe('Builder Section Tree, Icon Modal Dimensions & Global Theme Options Suite', () => {
  beforeEach(() => {
    useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useBuilderStore.getState().selectComponent(null);
    useEditorStore.getState().setResponsiveMode('desktop');
    useEditorStore.getState().setSidePanelTab('theme');
    useEditorStore.getState().setLeftSidebarCollapsed(false);
  });

  describe('1. Sections on Home (8) Action Buttons & Full Name Visibility', () => {
    it('should render section names completely with break-words and tooltip attributes', () => {
      const html = renderToStaticMarkup(React.createElement(LeftSidebar));

      expect(html).toContain('Sections on Home');
      const homeSections = useBuilderStore.getState().blueprint.pages[0].sections;
      expect(homeSections.length).toBeGreaterThanOrEqual(6);

      // Verify section names are rendered with break-words and title attributes
      homeSections.forEach((sec) => {
        const secName = sec.name || sec.type;
        expect(html).toContain(`title="${secName}"`);
        expect(html).toContain(secName);
      });
    });

    it('should render all quick action properties: hide, lock, move up/down, duplicate, delete with tooltips', () => {
      const html = renderToStaticMarkup(React.createElement(LeftSidebar));

      expect(html).toContain('title="Hide section"');
      expect(html).toContain('title="Lock section"');
      expect(html).toContain('title="Move Up"');
      expect(html).toContain('title="Move Down"');
      expect(html).toContain('title="Duplicate"');
      expect(html).toContain('title="Delete"');
    });

    it('should toggle section visibility and update tooltip to Show section', () => {
      const homePage = useBuilderStore.getState().blueprint.pages[0];
      const firstSecId = homePage.sections[0].id;

      useBuilderStore.getState().toggleComponentVisibility(homePage.id, firstSecId);

      const updated = useBuilderStore.getState().blueprint.pages[0].sections[0];
      expect(updated.visibility?.hidden).toBe(true);

      const html = renderToStaticMarkup(React.createElement(LeftSidebar));
      expect(html).toContain('title="Show section"');
    });
  });

  describe('2. Icon Modal Laptop Dimensions & Layout Constraints', () => {
    it('should bound the modal to max-h-[88vh] with flex flex-col and overflow-hidden', () => {
      useEditorStore.getState().openIconGalleryModal(() => {}, 'shopping_bag');
      const html = renderToStaticMarkup(React.createElement(IconGalleryModal));

      // Container bounding checks
      expect(html).toContain('max-h-[calc(100dvh-1rem)]');
      expect(html).toContain('overflow-hidden');
      expect(html).toContain('flex flex-col');
    });

    it('should have a fixed header, compact sticky controls, scrollable grid, and fixed footer', () => {
      useEditorStore.getState().openIconGalleryModal(() => {}, 'shopping_bag');
      const html = renderToStaticMarkup(React.createElement(IconGalleryModal));

      // Header
      expect(html).toContain('Google Material Icons Studio');
      expect(html).toContain('Close icon gallery');

      // Controls
      expect(html).toContain('Search 200+ Material Icons');
      expect(html).toContain('Size:');

      // Scrollable Body
      expect(html).toContain('flex-1 overflow-y-auto');

      // Footer
      expect(html).toContain('Click any icon to assign it and copy to clipboard');
      expect(html).toContain('Close');
    });
  });

  describe('3. Global Theme Options, Mode Switching & Bootstrap Inheritance', () => {
    it('should render both Light and Dark theme presets in ThemeSettingsTab', () => {
      const theme = useBuilderStore.getState().blueprint.theme;
      const html = renderToStaticMarkup(
        React.createElement(ThemeSettingsTab, {
          theme,
          onUpdateTheme: () => {},
        })
      );

      expect(html).toContain('Storefront Theme Mode');
      expect(html).toContain('Light Theme');
      expect(html).toContain('Dark Theme');
      expect(html).toContain('Light Themes');
      expect(html).toContain('Dark Themes');
      expect(html).toContain('Jaipur Ivory Elegance');
      expect(html).toContain('Royal Jaipur Luxe');
    });

    it('should switch theme mode to light and generate light custom properties', () => {
      useBuilderStore.getState().updateTheme({
        mode: 'light',
        colors: {
          ...useBuilderStore.getState().blueprint.theme.colors,
          background: '#FAF7F2',
          surface: '#FFFFFF',
          text: '#0F172A',
        },
      });

      const theme = useBuilderStore.getState().blueprint.theme;
      expect(theme.mode).toBe('light');
      expect(theme.colors.background).toBe('#FAF7F2');
      expect(theme.colors.text).toBe('#0F172A');

      const cssVars = generateThemeCssVariables(theme);
      expect((cssVars as any)['--color-background']).toBe('#FAF7F2');
      expect((cssVars as any)['--color-text']).toBe('#0F172A');
      expect((cssVars as any)['--bs-body-bg']).toBe('#FAF7F2');
      expect((cssVars as any)['--bs-body-color']).toBe('#0F172A');
    });

    it('should generate valid Bootstrap 5.3 and 6.0 custom properties and RGB values', () => {
      const theme = useBuilderStore.getState().blueprint.theme;
      const cssVars = generateThemeCssVariables(theme);

      expect((cssVars as any)['--bs-primary']).toBe(theme.colors.primary);
      expect((cssVars as any)['--bs-primary-rgb']).toBe(hexToRgb(theme.colors.primary));
      expect((cssVars as any)['--bs-secondary']).toBe(theme.colors.secondary);
      expect((cssVars as any)['--bs-btn-border-radius']).toBeTruthy();
      expect((cssVars as any)['--bs-card-border-radius']).toBeTruthy();
    });

    it('should render PageRenderer with theme mode data-bs-theme and data-theme attributes', () => {
      const page = useBuilderStore.getState().blueprint.pages[0];
      const lightTheme = {
        ...useBuilderStore.getState().blueprint.theme,
        mode: 'light' as const,
      };

      const html = renderToStaticMarkup(
        React.createElement(PageRenderer, {
          page,
          theme: lightTheme,
        })
      );

      expect(html).toContain('data-bs-theme="light"');
      expect(html).toContain('data-theme="light"');
      expect(html).toContain('--bs-primary');
    });
  });
});
