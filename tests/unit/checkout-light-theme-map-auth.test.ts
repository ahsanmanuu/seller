import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';

describe('Checkout Light Theme, Map Geolocation, Away Location & Guest Auth Gate Suite', () => {
  const publishedDir = path.join(process.cwd(), 'published', 'artisancrafts');
  const dtechDir = path.join(process.cwd(), 'published', 'dtech-cart');

  it('1. should generate checkout.html with State dropdown, Pincode auto-hint, and Map Picker button', () => {
    const checkoutHtmlPath = path.join(publishedDir, 'checkout.html');
    expect(fs.existsSync(checkoutHtmlPath)).toBe(true);
    const html = fs.readFileSync(checkoutHtmlPath, 'utf8');

    // Container with footer clearance
    expect(html).toContain('checkout-page-container');
    expect(html).toContain('mb-16');

    // Pin on Map button
    expect(html).toContain('btn-checkout-map-picker');
    expect(html).toContain('Pin on Map');

    // State / UT dropdown selector
    expect(html).toContain('id="checkout-state"');
    expect(html).toContain('value="Rajasthan"');
    expect(html).toContain('value="Karnataka"');
    expect(html).toContain('value="Maharashtra"');
    expect(html).toContain('value="Delhi"');

    // City and Pincode auto-hint
    expect(html).toContain('id="checkout-city"');
    expect(html).toContain('<select');
    expect(html).toContain('id="checkout-pincode"');
    expect(html).toContain('id="pincode-auto-hint"');

    // Insured guarantee badge with dedicated class
    expect(html).toContain('insured-delivery-guarantee-badge');
  });

  it('2. should render Interactive Map Modal with Live GPS, Search, Hubs, and Away Location selection', () => {
    const checkoutHtmlPath = path.join(publishedDir, 'checkout.html');
    const html = fs.readFileSync(checkoutHtmlPath, 'utf8');

    // Modal root
    expect(html).toContain('id="checkout-map-modal"');

    // Mode tabs
    expect(html).toContain('id="tab-btn-map-gps"');
    expect(html).toContain('id="tab-btn-map-hubs"');
    expect(html).toContain('id="tab-btn-map-away"');

    // Search input
    expect(html).toContain('id="map-location-search"');

    // OSM iframe and live GPS button
    expect(html).toContain('id="checkout-osm-iframe"');
    expect(html).toContain('id="btn-detect-gps"');
    expect(html).toContain('Detect My Live GPS');

    // Hubs presets
    expect(html).toContain('id="map-pane-hubs"');
    expect(html).toContain('btn-map-preset');
    expect(html).toContain('Jaipur Royal Quarter');

    // Away Location selection pane & away presets
    expect(html).toContain('id="map-pane-away"');
    expect(html).toContain('btn-away-preset');
    expect(html).toContain('Bengaluru Tech Corridor');
    expect(html).toContain('Mumbai BKC');
    expect(html).toContain('Pune Hinjawadi');
    expect(html).toContain('Gurgaon Cyber City');
    expect(html).toContain('id="away-custom-name"');
    expect(html).toContain('id="away-custom-addr"');
    expect(html).toContain('id="away-save-checkbox"');

    // Apply and Cancel buttons
    expect(html).toContain('id="btn-apply-map-location"');
    expect(html).toContain('id="btn-cancel-map-location"');
  });

  it('3. should compile store.css with full Light Theme contrast for checkout buttons, chips, and modals', () => {
    const storeCssPath = path.join(publishedDir, 'assets', 'css', 'store.css');
    expect(fs.existsSync(storeCssPath)).toBe(true);
    const css = fs.readFileSync(storeCssPath, 'utf8');

    // Footer clearance
    expect(css).toContain('.checkout-page-container');
    expect(css).toContain('margin-bottom: 5rem !important');

    // 1. Pin on Map in Light Theme
    expect(css).toContain('[data-theme="light"] #btn-checkout-map-picker');
    expect(css).toContain('background-color: #ECFDF5 !important');

    // 2. Address Preset Chips in Light Theme
    expect(css).toContain('[data-theme="light"] .addr-preset-chip');
    expect(css).toContain('[data-theme="light"] .addr-preset-chip.active');

    // 3. Insured Delivery Guarantee Badge in Light Theme
    expect(css).toContain('[data-theme="light"] .insured-delivery-guarantee-badge');

    // 4. Recommendation + Add button in Light Theme
    expect(css).toContain('[data-theme="light"] .btn-checkout-upsell-add');

    // 5. Checkout Cards and Inputs in Light Theme
    expect(css).toContain('[data-theme="light"] .checkout-page-container input[type="text"]');
    expect(css).toContain('[data-theme="light"] .checkout-page-container select');

    // 6. Map Modal in Light Theme
    expect(css).toContain('[data-theme="light"] #checkout-map-modal');
    expect(css).toContain('[data-theme="light"] #checkout-map-modal .btn-map-preset');
    expect(css).toContain('[data-theme="light"] #checkout-map-modal .btn-away-preset');
  });

  it('4. should compile valid store.js with PIN auto-lookup, GPS detection, Away selection & Guest Auth Gate', () => {
    const storeJsPath = path.join(publishedDir, 'assets', 'js', 'store.js');
    expect(fs.existsSync(storeJsPath)).toBe(true);
    const js = fs.readFileSync(storeJsPath, 'utf8');

    // Syntax validation
    expect(() => new vm.Script(js)).not.toThrow();

    // Guest Auth Gate
    expect(js).toContain('Sign In Required: Please sign in or register to authorize and place your sovereign order');
    expect(js).toContain('Auth.openAuthModal(\'signin\')');

    // PIN auto-detection mapping
    expect(js).toContain('PIN_REGION_MAP');
    expect(js).toContain('autoDetectFromPincode');

    // Live GPS detection
    expect(js).toContain('detectLiveGpsLocation');
    expect(js).toContain('updateOsmMap');

    // Away Location selection
    expect(js).toContain('btn-away-preset');
    expect(js).toContain('tab-btn-map-away');
    expect(js).toContain('awayCustomName');

    // Realtime silent sync
    expect(js).toContain('syncAddressSilently');
    expect(js).toContain('sovereign_last_shipping_address');

    // Dynamic State & City Auto-Generation
    expect(js).toContain('STATE_CITIES_MAP');
    expect(js).toContain('populateCitiesForState');
    expect(js).toContain("stateInp.addEventListener('change'");
    expect(js).toContain("cityInp.addEventListener('change'");
  });

  it('5. should verify universal application across secondary published stores (dtech-cart)', () => {
    const dtechCheckoutPath = path.join(dtechDir, 'checkout.html');
    expect(fs.existsSync(dtechCheckoutPath)).toBe(true);
    const html = fs.readFileSync(dtechCheckoutPath, 'utf8');

    expect(html).toContain('checkout-page-container');
    expect(html).toContain('btn-checkout-map-picker');
    expect(html).toContain('id="checkout-state"');
    expect(html).toContain('<select');
    expect(html).toContain('id="checkout-city"');
    expect(html).toContain('tab-btn-map-away');
    expect(html).toContain('insured-delivery-guarantee-badge');
  });

  it('6. should verify state and city auto-population logic with PIN code generation', () => {
    const storeJsPath = path.join(publishedDir, 'assets', 'js', 'store.js');
    const js = fs.readFileSync(storeJsPath, 'utf8');

    // Verify key states are mapped in STATE_CITIES_MAP
    expect(js).toContain("'Rajasthan':");
    expect(js).toContain("'Karnataka':");
    expect(js).toContain("'Maharashtra':");
    expect(js).toContain("'Delhi':");
    expect(js).toContain("'Tamil Nadu':");
    expect(js).toContain("'Uttar Pradesh':");

    // Verify Jaipur, Bengaluru, Mumbai, Delhi pins
    expect(js).toContain("pin: '302001'");
    expect(js).toContain("pin: '560001'");
    expect(js).toContain("pin: '400001'");
    expect(js).toContain("pin: '110001'");
  });

  it('7. should ensure guest users do not see saved addresses and receive guest sign-in notice on checkout', () => {
    const checkoutHtmlPath = path.join(publishedDir, 'checkout.html');
    const html = fs.readFileSync(checkoutHtmlPath, 'utf8');

    // Guest notice banner
    expect(html).toContain('id="checkout-guest-address-notice"');
    expect(html).toContain('id="btn-checkout-signin-prompt"');
    expect(html).toContain('Checking out as Guest');

    // Saved addresses ribbon must be hidden by default for guests
    expect(html).toContain('id="checkout-saved-addresses-ribbon"');
    expect(html).toContain('checkout-saved-addresses-ribbon');

    // Must NOT have hardcoded demo user data in form fields
    expect(html).not.toContain('defaultValue="Devendra Sharma"');
    expect(html).not.toContain('defaultValue="Villa 12, Royal Palms, Civil Lines"');
    expect(html).not.toContain('defaultValue="user@artisancrafts.in"');

    // store.js checks
    const storeJsPath = path.join(publishedDir, 'assets', 'js', 'store.js');
    const js = fs.readFileSync(storeJsPath, 'utf8');
    expect(js).toContain('function getCheckoutSavedAddresses()');
    expect(js).toContain('if (!user) return [];');
    expect(js).not.toContain('defaultCheckoutAddresses');

    // store.css theme contrast checks
    const storeCssPath = path.join(publishedDir, 'assets', 'css', 'store.css');
    const css = fs.readFileSync(storeCssPath, 'utf8');
    expect(css).toContain('[data-theme="light"] #checkout-guest-address-notice');
    expect(css).toContain('[data-theme="light"] #btn-checkout-signin-prompt');
  });
});

