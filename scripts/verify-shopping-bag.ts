import fs from 'fs';
import path from 'path';

function runAssertions() {
  console.log('[Verification] Testing Shopping Bag Features & Contrast...');

  const publishedDir = path.join(process.cwd(), 'published', 'artisancrafts');
  const indexHtml = fs.readFileSync(path.join(publishedDir, 'index.html'), 'utf-8');
  const cartHtml = fs.readFileSync(path.join(publishedDir, 'cart.html'), 'utf-8');
  const storeJs = fs.readFileSync(path.join(publishedDir, 'assets', 'js', 'store.js'), 'utf-8');
  const storeCss = fs.readFileSync(path.join(publishedDir, 'assets', 'css', 'store.css'), 'utf-8');

  // 1. Verify Cart Drawer in index.html & cart.html
  console.log('1. Checking Drawer Elements in published HTML...');
  if (!indexHtml.includes('Your Shopping Bag')) throw new Error('Missing "Your Shopping Bag" in index.html');
  if (!indexHtml.includes('cart-drawer-close')) throw new Error('Missing cart-drawer-close in index.html');
  if (!indexHtml.includes('cart-drawer-address-section')) throw new Error('Missing cart-drawer-address-section in index.html');
  if (!indexHtml.includes('cart-drawer-coupon-box')) throw new Error('Missing cart-drawer-coupon-box in index.html');
  if (!indexHtml.includes('cart-drawer-suggestions-box')) throw new Error('Missing cart-drawer-suggestions-box in index.html');
  if (!indexHtml.includes('Proceed to Checkout')) throw new Error('Missing Proceed to Checkout in index.html');
  console.log('   ✓ Drawer HTML structure verified');

  // 2. Verify Cart Page Elements in cart.html
  console.log('2. Checking Cart Page Elements in cart.html...');
  if (!cartHtml.includes('cart-page-address-bar')) throw new Error('Missing cart-page-address-bar in cart.html');
  if (!cartHtml.includes('cart-page-applied-chip')) throw new Error('Missing cart-page-applied-chip in cart.html');
  if (!cartHtml.includes('cart-page-coupon-remove-btn')) throw new Error('Missing cart-page-coupon-remove-btn in cart.html');
  if (!cartHtml.includes('cart-page-suggestions-section')) throw new Error('Missing cart-page-suggestions-section in cart.html');
  if (!cartHtml.includes('cart-page-suggestions-grid')) throw new Error('Missing cart-page-suggestions-grid in cart.html');
  console.log('   ✓ Cart page HTML structure verified');

  // 3. Verify JavaScript logic in store.js
  console.log('3. Checking JavaScript Engine in store.js...');
  if (!storeJs.includes('Royal Banarasi Silk Zari Saree')) throw new Error('Missing Banarasi Saree seed in store.js');
  if (!storeJs.includes('899900')) throw new Error('Missing 899900 price in store.js');
  if (!storeJs.includes('applyCoupon:')) throw new Error('Missing applyCoupon method in store.js');
  if (!storeJs.includes('removeCoupon:')) throw new Error('Missing removeCoupon method in store.js');
  if (!storeJs.includes('getActiveAddress:')) throw new Error('Missing getActiveAddress in store.js');
  if (!storeJs.includes('getSuggestions:')) throw new Error('Missing getSuggestions in store.js');
  if (!storeJs.includes('addSuggestion:')) throw new Error('Missing addSuggestion in store.js');
  if (!storeJs.includes('cart-drawer-item-title')) throw new Error('Missing semantic item title class in store.js');
  if (!storeJs.includes('cart-drawer-qty-btn')) throw new Error('Missing semantic stepper button class in store.js');
  if (storeJs.includes('color:#fff;') && storeJs.includes('renderDrawer: function ()')) {
    // Ensure no hardcoded white text in drawer items
    const drawerFn = storeJs.substring(storeJs.indexOf('renderDrawer: function ()'), storeJs.indexOf('initCartPage'));
    if (drawerFn.includes('color:#fff;')) {
      throw new Error('Found hardcoded color:#fff; in renderDrawer function!');
    }
  }
  console.log('   ✓ JavaScript Engine logic verified');

  // 4. Verify CSS contrast & styling in store.css
  console.log('4. Checking CSS contrast in store.css...');
  if (!storeCss.includes('.cart-drawer-title')) throw new Error('Missing .cart-drawer-title CSS in store.css');
  if (!storeCss.includes('[data-theme="light"] .cart-drawer')) throw new Error('Missing [data-theme="light"] .cart-drawer in store.css');
  if (!storeCss.includes('[data-theme="light"] .cart-drawer-item-title')) throw new Error('Missing [data-theme="light"] .cart-drawer-item-title in store.css');
  if (!storeCss.includes('[data-theme="light"] .cart-drawer-qty-btn')) throw new Error('Missing [data-theme="light"] .cart-drawer-qty-btn in store.css');
  if (!storeCss.includes('[data-theme="light"] .cart-drawer-address-section')) throw new Error('Missing [data-theme="light"] .cart-drawer-address-section in store.css');
  if (!storeCss.includes('[data-theme="light"] .cart-drawer-coupon-box')) throw new Error('Missing [data-theme="light"] .cart-drawer-coupon-box in store.css');
  if (!storeCss.includes('[data-theme="light"] .cart-drawer-sugg-card')) throw new Error('Missing [data-theme="light"] .cart-drawer-sugg-card in store.css');
  if (!storeCss.includes('[data-theme="light"] #cart-page-address-bar')) throw new Error('Missing [data-theme="light"] #cart-page-address-bar in store.css');
  if (!storeCss.includes('[data-theme="light"] #cart-page-applied-chip')) throw new Error('Missing [data-theme="light"] #cart-page-applied-chip in store.css');
  console.log('   ✓ CSS contrast & light theme rules verified');

  console.log('\n🌟 ALL SHOPPING BAG ASSERTIONS PASSED PERFECTLY! 🌟');
}

runAssertions();

