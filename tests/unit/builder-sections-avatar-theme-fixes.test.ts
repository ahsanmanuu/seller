import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '../../stores/builder-store';
import { useEditorStore } from '../../stores/editor-store';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';
import { LeftSidebar } from '../../components/editor/LeftSidebar';
import { AddSectionModal } from '../../components/editor/AddSectionModal';
import { generateStoreCss } from '../../lib/generator/css';

describe('Builder Sections, Avatar Upload & Dynamic Theme Contrast Suite', () => {
  describe('1. LeftSidebar & AddSectionModal Horizontal Layout & Non-Wrapping Section Names', () => {
    it('LeftSidebar tree node label should use truncate whitespace-nowrap and not break-words', () => {
      useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
      useEditorStore.getState().setLeftSidebarCollapsed(false);

      const html = renderToStaticMarkup(React.createElement(LeftSidebar));

      expect(html).toContain('Sections on Home');
      // Verify tree node contains truncate and whitespace-nowrap
      expect(html).toContain('truncate whitespace-nowrap overflow-hidden text-ellipsis');
      // Ensure the "Sections on Home" header card is rendered with clear styling
      expect(html).toContain('bg-slate-50/90 dark:bg-slate-900/50');
      expect(html).toContain('Add Section');
    });

    it('LeftSidebar source file should not use break-words on section node names', () => {
      const leftSidebarSource = fs.readFileSync(
        path.join(process.cwd(), 'components/editor/LeftSidebar.tsx'),
        'utf-8'
      );

      // Verify renderTreeNode label container does not have break-words
      expect(leftSidebarSource).not.toMatch(/renderTreeNode[\s\S]*?span className="[^"]*break-words[^"]*"/);
      expect(leftSidebarSource).toContain('truncate whitespace-nowrap overflow-hidden text-ellipsis flex-1 min-w-0');
      expect(leftSidebarSource).toContain('font-semibold');
    });

    it('AddSectionModal should have truncate whitespace-nowrap on section titles to avoid vertical letter stacking', () => {
      const addSectionSource = fs.readFileSync(
        path.join(process.cwd(), 'components/editor/AddSectionModal.tsx'),
        'utf-8'
      );

      expect(addSectionSource).toContain('truncate whitespace-nowrap');
      expect(addSectionSource).toContain('flex-1 min-w-0');
    });
  });

  describe('2. CSS Generator Theme Contrast & Syntax Validation', () => {
    const css = generateStoreCss(sampleStoreBlueprint.theme);

    it('should not contain unescaped slashes in CSS class selectors that cause browser parse rejection', () => {
      // Browsers reject .bg-emerald-950/60 as a syntax error unless escaped as \/
      expect(css).not.toContain('.bg-emerald-950/60');
      expect(css).not.toContain('.border-slate-800/80');
      expect(css).not.toContain('.bg-slate-900/60');
      expect(css).not.toContain('.bg-slate-950/40');
    });

    it('should contain high-contrast light theme rules for 5% Cashback Perk Badge', () => {
      expect(css).toContain('[data-theme="light"] .wallet-perk-badge');
      expect(css).toContain('#ECFDF5');
      expect(css).toContain('#6EE7B7');
      expect(css).toContain('#065F46');
      expect(css).toContain('#047857');
    });

    it('should contain high-contrast light theme rules for Sign Out buttons', () => {
      expect(css).toContain('[data-theme="light"] #account-logout-btn');
      expect(css).toContain('[data-theme="light"] #auth-modal-signout-btn');
      expect(css).toContain('[data-theme="light"] #popmenu-logout-btn');
      expect(css).toContain('[data-theme="light"] .btn-signout');
      // High contrast crimson #B91C1C on soft blush #FEF2F2
      expect(css).toContain('#FEF2F2');
      expect(css).toContain('#FECACA');
      expect(css).toContain('#B91C1C');
    });

    it('should contain high-contrast dark theme rules for Sign Out buttons', () => {
      expect(css).toContain('[data-theme="dark"] #account-logout-btn');
      expect(css).toContain('[data-theme="dark"] #auth-modal-signout-btn');
      expect(css).toContain('[data-theme="dark"] .btn-signout');
      // Luminous rose #FDA4AF
      expect(css).toContain('#FDA4AF');
    });

    it('should contain dynamic theme rules for Sign In buttons in light and dark modes', () => {
      expect(css).toContain('[data-theme="light"] #header-auth-btn');
      expect(css).toContain('[data-theme="light"] #auth-tab-btn-signin');
      expect(css).toContain('[data-theme="light"] #auth-modal-signin-submit');
      expect(css).toContain('[data-theme="dark"] #header-auth-btn');
      expect(css).toContain('[data-theme="dark"] #auth-modal-signin-submit');
    });

    it('should enforce circular aspect-square avatar rules in CSS', () => {
      expect(css).toContain('#account-avatar-badge');
      expect(css).toContain('.account-avatar-circle');
      expect(css).toContain('#profile-avatar-preview');
      expect(css).toContain('#auth-modal-profile-avatar');
      expect(css).toContain('#popmenu-avatar');
      expect(css).toContain('border-radius: 9999px !important');
      expect(css).toContain('aspect-ratio: 1 / 1 !important');
      expect(css).toContain('overflow: hidden !important');
    });
  });

  describe('3. Generator HTML & JS User Avatar & Photo Upload Support', () => {
    const htmlSource = fs.readFileSync(
      path.join(process.cwd(), 'lib/generator/html.ts'),
      'utf-8'
    );
    const jsSource = fs.readFileSync(
      path.join(process.cwd(), 'lib/generator/js.ts'),
      'utf-8'
    );

    it('html.ts should have circular avatar badge, photo upload input and preview elements', () => {
      expect(htmlSource).toContain('id="account-avatar-badge"');
      expect(htmlSource).toContain('id="account-avatar-file-input"');
      expect(htmlSource).toContain('id="btn-change-avatar"');
      expect(htmlSource).toContain('id="profile-avatar-preview"');
      expect(htmlSource).toContain('id="btn-upload-avatar-file"');
      expect(htmlSource).toContain('id="btn-remove-avatar"');
      expect(htmlSource).toContain('btn-signout');
    });

    it('js.ts should implement renderAvatarVisuals and handle photo upload with FileReader', () => {
      expect(jsSource).toContain('function renderAvatarVisuals(avatarUrl, userName)');
      expect(jsSource).toContain('account-avatar-file-input');
      expect(jsSource).toContain('btn-upload-avatar-file');
      expect(jsSource).toContain('btn-remove-avatar');
      expect(jsSource).toContain('FileReader');
      expect(jsSource).toContain('readAsDataURL');
      expect(jsSource).toContain('/api/auth/buyer/me');
    });
  });

  describe('4. Database Schema Buyer Avatar Persistence', () => {
    it('prisma/schema.prisma should define avatar field on BuyerAccount', () => {
      const prismaSchema = fs.readFileSync(
        path.join(process.cwd(), 'prisma/schema.prisma'),
        'utf-8'
      );
      expect(prismaSchema).toContain('model BuyerAccount');
      expect(prismaSchema).toMatch(/model BuyerAccount\s*\{[\s\S]*?avatar\s+String\?/);
    });
  });
});
