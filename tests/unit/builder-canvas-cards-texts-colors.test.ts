import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StyleOverrideSchema } from '../../lib/schemas/blueprint';
import { convertStylesToCss } from '../../components/registry/helpers';
import { useBuilderStore } from '../../stores/builder-store';
import { useEditorStore } from '../../stores/editor-store';
import { ContentTab } from '../../components/editor/tabs/ContentTab';
import { DesignTab } from '../../components/editor/tabs/DesignTab';
import { CanvasComponentToolbar } from '../../components/editor/CanvasComponentToolbar';
import { productGridDefinition, productCardDefinition } from '../../components/registry/definitions/commerce';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';

describe('Builder Canvas: Cards & Texts Color Changing Properties', () => {
  beforeEach(() => {
    useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useEditorStore.getState().setSidePanelTab('content');
    useEditorStore.getState().setRightSidePanelCollapsed(false);
  });

  it('validates card and text color properties in StyleOverrideSchema', () => {
    const validStyles = {
      cardBgColor: '#0F172A',
      cardColor: '#F8FAFC',
      cardBorderColor: '#10B981',
      headingColor: '#F59E0B',
      textColor: '#E2E8F0',
      mutedColor: '#94A3B8',
      accentColor: '#10B981',
      cardRadius: '16px',
      cardShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
      cardPadding: '20px',
    };

    const parsed = StyleOverrideSchema.parse(validStyles);
    expect(parsed.cardBgColor).toBe('#0F172A');
    expect(parsed.cardColor).toBe('#F8FAFC');
    expect(parsed.cardBorderColor).toBe('#10B981');
    expect(parsed.headingColor).toBe('#F59E0B');
    expect(parsed.textColor).toBe('#E2E8F0');
    expect(parsed.mutedColor).toBe('#94A3B8');
    expect(parsed.accentColor).toBe('#10B981');
    expect(parsed.cardRadius).toBe('16px');
    expect(parsed.cardShadow).toBe('0 10px 25px -5px rgba(0,0,0,0.5)');
    expect(parsed.cardPadding).toBe('20px');
  });

  it('convertStylesToCss maps card and typography styles to CSS custom variables', () => {
    const css = convertStylesToCss({
      cardBgColor: '#064E3B',
      cardBorderColor: '#059669',
      cardColor: '#ECFDF5',
      headingColor: '#34D399',
      textColor: '#A7F3D0',
      mutedColor: '#6EE7B7',
      accentColor: '#F59E0B',
      cardRadius: '12px',
      cardShadow: '0 4px 6px rgba(0,0,0,0.4)',
      cardPadding: '16px',
    });

    expect((css as any)['--card-bg']).toBe('#064E3B');
    expect((css as any)['--card-border']).toBe('#059669');
    expect((css as any)['--card-color']).toBe('#ECFDF5');
    expect((css as any)['--heading-color']).toBe('#34D399');
    expect((css as any)['--text-color']).toBe('#A7F3D0');
    expect((css as any)['--muted-color']).toBe('#6EE7B7');
    expect((css as any)['--accent-color']).toBe('#F59E0B');
    expect((css as any)['--card-radius']).toBe('12px');
    expect((css as any)['--card-shadow']).toBe('0 4px 6px rgba(0,0,0,0.4)');
    expect((css as any)['--card-padding']).toBe('16px');
  });

  it('updates component styles reactively in builderStore', () => {
    const store = useBuilderStore.getState();
    const curPageId = store.currentPageId || 'page_home';
    const firstSection = store.blueprint.pages.find((p) => p.id === curPageId)?.sections[0];
    expect(firstSection).toBeDefined();

    store.updateComponentStyles(curPageId, firstSection!.id, {
      cardBgColor: '#020617',
      cardBorderColor: '#3B82F6',
      headingColor: '#60A5FA',
      textColor: '#BFDBFE',
      accentColor: '#F59E0B',
    });

    const updatedNode = store.findComponent(firstSection!.id, curPageId);
    expect(updatedNode?.styles.cardBgColor).toBe('#020617');
    expect(updatedNode?.styles.cardBorderColor).toBe('#3B82F6');
    expect(updatedNode?.styles.headingColor).toBe('#60A5FA');
    expect(updatedNode?.styles.textColor).toBe('#BFDBFE');
    expect(updatedNode?.styles.accentColor).toBe('#F59E0B');
  });

  it('renders quick color controls on CanvasComponentToolbar directly above element', () => {
    const mockNode: any = {
      id: 'test-node-1',
      type: 'product-grid',
      name: 'Product Grid',
      props: {},
      styles: {
        cardBgColor: '#0F172A',
        color: '#FFFFFF',
        borderColor: '#1E293B',
      },
    };

    const html = renderToStaticMarkup(
      React.createElement(CanvasComponentToolbar, {
        node: mockNode,
        label: 'Product Grid',
      })
    );

    // Verify text color picker icon (A)
    expect(html).toContain('Change Text Color');
    // Verify background / card fill picker icon
    expect(html).toContain('Change Card / Background Fill');
    expect(html).toContain('format_color_fill');
    // Verify border color picker
    expect(html).toContain('Change Border Color');
    expect(html).toContain('border_color');
    // Verify transparent toggle
    expect(html).toContain('Toggle No Fill (Transparent)');
  });

  it('renders Card & Text Colors section in ContentTab and DesignTab side panel inspector', async () => {
    const mockNode: any = {
      id: 'test-node-2',
      type: 'product-grid',
      name: 'Product Grid',
      props: {
        title: 'Curated Artisan Treasures',
      },
      styles: {
        cardBgColor: '#064E3B',
        headingColor: '#F59E0B',
        textColor: '#FFFFFF',
      },
    };

    const html = renderToStaticMarkup(
      React.createElement(ContentTab, {
        node: mockNode,
        pageId: 'page_home',
        onUpdateProps: () => {},
        onUpdateStyles: () => {},
      })
    );

    expect(html).toContain('Colors, typography &amp; card shape');
    expect(html).toContain('Style in Design');

    const { DesignTab } = await import('../../components/editor/tabs/DesignTab');
    const designHtml = renderToStaticMarkup(
      React.createElement(DesignTab, {
        node: mockNode,
        onUpdateProps: () => {},
        onUpdateStyles: () => {},
      })
    );
    expect(designHtml).toContain('Primary Text Color');
    expect(designHtml).toContain('Heading Color');
    expect(designHtml).toContain('Card Border Color');
    expect(designHtml).toContain('Accent / Price Color');
  });

  it('renders comprehensive Card & Typography Color properties in DesignTab', () => {
    const mockNode: any = {
      id: 'test-node-3',
      type: 'product-card',
      name: 'Product Card',
      props: {},
      styles: {
        cardBgColor: '#0F172A',
        headingColor: '#34D399',
        textColor: '#E2E8F0',
        mutedColor: '#94A3B8',
        accentColor: '#10B981',
        cardBorderColor: '#1E293B',
        cardPadding: '16px',
        cardShadow: '0 4px 6px rgba(0,0,0,0.4)',
      },
    };

    const html = renderToStaticMarkup(
      React.createElement(DesignTab, {
        node: mockNode,
        onUpdateStyles: () => {},
      })
    );

    expect(html).toContain('Primary Text Color');
    expect(html).toContain('Heading Color');
    expect(html).toContain('Muted / Subtitle Color');
    expect(html).toContain('Accent / Price Color');
    expect(html).toContain('Card Surface Fill Color');
    expect(html).toContain('Card Border Color');
    expect(html).toContain('Card Padding');
    expect(html).toContain('Card Shadow');
  });

  it('renders product-grid with custom card, heading, and text colors', () => {
    const mockNode: any = {
      id: 'grid-1',
      type: 'product-grid',
      name: 'Featured Masterpieces',
      props: {
        title: 'Masterpiece Collection',
        subtitle: 'Rare handmade treasures',
      },
      styles: {
        cardBgColor: '#020617',
        cardBorderColor: '#3B82F6',
        headingColor: '#F59E0B',
        mutedColor: '#60A5FA',
        accentColor: '#10B981',
      },
    };

    const mockDataContext = {
      products: [
        {
          id: 'p1',
          name: 'Royal Banarasi Silk Saree',
          price: 2699700,
          category: 'Textiles',
          images: ['https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=600'],
        },
      ],
    };

    const Renderer = productGridDefinition.renderer;
    const html = renderToStaticMarkup(
      React.createElement(Renderer, {
        node: mockNode,
        dataContext: mockDataContext,
      })
    );

    expect(html).toContain('Masterpiece Collection');
    expect(html).toContain('color:#F59E0B');
    expect(html).toContain('color:#60A5FA');
    expect(html).toContain('background-color:#020617');
    expect(html).toContain('border-color:#3B82F6');
    expect(html).toContain('Royal Banarasi Silk Saree');
    expect(html).toContain('color:#10B981');
  });
});
