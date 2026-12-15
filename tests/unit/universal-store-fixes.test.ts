import { describe, it, expect } from 'vitest';
import { generateStoreCss } from '../../lib/generator/css';
import { generateStoreJs } from '../../lib/generator/js';
import { headerDefinition, footerDefinition } from '../../components/registry/definitions/navigation';

describe('Universal Storefront Engine - Multi-Store & Theme Alignment Fixes', () => {
  it('should isolate localStorage keys per store slug in generated client JS runtime', () => {
    const js = generateStoreJs();
    expect(js).toContain('function getStoreSlug()');
    expect(js).toContain('function getStoreKey(baseKey)');
    expect(js).toContain("get STORAGE_KEY() { return getStoreKey('sovereign_cart_items'); }");
    expect(js).toContain("get TOKEN_KEY() { return getStoreKey('sovereign_auth_token'); }");
    expect(js).toContain("get USER_KEY() { return getStoreKey('sovereign_auth_user'); }");
    expect(js).toContain("localStorage.getItem(getStoreKey('sovereign_wishlist'))");
    expect(js).toContain("localStorage.getItem(getStoreKey('sovereign_wallet'))");
    expect(js).toContain("localStorage.getItem(getStoreKey('sovereign_orders'))");
    expect(js).toContain("localStorage.getItem(getStoreKey('sovereign_addresses'))");
  });

  it('should ensure wishlist defaults to empty array without false-positive sample items', () => {
    const js = generateStoreJs();
    // Verify initWishlistSystem defaults to empty list
    expect(js).toContain("function getWishlist() {");
    expect(js).toContain("const stored = localStorage.getItem(getStoreKey('sovereign_wishlist'));");
    expect(js).toContain("if (stored) return JSON.parse(stored);");
    // Ensure sample_prod_1 is NOT hardcoded as a fallback
    expect(js).not.toContain("sample_prod_1");
  });

  it('should provide complete Light Theme styling for wallet hero card and cashback perk', () => {
    const css = generateStoreCss({} as any);
    // Wallet Hero Card in Light Theme
    expect(css).toContain('[data-theme="light"] .wallet-hero-card');
    expect(css).toContain('background-image: linear-gradient(135deg, #FFFFFF 0%, #F0FDF4 100%) !important;');
    expect(css).toContain('border: 1px solid #A7F3D0 !important;');
    expect(css).toContain('#0F172A !important;');

    // 5% Cashback Perk Badge in Light Theme
    expect(css).toContain('[data-theme="light"] .wallet-perk-badge');
    expect(css).toContain('background: #ECFDF5 !important;');
    expect(css).toContain('border: 1px solid #6EE7B7 !important;');
    expect(css).toContain('#065F46 !important;');
    expect(css).toContain('#047857 !important;');

    // Wallet display balance and titles
    expect(css).toContain('[data-theme="light"] #wallet-display-balance');
    expect(css).toContain('#059669 !important;');
    expect(css).toContain('[data-theme="light"] #account-pane-wallet h3');
  });

  it('should provide high-contrast button styling in both Light and Dark themes', () => {
    const css = generateStoreCss({} as any);
    // Light Theme Auth / Sign In buttons
    expect(css).toContain('[data-theme="light"] #header-auth-btn');
    expect(css).toContain('background-color: #FFFFFF !important;');
    expect(css).toContain('border: 1px solid #CBD5E1 !important;');
    expect(css).toContain('[data-theme="light"] #account-login-prompt-btn');
    expect(css).toContain('background-color: #10B981 !important;');

    // Light Theme Sign Out button
    expect(css).toContain('[data-theme="light"] #account-logout-btn');
    expect(css).toContain('background-color: #FEF2F2 !important;');
    expect(css).toContain('color: #B91C1C !important;');

    // Dark Theme Explicit Borders for Search and Buttons
    expect(css).toContain('[data-theme="dark"] .sovereign-header-search');
    expect(css).toContain('border: 1px solid #334155 !important;');
    expect(css).toContain('[data-theme="dark"] #header-auth-btn');
    expect(css).toContain('[data-theme="dark"] #header-wishlist-btn');
    expect(css).toContain('[data-theme="dark"] .cart-icon-btn');
  });

  it('should include responsive mobile alignment rules (<640px)', () => {
    const css = generateStoreCss({} as any);
    expect(css).toContain('@media (max-width: 639px)');
    expect(css).toContain('.sovereign-header .shrink-0');
    expect(css).toContain('flex-wrap: nowrap !important;');
    expect(css).toContain('.wallet-hero-card');
    expect(css).toContain('padding: 16px !important;');
    expect(css).toContain('.sovereign-footer');
    expect(css).toContain('text-align: left !important;');
    expect(css).toContain('.sovereign-footer .footer-bottom');
    expect(css).toContain('flex-direction: column !important;');
  });

  it('should ensure header popmenu defaults to Guest Visitor state', () => {
    const dummyNode: any = {
      id: 'hdr_test',
      type: 'header',
      props: {
        logoText: 'Test Store',
        showUserAccount: true,
        showCart: true,
      },
      styles: {},
    };
    const html = headerDefinition.exportTemplate!(dummyNode);
    expect(html).toContain('Guest Visitor');
    expect(html).toContain('Sign in to access your orders &amp; wallet');
    expect(html).toContain('id="popmenu-verified-badge" class="hidden');
    expect(html).toContain('id="popmenu-wallet-badge"');
    expect(html).toContain('₹0');
  });

  it('should render pro-grade diamond badge for shopping card recommendations instead of auto_awesome', () => {
    const css = generateStoreCss({} as any);
    expect(css).toContain('.cart-drawer-sugg-icon-badge');
    expect(css).toContain('[data-theme="light"] .cart-drawer-sugg-icon-badge');
    expect(css).toContain('.cart-page-sugg-icon-badge');
    expect(css).toContain('[data-theme="light"] .cart-page-sugg-icon-badge');

    // Trust row icons
    expect(css).toContain('.cart-drawer-trust-row .material-symbols-outlined');
  });
});
