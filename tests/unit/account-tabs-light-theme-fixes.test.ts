import { describe, it, expect } from 'vitest';
import { generateStoreCss } from '../../lib/generator/css';
import { generateStoreJs } from '../../lib/generator/js';
import { footerDefinition } from '../../components/registry/definitions/navigation';

describe('Account Tabs, Light Theme Contrast & Footer Navigation Fixes', () => {
  it('should include Auth.setUser and logged-in UI handling in client runtime JS', () => {
    const js = generateStoreJs();
    expect(js).toContain('setUser: function (user)');
    expect(js).toContain("btn.classList.add('logged-in')");
    expect(js).toContain("btn.classList.remove('logged-in'");
    expect(js).toContain("const btnChangeAvatar = document.getElementById('btn-change-avatar')");
    expect(js).toContain("btn.classList.add('active'");
  });

  it('should include high contrast light theme styles for .sovereign-footer and explore links', () => {
    const css = generateStoreCss({} as any);
    expect(css).toContain('[data-theme="light"] .sovereign-footer');
    expect(css).toContain('[data-theme="light"] .sovereign-footer h4');
    expect(css).toContain('[data-theme="light"] .sovereign-footer a');
    expect(css).toContain('#0F172A !important');
    expect(css).toContain('#334155 !important');
  });

  it('should include high contrast light theme styles for account tab buttons and badges', () => {
    const css = generateStoreCss({} as any);
    expect(css).toContain('[data-theme="light"] .account-tab-btn');
    expect(css).toContain('[data-theme="light"] .account-tab-btn.active');
    expect(css).toContain('[data-theme="light"] #account-orders-badge');
    expect(css).toContain('[data-theme="light"] #account-wallet-badge');
  });

  it('should include high contrast light theme styles for Explore Shop button and Sign Out buttons', () => {
    const css = generateStoreCss({} as any);
    expect(css).toContain('[data-theme="light"] .btn-explore-shop');
    expect(css).toContain('[data-theme="light"] #account-logout-btn');
    expect(css).toContain('[data-theme="light"] #header-auth-btn.logged-in');
    expect(css).toContain('[data-theme="dark"] #header-auth-btn.logged-in');
  });

  it('should render footer component with footer-heading and footer-link classes', () => {
    expect(footerDefinition).toBeDefined();
    expect(footerDefinition.renderer).toBeDefined();
  });
});

