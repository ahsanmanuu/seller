import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { GET as geoGet } from '@/app/api/geo/locations/route';
import { validateAddressPayload } from '@/lib/data/addresses';

const ROOT = process.cwd();

describe('Features Header, Pro Mobile Menu, User Telemetry/Footer & Cascading Geo Fixes', () => {
  it('unifies exclusive_features.html header layout and removes conflicting dark-mode toggle script', () => {
    const landing = fs.readFileSync(path.join(ROOT, 'stitch-designs/landing_page.html'), 'utf-8');
    const features = fs.readFileSync(path.join(ROOT, 'stitch-designs/exclusive_features.html'), 'utf-8');

    // No conflicting nav w-full squeeze inside nowrap master-header-capsule
    for (const html of [landing, features]) {
      const navMatch = html.match(/<nav[^>]*public-header-nav[^>]*>/);
      expect(navMatch).toBeTruthy();
      expect(navMatch![0]).not.toContain('w-full 2xl:w-auto');
    }

    // Features page relies on /static/platform_theme.js instead of redefining window.toggleDarkMode
    expect(features).not.toContain('window.toggleDarkMode = function');
    expect(features).toContain('120-day Starter plan');
    expect(features).not.toContain('14-day free trial');

    // Header buttons carry explicit light/dark visible text classes
    expect(features).toContain('id="mode-toggle-btn"');
    expect(features).toContain('text-slate-900 dark:text-slate-100');
  });

  it('provides pro modern mobile-nav-drawer with clean flex items and Material icon badges across all 4 public pages', () => {
    const files = [
      'stitch-designs/landing_page.html',
      'stitch-designs/exclusive_features.html',
      'stitch-designs/themes_showcase.html',
      'stitch-designs/registered_stores.html',
    ];

    for (const rel of files) {
      const html = fs.readFileSync(path.join(ROOT, rel), 'utf-8');
      const drawerStart = html.indexOf('id="mobile-nav-drawer"');
      expect(drawerStart, rel).toBeGreaterThan(-1);
      const drawerEnd = html.indexOf('</header>', drawerStart);
      const drawerSlice = html.slice(drawerStart, drawerEnd > drawerStart ? drawerEnd : drawerStart + 8000);
      expect(drawerSlice, rel).toContain('Platform Navigation');
      expect(drawerSlice, rel).toContain('mobile-nav-icon-badge');
      expect(drawerSlice, rel).not.toContain('class="block px-3 py-2.5');
      // Icons present for every core route
      for (const icon of ['home', 'verified', 'palette', 'storefront', 'calculate', 'payments', 'help']) {
        expect(drawerSlice, `${rel} missing icon ${icon}`).toContain(`>${icon}<`);
      }
      expect(drawerSlice, rel).toContain('window.openRegionModal()');
      expect(drawerSlice, rel).toContain('window.openLanguageModal()');
    }
  });

  it('ensures user_dashboard.html fixes Telemetry card contrast, Tailwind semantic tokens, light-mode applyStoreTheme guard, and persistent parent footer', () => {
    const css = fs.readFileSync(path.join(ROOT, 'stitch-designs/platform_theme.css'), 'utf-8');
    const publicCss = fs.readFileSync(path.join(ROOT, 'public/static/platform_theme.css'), 'utf-8');
    const dash = fs.readFileSync(path.join(ROOT, 'stitch-designs/user_dashboard.html'), 'utf-8');

    expect(css).toContain('font-display: swap;');
    expect(publicCss).toContain('font-display: swap;');
    expect(css).toContain('.mobile-nav-icon-badge');

    // Semantic tokens & light/dark CSS vars defined
    expect(dash).toContain('--sh-surface-container:');
    expect(dash).toContain("'on-primary': 'var(--sh-on-primary)'");

    // Telemetry card header uses readable contrast & flex-wrap filter buttons
    expect(dash).toContain('Order Fulfillment &amp; High-Priority Air Cargo Telemetry');
    expect(dash).toContain('id="orders-filter-all"');
    expect(dash).toContain('bg-emerald-600 text-white');

    // applyStoreTheme only overrides dark surfaceFloor / container in html.dark
    expect(dash).toContain('html.dark body {');
    expect(dash).toContain('html.dark .bg-surface-container-low, html.dark .bg-surface-container { background-color: ${cont} !important; }');

    // Persistent parent footer visible across all tabs (not closed early by orphan div)
    expect(dash).toContain('<footer id="buyer-parent-footer"');
    expect(dash).toContain('html:not(.dark) footer#buyer-parent-footer');
    expect(dash).not.toMatch(/<\/div>\s*<\/div>\s*<\/div>\s*<\/main>/);
  });

  it('orders User Address Book fields Country → State → City → Pincode → Landmark → Flat → Street → Locality and wires /api/geo/locations', async () => {
    const dash = fs.readFileSync(path.join(ROOT, 'stitch-designs/user_dashboard.html'), 'utf-8');

    const idxCountry = dash.indexOf('id="address-modal-country"');
    const idxState = dash.indexOf('id="address-modal-state"');
    const idxCity = dash.indexOf('id="address-modal-city-select"');
    const idxPin = dash.indexOf('id="address-modal-pincode-select"');
    const idxLandmark = dash.indexOf('id="address-modal-landmark"');
    const idxFlat = dash.indexOf('id="address-modal-line1"');
    const idxStreet = dash.indexOf('id="address-modal-street"');
    const idxLocality = dash.indexOf('id="address-modal-line2"');

    expect(idxCountry).toBeGreaterThan(-1);
    expect(idxCountry).toBeLessThan(idxState);
    expect(idxState).toBeLessThan(idxCity);
    expect(idxCity).toBeLessThan(idxPin);
    expect(idxPin).toBeLessThan(idxLandmark);
    expect(idxLandmark).toBeLessThan(idxFlat);
    expect(idxFlat).toBeLessThan(idxStreet);
    expect(idxStreet).toBeLessThan(idxLocality);

    expect(dash).toContain('/api/geo/locations?action=countries');
    expect(dash).toContain('/api/geo/locations?action=states');
    expect(dash).toContain('/api/geo/locations?action=cities');
    expect(dash).toContain('/api/geo/locations?action=pincodes');
    expect(dash).toContain('(item.code || item.pincode)');

    // Validate international + Indian postal validation in backend address helper
    const inOk = validateAddressPayload({
      customerEmail: 'buyer@test.com',
      recipientName: 'Aarav Sharma',
      addressLine1: 'Flat 402, Heritage Towers, Amer Road',
      city: 'Jaipur',
      state: 'Rajasthan',
      postalCode: '302001',
      country: 'India',
    });
    expect(inOk.valid).toBe(true);

    const usOk = validateAddressPayload({
      customerEmail: 'buyer@test.com',
      recipientName: 'Alex Mercer',
      addressLine1: '500 Market St',
      city: 'San Francisco',
      state: 'California',
      postalCode: '94102',
      country: 'United States',
    });
    expect(usOk.valid).toBe(true);

    // /api/geo/locations handler fallback + cascade contract
    const countriesRes = await geoGet(new NextRequest('http://localhost:3000/api/geo/locations?action=countries'));
    const countriesJson = await countriesRes.json();
    expect(countriesJson.success).toBe(true);
    expect(Array.isArray(countriesJson.countries)).toBe(true);
    expect(countriesJson.countries.some((c: any) => c.code === 'IN')).toBe(true);

    const statesRes = await geoGet(new NextRequest('http://localhost:3000/api/geo/locations?action=states&country=India&code=IN'));
    const statesJson = await statesRes.json();
    expect(statesJson.success).toBe(true);
    expect(statesJson.states.length).toBeGreaterThanOrEqual(28);

    const pinRes = await geoGet(new NextRequest('http://localhost:3000/api/geo/locations?action=lookup&pincode=302001&code=IN'));
    const pinJson = await pinRes.json();
    expect(pinJson.success).toBe(true);
    expect(pinJson.match?.city).toBe('Jaipur');
  });
});
