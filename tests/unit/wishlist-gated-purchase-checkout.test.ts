import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { generateStoreJs } from '../../lib/generator/js';
import { loginBuyer } from '../../lib/auth/buyer-auth';

describe('Wishlist Gated Purchase, Auth Modal & Checkout Completion Suite', () => {
  it('should enforce that added wishlist items can only be purchased after signin/register', () => {
    const js = generateStoreJs();

    // 1. Move to Bag in Wishlist Grid blocks guest and opens auth modal
    expect(js).toContain("wishlistGrid.querySelectorAll('.btn-wishlist-add')");
    expect(js).toContain('const user = Auth.getUser();');
    expect(js).toContain("Auth.openAuthModal('signin')");
    expect(js).toContain('Sign In Required: Saved wishlist items can only be purchased after signing in or registering an account.');

    // 2. Cart.addItem automatically tags items originating from wishlist
    expect(js).toContain('fromWishlist: isFromWishlist');
    expect(js).toContain('window.SovereignWishlist.hasItem(item.id)');

    // 3. Checkout verifies hasWishlistItems and blocks unauthenticated guest
    expect(js).toContain('const hasWishlistItems = items.some(function (i)');
    expect(js).toContain('if (hasWishlistItems && (!activeUser || !activeUser.name))');
    expect(js).toContain('Sign In Required: Items saved from your wishlist can only be purchased after signing in or registering an account.');

    // 4. Regular items checkout is permitted for guests providing name and email
    expect(js).toContain('if (!customerName || !email)');
    expect(js).toContain('Please provide your name and email for order dispatch confirmation.');

    // 5. Orders are saved per-store with isolated storage key and removed from wishlist
    expect(js).toContain("localStorage.getItem(getStoreKey('sovereign_orders'))");
    expect(js).toContain("localStorage.setItem(getStoreKey('sovereign_orders'), JSON.stringify(ordersList))");
    expect(js).toContain('window.SovereignWishlist.saveWishlist(remainingWishlist)');
  });

  it('should close auth modal and dispatch sovereign:user-logged-in on successful signin/registration', () => {
    const js = generateStoreJs();

    // 1. Modal SignIn closes modal and updates UI
    expect(js).toContain('Auth.closeAuthModal();');
    expect(js).toContain('Auth.updateAuthUi();');
    expect(js).toContain("window.dispatchEvent(new CustomEvent('sovereign:user-logged-in'");

    // 2. Uses AbortController with timeout to prevent hung requests
    expect(js).toContain('const controller = new AbortController();');
    expect(js).toContain('signal: controller.signal');

    // 3. Checkout listens to sovereign:user-logged-in to auto-populate form fields
    expect(js).toContain("window.addEventListener('sovereign:user-logged-in', function (e)");
    expect(js).toContain("if (nameInp && !nameInp.value) nameInp.value = u.name || '';");
    expect(js).toContain("if (emailInp && !emailInp.value) emailInp.value = u.email || '';");

    // 4. Auth trigger handles register / signup modes properly
    expect(js).toContain("const trigMode = trigger.getAttribute('data-buyer-auth-trigger');");
    expect(js).toContain("const defaultTab = (trigMode === 'register' || trigMode === 'signup') ? 'register' : 'signin';");
  });

  it('should verify built-in demo credentials for quick 1-click user authentication', async () => {
    // 1. user.demo login
    const resUser = await loginBuyer({
      email: 'user.demo@artisancrafts.in',
      password: 'SovereignUser2026!',
    });
    expect(resUser.success).toBe(true);
    expect(resUser.user?.email).toBe('user.demo@artisancrafts.in');
    expect(resUser.token).toBeDefined();

    // 2. patron.demo login
    const resPatron = await loginBuyer({
      email: 'patron.demo@artisancrafts.in',
      password: 'SovereignUser2026!',
    });
    expect(resPatron.success).toBe(true);
    expect(resPatron.user?.email).toBe('patron.demo@artisancrafts.in');
    expect(resPatron.token).toBeDefined();
  });

  it('should verify published stores contain active wishlist buttons, badges and checkout controls', () => {
    const shopHtmlPath = path.resolve(process.cwd(), 'published/varanasi-weavers/shop.html');
    const checkoutHtmlPath = path.resolve(process.cwd(), 'published/varanasi-weavers/checkout.html');
    const storeJsPath = path.resolve(process.cwd(), 'published/varanasi-weavers/assets/js/store.js');

    expect(fs.existsSync(shopHtmlPath)).toBe(true);
    expect(fs.existsSync(checkoutHtmlPath)).toBe(true);
    expect(fs.existsSync(storeJsPath)).toBe(true);

    const shopHtml = fs.readFileSync(shopHtmlPath, 'utf-8');
    expect(shopHtml).toContain('btn-product-wishlist');
    expect(shopHtml).toContain('data-wishlist-id');
    expect(shopHtml).toContain('id="header-wishlist-btn"');

    const checkoutHtml = fs.readFileSync(checkoutHtmlPath, 'utf-8');
    expect(checkoutHtml).toContain('id="btn-place-order"');
    expect(checkoutHtml).toContain('id="checkout-guest-address-notice"');
    expect(checkoutHtml).toContain('data-buyer-auth-trigger="signin"');

    const storeJs = fs.readFileSync(storeJsPath, 'utf-8');
    expect(storeJs).toContain('window.SovereignWishlist');
    expect(storeJs).toContain('hasWishlistItems');
    expect(storeJs).toContain('Auth.closeAuthModal');
  });
});

