import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Editor Modals Vertical Containment & Multi-Screen Responsiveness', () => {
  const iconGalleryModalPath = path.resolve(process.cwd(), 'components/editor/IconGalleryModal.tsx');
  const addSectionModalPath = path.resolve(process.cwd(), 'components/editor/AddSectionModal.tsx');
  const addPageModalPath = path.resolve(process.cwd(), 'components/editor/AddPageModal.tsx');
  const keyboardShortcutsModalPath = path.resolve(process.cwd(), 'components/editor/KeyboardShortcutsModal.tsx');

  describe('Google Material Icons Studio (IconGalleryModal)', () => {
    const fileContent = fs.readFileSync(iconGalleryModalPath, 'utf-8');

    it('should clamp vertical height to 100dvh safe bounds on all screen sizes', () => {
      expect(fileContent).toContain('max-h-[calc(100dvh-1rem)]');
      expect(fileContent).toContain('sm:max-h-[calc(100dvh-2rem)]');
      expect(fileContent).toContain('h-[min(88vh,calc(100dvh-1rem))]');
    });

    it('should have outer overlay with overflow-y-auto and overscroll-contain so headers are never lost', () => {
      expect(fileContent).toContain('overflow-y-auto overscroll-contain');
      expect(fileContent).toContain('my-auto');
    });

    it('should have flex-col layout with shrink-0 header and footer and min-h-0 scrollable body', () => {
      expect(fileContent).toContain('flex flex-col overflow-hidden');
      expect(fileContent).toContain('flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-3.5 sm:px-4 py-2 sm:py-2.5 shrink-0');
      expect(fileContent).toContain('flex-1 overflow-y-auto min-h-0');
      expect(fileContent).toContain('border-t border-slate-200 dark:border-slate-800 text-xs shrink-0');
    });

    it('should keep size slider bar compact on mobile by hiding preset pills on small screens', () => {
      expect(fileContent).toContain('hidden sm:flex items-center gap-1 shrink-0');
      expect(fileContent).not.toContain('flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl');
    });
  });

  describe('Add Section to Home / Page Modal (AddSectionModal)', () => {
    const fileContent = fs.readFileSync(addSectionModalPath, 'utf-8');

    it('should clamp vertical height to 100dvh safe bounds on all screen sizes', () => {
      expect(fileContent).toContain('max-h-[calc(100dvh-1rem)]');
      expect(fileContent).toContain('sm:max-h-[calc(100dvh-2rem)]');
      expect(fileContent).toContain('h-[min(88vh,calc(100dvh-1rem))]');
    });

    it('should have outer overlay with overflow-y-auto and overscroll-contain', () => {
      expect(fileContent).toContain('overflow-y-auto overscroll-contain');
      expect(fileContent).toContain('my-auto');
    });

    it('should have flex-col structure with shrink-0 header/toolbar and internal scrolling templates grid', () => {
      expect(fileContent).toContain('flex flex-col overflow-hidden');
      expect(fileContent).toContain('flex items-center justify-between bg-slate-50 dark:bg-slate-900/60 shrink-0');
      expect(fileContent).toContain('flex-1 min-h-0 overflow-y-auto');
      expect(fileContent).toContain('border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-[11px] text-slate-500 shrink-0');
    });

    it('should have responsive padding on mobile/tablet to conserve vertical real estate', () => {
      expect(fileContent).toContain('px-3.5 sm:px-6 py-2.5 sm:py-3.5');
      expect(fileContent).toContain('p-2.5 sm:p-4 overscroll-contain');
    });
  });

  describe('Add Storefront Page & Keyboard Shortcuts Modals', () => {
    const pageModalContent = fs.readFileSync(addPageModalPath, 'utf-8');
    const shortcutsModalContent = fs.readFileSync(keyboardShortcutsModalPath, 'utf-8');

    it('AddPageModal should be clamped within 100dvh and support scrolling', () => {
      expect(pageModalContent).toContain('max-h-[calc(100dvh-1rem)]');
      expect(pageModalContent).toContain('overflow-y-auto overscroll-contain');
    });

    it('KeyboardShortcutsModal should be clamped within 100dvh and support scrolling', () => {
      expect(shortcutsModalContent).toContain('max-h-[calc(100dvh-1rem)]');
      expect(shortcutsModalContent).toContain('overflow-y-auto overscroll-contain');
    });
  });
});

