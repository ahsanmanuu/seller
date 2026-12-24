import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '../../stores/builder-store';
import { useEditorStore } from '../../stores/editor-store';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';
import { IconGalleryModal } from '../../components/editor/IconGalleryModal';
import { AddSectionModal } from '../../components/editor/AddSectionModal';
import { AddPageModal } from '../../components/editor/AddPageModal';
import { KeyboardShortcutsModal } from '../../components/editor/KeyboardShortcutsModal';
import { TopToolbar } from '../../components/editor/TopToolbar';

describe('Builder Modals Height Clamping & Wide Concierge Menu Suite', () => {
  beforeEach(() => {
    useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useEditorStore.getState().closeIconGalleryModal();
    useEditorStore.getState().closeAddSectionModal();
    useEditorStore.getState().closeAddPageModal();
    useEditorStore.getState().setResponsiveMode('desktop');
  });

  describe('1. IconGalleryModal Screen Height Clamping & Scrollability', () => {
    it('should be clamped to h-[88vh] max-h-[88vh] with internal scrolling container', () => {
      useEditorStore.getState().openIconGalleryModal(() => {}, 'shopping_bag');
      const html = renderToStaticMarkup(React.createElement(IconGalleryModal));

      // Container strict height clamping & overflow hidden
      expect(html).toContain('h-[min(88vh,calc(100dvh-1rem))]');
      expect(html).toContain('max-h-[calc(100dvh-1rem)]');
      expect(html).toContain('overflow-hidden');
      expect(html).toContain('flex flex-col');

      // Internal scroll container with min-h-0 and overscroll-contain
      expect(html).toContain('flex-1 overflow-y-auto min-h-0');
      expect(html).toContain('overscroll-contain');

      // Header, controls, and footer presence
      expect(html).toContain('Google Material Icons Studio');
      expect(html).toContain('Search 200+ Material Icons');
      expect(html).toContain('Click any icon to assign it and copy to clipboard');
    });
  });

  describe('2. AddSectionModal Screen Height Clamping & Scrollability', () => {
    it('should be clamped to h-[88vh] max-h-[88vh] with smooth internal scroll', () => {
      useEditorStore.getState().openAddSectionModal({ parentId: null });
      const html = renderToStaticMarkup(React.createElement(AddSectionModal));

      // Strict height clamping to avoid exceeding screen height on any display
      expect(html).toContain('h-[min(88vh,calc(100dvh-1rem))]');
      expect(html).toContain('max-h-[calc(100dvh-1rem)]');
      expect(html).toContain('overflow-hidden');
      expect(html).toContain('flex flex-col');

      // Scrollable internal templates grid
      expect(html).toContain('flex-1 min-h-0 overflow-y-auto');
      expect(html).toContain('overscroll-contain');

      // Sections & categories
      expect(html).toContain('Add Section to Home');
      expect(html).toContain('Search sections');
      expect(html).toContain('All Sections');
      expect(html).toContain('templates available');
    });
  });

  describe('3. Wide Concierge & Enquiries Popup Menu in TopToolbar', () => {
    it('should render an untruncated trigger button and a wide structured dropdown menu', () => {
      const html = renderToStaticMarkup(React.createElement(TopToolbar));

      // Trigger button should have support_agent icon and untruncated label
      expect(html).toContain('support_agent');
      expect(html).toContain('Concierge<span');
      expect(html).toContain('&amp; Enquiries');

      // Wide dropdown width (sm:w-[440px] md:w-[470px])
      expect(html).toContain('sm:w-[440px]');
      expect(html).toContain('md:w-[470px]');

      // Hub Header Banner
      expect(html).toContain('Concierge &amp; Storefront Hub');
      expect(html).toContain('Customer inquiries, AI assistants &amp; live preview tools');
      expect(html).toContain('Live Hub');

      // Structured Sections
      expect(html).toContain('Customer &amp; AI Concierge');
      expect(html).toContain('Customer Enquiries Inbox');
      expect(html).toContain('AI Concierge Studio');
      expect(html).toContain('Artisan AI Copilot');

      // Previews & Production
      expect(html).toContain('Dual Storefront Previews');
      expect(html).toContain('Interactive Draft Preview');
      expect(html).toContain('Live Published Storefront');
      expect(html).toContain('Live ⚡');

      // Quick Tools Grid
      expect(html).toContain('Workspace Controls &amp; Tools');
      expect(html).toContain('Left Tree');
      expect(html).toContain('Inspector');
      expect(html).toContain('Float Mode');
      expect(html).toContain('Icon Studio');
      expect(html).toContain('Keyboard Shortcuts Guide');
    });
  });

  describe('4. AddPageModal & KeyboardShortcutsModal Height Bounding', () => {
    it('should clamp AddPageModal and KeyboardShortcutsModal to max-h-[88vh]', () => {
      useEditorStore.getState().openAddPageModal();
      const pageHtml = renderToStaticMarkup(React.createElement(AddPageModal));
      expect(pageHtml).toContain('max-h-[calc(100dvh-1rem)]');
      expect(pageHtml).toContain('overflow-y-auto');

      const shortcutsHtml = renderToStaticMarkup(
        React.createElement(KeyboardShortcutsModal, { isOpen: true, onClose: () => {} })
      );
      expect(shortcutsHtml).toContain('max-h-[calc(100dvh-1rem)]');
      expect(shortcutsHtml).toContain('overflow-y-auto');
    });
  });
});

