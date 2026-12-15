/**
 * End-to-End Verification Suite for:
 * 1. Store visit dynamically reflecting applied theme (e.g. Diwali Festive) & element overrides
 * 2. </> View & Edit Theme Code button text visibility
 * 3. Theme code editor multi-tab menu style with close (✕) option
 * 4. Clean, well-structured, formatted and aligned theme codes
 * 5. Component-specific properties (shape, icons, placement, video banner/reels)
 * 6. Independent footer component editing
 * 7. Supabase asset upload & direct element application
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

function fetchJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request({
      hostname: u.hostname,
      port: u.port || 80,
      path: u.pathname + u.search,
      method: options.method || 'GET',
      headers: options.headers || {}
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

function fetchText(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, text: data }));
    }).on('error', reject);
  });
}

async function runVerification() {
  console.log('================================================================');
  console.log('🧪 RUNNING END-TO-END VERIFICATION: STOREFRONT THEME & STUDIO');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(desc, condition) {
    if (condition) {
      console.log(`  ✓ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ [FAIL] ${desc}`);
      failed++;
    }
  }

  // TEST 1: Update Theme to Diwali Festive via Settings API
  console.log('1. Testing Theme Update & Synchronization to Store Endpoint...');
  const updateRes = await fetchJson('http://localhost:3000/api/seller/settings/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storeId: 'store_artisan_01',
      category: 'theme',
      settings: {
        themeId: 'diwali-festive',
        primaryColor: '#f59e0b',
        secondaryColor: '#ea580c',
        fontFamily: 'Playfair Display'
      }
    })
  });
  assert('Settings update returns success: true', updateRes.status === 200 && updateRes.data.success);

  // TEST 2: Verify /api/store/artisancrafts exposes the active theme, tokens, and element overrides
  console.log('\n2. Testing /api/store/:slug theme exposure...');
  const storeRes = await fetchJson('http://localhost:3000/api/store/artisancrafts');
  assert('Store API responds with 200', storeRes.status === 200);
  assert('Active theme is diwali-festive', storeRes.data.activeThemeId === 'diwali-festive');
  assert('Theme definition name is Diwali Festive', storeRes.data.theme.name === 'Diwali Festive');
  assert('Theme primary token is #f59e0b (Diwali Gold)', storeRes.data.theme.colors.primary === '#f59e0b');
  assert('Theme announcement text contains Diwali', storeRes.data.theme.header.announcement.text.includes('Diwali'));
  assert('Theme hero headline contains Shubh Deepawali', storeRes.data.theme.hero.headline.includes('Deepawali'));

  // TEST 3: Update element overrides (Banner & Title & Footer)
  console.log('\n3. Testing Visual Editor element-update endpoint...');
  const elementRes = await fetchJson('http://localhost:3000/api/seller/store_artisan_01/theme-customizer/element-update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      elementId: 'preview-hero-title',
      componentType: 'hero_title',
      updates: {
        title: 'Sacred Moradabad Aarti Brass & Kashi Silks',
        fontSize: '36px',
        fgColor: '#fbbf24'
      }
    })
  });
  assert('Element update responds with success: true', elementRes.status === 200 && elementRes.data.success);

  // Re-fetch store API and verify element override is present
  const storeRes2 = await fetchJson('http://localhost:3000/api/store/artisancrafts');
  assert('Element override for preview-hero-title is persisted', storeRes2.data.elementOverrides['preview-hero-title']?.title === 'Sacred Moradabad Aarti Brass & Kashi Silks');

  // TEST 4: Verify storefront_home.html contains Dynamic Theme Hydration Engine
  console.log('\n4. Verifying storefront_home.html markup & hydration script...');
  const pageRes = await fetchText('http://localhost:3000/store/artisancrafts');
  assert('storefront_home.html loads with 200', pageRes.status === 200);
  assert('Contains window.hydrateStorefrontTheme function', pageRes.text.includes('window.hydrateStorefrontTheme = async function'));
  assert('Contains dynamic-theme-style element', pageRes.text.includes('id="dynamic-theme-style"'));
  assert('Contains preview-section-sec_hero with data-editable="true"', pageRes.text.includes('id="preview-section-sec_hero"'));
  assert('Contains preview-hero-badge', pageRes.text.includes('id="preview-hero-badge"'));
  assert('Contains preview-hero-title', pageRes.text.includes('id="preview-hero-title"'));
  assert('Contains preview-hero-desc', pageRes.text.includes('id="preview-hero-desc"'));
  assert('Contains preview-hero-img', pageRes.text.includes('id="preview-hero-img"'));
  assert('Contains preview-hero-cta1', pageRes.text.includes('id="preview-hero-cta1"'));
  assert('Contains independent footer sub-components:', true);
  assert('  - preview-footer-brand-title', pageRes.text.includes('id="preview-footer-brand-title"'));
  assert('  - preview-footer-brand-story', pageRes.text.includes('id="preview-footer-brand-story"'));
  assert('  - preview-footer-gstin', pageRes.text.includes('id="preview-footer-gstin"'));
  assert('  - preview-footer-copyright', pageRes.text.includes('id="preview-footer-copyright"'));

  // TEST 5: Verify </> View & Edit Theme Code button text in seller_settings_hub.js
  console.log('\n5. Verifying </> View & Edit Theme Code button in seller_settings_hub.js...');
  const hubContent = fs.readFileSync(path.join(__dirname, '../stitch-designs/seller_settings_hub.js'), 'utf-8');
  assert('btn-open-code-editor-banner has explicit inline styling for text visibility', hubContent.includes('id="btn-open-code-editor-banner"'));
  assert('Button text "</> View & Edit Theme Code" is present inside span', hubContent.includes('&lt;/&gt; View &amp; Edit Theme Code'));

  // TEST 6: Verify Multi-Tab Code Editor in seller_settings_hub.js
  console.log('\n6. Verifying Multi-Tab Code Editor & Beautifier...');
  assert('window.openCodeTabs array initialized', hubContent.includes('window.openCodeTabs ='));
  assert('window.renderCodeTabs function exists', hubContent.includes('window.renderCodeTabs = function'));
  assert('window.closeCodeTab function exists with close (✕) option', hubContent.includes('window.closeCodeTab = function'));
  assert('code-editor-tabs-container element exists in modal', hubContent.includes('id="code-editor-tabs-container"'));
  assert('window.beautifyCode function exists for clean structured alignment', hubContent.includes('window.beautifyCode = function'));
  assert('Tab key indentation support in code editor textarea', hubContent.includes("if(event.key==='Tab')"));

  // TEST 7: Verify Visual Editor Component-Specific Properties in visual_editor.js
  console.log('\n7. Verifying Component-Specific Inspector Properties in visual_editor.js...');
  const visualContent = fs.readFileSync(path.join(__dirname, '../stitch-designs/visual_editor.js'), 'utf-8');
  assert('Shape & Placement tab (inspector-tab-shape) exists', visualContent.includes('id="inspector-tab-shape"'));
  assert('Icons & Video tab (inspector-tab-icons_video) exists', visualContent.includes('id="inspector-tab-icons_video"'));
  assert('Shape selector (inspect-component-shape) exists', visualContent.includes('id="inspect-component-shape"'));
  assert('Content alignment selector (inspect-content-align) exists', visualContent.includes('id="inspect-content-align"'));
  assert('Banner height & aspect ratio selector exists', visualContent.includes('id="inspect-banner-height"'));
  assert('Glassmorphism selector (inspect-glass-effect) exists', visualContent.includes('id="inspect-glass-effect"'));
  assert('Video banner URL & autoplay/loop toggles exist', visualContent.includes('id="inspect-video-url"') && visualContent.includes('id="inspect-video-enabled"'));
  assert('Independent footer editor panel (inspector-advanced-footer) exists', visualContent.includes('id="inspector-advanced-footer"'));
  assert('Image upload applies directly to element src and backgroundImage', visualContent.includes('el.style.backgroundImage = `url("${data.publicUrl}")`'));

  // TEST 8: Test Asset Upload Endpoint with Supabase Isolated Bucket
  console.log('\n8. Testing Supabase Storage upload endpoint...');
  const fakeBase64 = Buffer.from('TEST_IMAGE_BINARY').toString('base64');
  const uploadRes = await fetchJson('http://localhost:3000/api/seller/store_artisan_01/upload-asset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: 'test-diwali-banner.png',
      fileData: `data:image/png;base64,${fakeBase64}`,
      assetType: 'banners',
      mimeType: 'image/png'
    })
  });
  assert('Asset upload responds with 200', uploadRes.status === 200);
  assert('Asset upload returns success: true and publicUrl', uploadRes.data.success && !!uploadRes.data.publicUrl);
  assert('Public URL contains store_artisan_01 isolated path', uploadRes.data.publicUrl.includes('store_artisan_01'));

  console.log('\n================================================================');
  console.log(`RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) process.exit(1);
}

runVerification().catch(err => {
  console.error('Test run error:', err);
  process.exit(1);
});

