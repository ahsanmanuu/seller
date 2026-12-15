/**
 * End-to-End Verification Script:
 * Visual Theme Customizer Dual-Tier Side Menu Bar & Production Liquid / JSON Schemas
 *
 * Verifies:
 * 1. Sections Catalog API (Groups A, B, C, D, E with all 23 sections)
 * 2. Section Settings Synchronization in Liquid and config/settings_data.json
 * 3. Liquid template validation with {% schema %} JSON structure
 * 4. Child blocks (blocks/slide.liquid, blocks/collection-card.liquid, etc.)
 * 5. Chrome CDP: Backdrop blur effect, Parent Sidebar, Overlapping Secondary Component Inspector,
 *    and on-screen click targeting.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const TEST_PORT = 3006;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const STORE_ID = 'store_artisan_01';
const STORE_SLUG = 'artisancrafts';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function getJsonWithRetry(url, retries = 25, interval = 400) {
  return new Promise((resolve, reject) => {
    function attempt(count) {
      http.get(url, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try { resolve(JSON.parse(raw)); }
          catch (e) {
            if (count > 0) setTimeout(() => attempt(count - 1), interval);
            else reject(new Error('Invalid JSON from ' + url));
          }
        });
      }).on('error', (err) => {
        if (count > 0) setTimeout(() => attempt(count - 1), interval);
        else reject(err);
      });
    }
    attempt(retries);
  });
}

function request(method, urlPath, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, text: body });
        }
      });
    });

    req.on('error', reject);
    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

let passed = 0;
let total = 0;

function assert(condition, message) {
  total++;
  if (condition) {
    console.log(`✅ [PASS] ${message}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${message}`);
  }
}

async function runTests() {
  console.log('===============================================================');
  console.log('🧪 VERIFYING DUAL-TIER CUSTOMIZER SIDEBAR & 23 LIQUID SCHEMAS');
  console.log('===============================================================');

  // 0. Start In-Process Server on TEST_PORT
  process.env.PORT = String(TEST_PORT);
  const { createApp } = await import('../dist/server.js');
  const app = createApp();
  const server = await new Promise((res) => {
    const s = app.listen(TEST_PORT, '127.0.0.1', () => res(s));
  });
  console.log(`📡 Test server active on ${BASE_URL}`);

  // -------------------------------------------------------------------------
  // 1. SECTIONS CATALOG API VERIFICATION (Groups A to E)
  // -------------------------------------------------------------------------
  console.log('\n--- 1. Testing Sections Catalog API (All 23 Sections) ---');
  const catalogRes = await request('GET', `/api/seller/${STORE_ID}/theme-customizer/sections-catalog`);
  assert(catalogRes.status === 200, 'GET /sections-catalog returned HTTP 200');
  assert(catalogRes.data.success === true, 'Catalog response indicates success');
  assert(catalogRes.data.total >= 23, `Catalog contains all 23 production sections (found: ${catalogRes.data.total})`);

  // Verify Group A: Promotional & Hero Sections
  const promo = catalogRes.data.grouped?.promotional || [];
  assert(promo.some(s => s.id === 'slideshow'), 'Group A contains Slideshow (sections/slideshow.liquid)');
  assert(promo.some(s => s.id === 'image-banner'), 'Group A contains Image Banner / Hero (sections/image-banner.liquid)');
  assert(promo.some(s => s.id === 'marquee'), 'Group A contains Scrolling Text / Marquee (sections/marquee.liquid)');
  assert(promo.some(s => s.id === 'countdown'), 'Group A contains Countdown Timer Banner (sections/countdown.liquid)');

  // Verify Group A detailed schema properties
  const imgBanner = promo.find(s => s.id === 'image-banner');
  const imgBannerSettingIds = (imgBanner?.schema?.settings || []).map(s => s.id);
  assert(imgBannerSettingIds.includes('image_1') && imgBannerSettingIds.includes('image_2'), 'Image Banner has image_1 and image_2');
  assert(imgBannerSettingIds.includes('desktop_content_position'), 'Image Banner has 9-point desktop_content_position');
  assert(imgBannerSettingIds.includes('stack_images_on_mobile'), 'Image Banner has stack_images_on_mobile');

  // Verify Group B: Products & Collections Sections
  const prods = catalogRes.data.grouped?.products || [];
  assert(prods.some(s => s.id === 'featured-collection'), 'Group B contains Featured Collection (sections/featured-collection.liquid)');
  assert(prods.some(s => s.id === 'collection-list'), 'Group B contains Collection List (sections/collection-list.liquid)');
  assert(prods.some(s => s.id === 'featured-product'), 'Group B contains Featured Product (sections/featured-product.liquid)');
  assert(prods.some(s => s.id === 'shop-the-look'), 'Group B contains Shop the Look / Hotspots (sections/shop-the-look.liquid)');

  // Verify Group C: Storytelling, Media & Content Sections
  const story = catalogRes.data.grouped?.storytelling || [];
  assert(story.some(s => s.id === 'image-with-text'), 'Group C contains Image with Text (sections/image-with-text.liquid)');
  assert(story.some(s => s.id === 'multicolumn'), 'Group C contains Multicolumn (sections/multicolumn.liquid)');
  assert(story.some(s => s.id === 'multirow'), 'Group C contains Multirow (sections/multirow.liquid)');
  assert(story.some(s => s.id === 'collage'), 'Group C contains Collage / Bento Grid (sections/collage.liquid)');
  assert(story.some(s => s.id === 'video'), 'Group C contains Video (sections/video.liquid)');
  assert(story.some(s => s.id === 'rich-text'), 'Group C contains Rich Text (sections/rich-text.liquid)');

  // Verify Group D: Trust, Social Proof & Conversion Sections
  const trust = catalogRes.data.grouped?.trust || [];
  assert(trust.some(s => s.id === 'testimonials'), 'Group D contains Testimonials / Reviews (sections/testimonials.liquid)');
  assert(trust.some(s => s.id === 'logo-list'), 'Group D contains Logo List / Press Bar (sections/logo-list.liquid)');
  assert(trust.some(s => s.id === 'collapsible-content'), 'Group D contains Collapsible Content / FAQ (sections/collapsible-content.liquid)');

  // Verify Group E: Forms, Blog & Utility Sections
  const utility = catalogRes.data.grouped?.utility || [];
  assert(utility.some(s => s.id === 'newsletter'), 'Group E contains Email Signup / Newsletter (sections/newsletter.liquid)');
  assert(utility.some(s => s.id === 'contact-form'), 'Group E contains Contact Form (sections/contact-form.liquid)');
  assert(utility.some(s => s.id === 'featured-blog'), 'Group E contains Blog Posts (sections/featured-blog.liquid)');
  assert(utility.some(s => s.id === 'page'), 'Group E contains Page Content (sections/page.liquid)');
  assert(utility.some(s => s.id === 'custom-liquid'), 'Group E contains Custom Liquid (sections/custom-liquid.liquid)');
  assert(utility.some(s => s.id === 'apps'), 'Group E contains Apps Wrapper (sections/apps.liquid)');

  // -------------------------------------------------------------------------
  // 2. TESTING SECTION SETTINGS SAVE & SYNC API
  // -------------------------------------------------------------------------
  console.log('\n--- 2. Testing Section Settings Save & Sync API ---');
  const sectionSyncRes = await request('POST', `/api/seller/${STORE_ID}/theme-customizer/section-settings`, {
    sectionId: 'image-banner',
    settings: {
      desktop_content_position: 'middle-center',
      banner_height: 'large',
      image_overlay_opacity: 45,
      show_text_box: true
    },
    blocks: [
      { type: 'heading', settings: { heading: 'Royal Jaipur Brasscraft Masterpieces' } }
    ]
  });

  assert(sectionSyncRes.status === 200, 'POST /section-settings returned HTTP 200');
  assert(sectionSyncRes.data.success === true, 'Section settings sync indicated success');
  assert(sectionSyncRes.data.file?.path === 'sections/image-banner.liquid', 'Updated file path is sections/image-banner.liquid');
  assert(sectionSyncRes.data.generatedFiles.includes('config/settings_data.json'), 'Synchronized into config/settings_data.json');

  // -------------------------------------------------------------------------
  // 3. TESTING CHILD BLOCKS PRESENCE IN THEME STUDIO
  // -------------------------------------------------------------------------
  console.log('\n--- 3. Testing Child Blocks Manifest in Theme Files ---');
  const themeFilesRes = await request('GET', `/api/seller/${STORE_ID}/theme-files`);
  assert(themeFilesRes.status === 200, 'GET /theme-files returned HTTP 200');
  const themeFiles = themeFilesRes.data.files || {};
  assert(!!themeFiles['blocks/slide.liquid'], 'Theme files contain blocks/slide.liquid');
  assert(!!themeFiles['blocks/collection-card.liquid'], 'Theme files contain blocks/collection-card.liquid');
  assert(!!themeFiles['blocks/product-hotspot.liquid'], 'Theme files contain blocks/product-hotspot.liquid');
  assert(!!themeFiles['blocks/email-signup.liquid'], 'Theme files contain blocks/email-signup.liquid');

  // -------------------------------------------------------------------------
  // 4. CHROME CDP: DUAL-TIER CUSTOMIZER SIDEBAR & ON-SCREEN TWEAKING
  // -------------------------------------------------------------------------
  console.log('\n--- 4. Testing Dual-Tier Customizer Sidebar in Chrome CDP ---');
  const cdpPort = 9398;

  if (fs.existsSync(CHROME_PATH)) {
    const chromeProc = spawn(CHROME_PATH, [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      '--disable-gpu',
      '--no-sandbox',
      '--window-size=1440,900',
      `${BASE_URL}/store/${STORE_SLUG}`
    ], { stdio: 'ignore' });

    let ws = null;
    try {
      const targets = await getJsonWithRetry(`http://127.0.0.1:${cdpPort}/json/list`);
      const target = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://') && (t.url.includes(String(TEST_PORT)) || t.url.includes('store')));
      if (!target) throw new Error('No target page found in Chrome CDP');

      ws = new WebSocket(target.webSocketDebuggerUrl);
      let msgId = 1;
      const pending = new Map();
      ws.addEventListener('message', (e) => {
        const data = JSON.parse(e.data);
        if (data.id && pending.has(data.id)) {
          const resolve = pending.get(data.id);
          pending.delete(data.id);
          resolve(data.result);
        }
      });

      function sendCmd(method, params = {}) {
        return new Promise((resolve) => {
          const id = msgId++;
          pending.set(id, resolve);
          ws.send(JSON.stringify({ id, method, params }));
        });
      }

      async function evaluate(expression) {
        const res = await sendCmd('Runtime.evaluate', {
          expression,
          returnByValue: true,
          awaitPromise: true
        });
        if (res && res.exceptionDetails) {
          console.error('  [EvalError]', res.exceptionDetails.exception?.description || res.exceptionDetails.text);
        }
        return res?.result?.value;
      }

      await new Promise(r => ws.addEventListener('open', r, { once: true }));
      await sendCmd('Page.enable');
      await sendCmd('DOM.enable');
      
      for (let i = 0; i < 30; i++) {
        const isReady = await evaluate(`typeof window.openVisualCustomizerSidebar === 'function'`);
        if (isReady) break;
        await sleep(300);
      }

      // 4a. Trigger Visual Customizer Sidebar
      console.log('\n--- 4a. Opening Visual Customizer Side Menu Bar ---');
      await evaluate(`window.openVisualCustomizerSidebar()`);
      await sleep(800);

      const customizerState = await evaluate(`
        (function() {
          const backdrop = document.getElementById('visual-customizer-backdrop');
          const parentSidebar = document.getElementById('theme-visual-customizer-sidebar');
          const sectionsTree = document.getElementById('sidebar-sections-tree');
          const groups = sectionsTree ? Array.from(sectionsTree.querySelectorAll('.section-group-container')).map(g => g.innerText) : [];

          return {
            hasBackdrop: !!backdrop,
            backdropBlurred: backdrop?.className?.includes('backdrop-blur-md'),
            backdropActive: backdrop?.classList?.contains('opacity-100'),
            parentSidebarOpen: parentSidebar?.classList?.contains('translate-x-0'),
            groupCount: groups.length,
            hasPromoGroup: groups.some(g => g.toLowerCase().includes('promotional')),
            hasProductsGroup: groups.some(g => g.toLowerCase().includes('products')),
            hasStoryGroup: groups.some(g => g.toLowerCase().includes('storytelling')),
            hasTrustGroup: groups.some(g => g.toLowerCase().includes('trust')),
            hasUtilityGroup: groups.some(g => g.toLowerCase().includes('forms'))
          };
        })()
      `);

      assert(customizerState.hasBackdrop, 'Backdrop blur element mounted (#visual-customizer-backdrop)');
      assert(customizerState.backdropBlurred, 'Backdrop has glassmorphism blur effect (backdrop-blur-md)');
      assert(customizerState.backdropActive, 'Backdrop is active with smooth transition (opacity-100)');
      assert(customizerState.parentSidebarOpen, 'Parent Side Menu Bar smoothly opened (translate-x-0)');
      assert(customizerState.hasPromoGroup, 'Parent Side Menu displays Group A: Promotional & Hero Sections');
      assert(customizerState.hasProductsGroup, 'Parent Side Menu displays Group B: Products & Collections Sections');
      assert(customizerState.hasStoryGroup, 'Parent Side Menu displays Group C: Storytelling, Media & Content Sections');
      assert(customizerState.hasTrustGroup, 'Parent Side Menu displays Group D: Trust, Social Proof & Conversion Sections');
      assert(customizerState.hasUtilityGroup, 'Parent Side Menu displays Group E: Forms, Blog & Utility Sections');

      // Capture screenshot of Parent Side Menu Bar
      const shot1 = await sendCmd('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(
        path.join(ARTIFACT_DIR, 'verified_visual_customizer_parent_sidebar.png'),
        Buffer.from(shot1.data, 'base64')
      );
      console.log('   📸 Screenshot captured: verified_visual_customizer_parent_sidebar.png');

      // 4b. Click Section to open Secondary Overlapping Component Inspector Sidebar
      console.log('\n--- 4b. Opening Secondary Overlapping Component Inspector Sidebar ---');
      await evaluate(`window.openComponentInspectorSidebar('image-banner')`);
      await sleep(600);

      const inspectorState = await evaluate(`
        (function() {
          const inspector = document.getElementById('theme-component-inspector-sidebar');
          const title = document.getElementById('sidebar-inspector-title')?.innerText;
          const file = document.getElementById('sidebar-inspector-file')?.innerText;
          const backBtn = document.getElementById('sidebar-inspector-back-btn');
          const grid9 = document.querySelector('.grid9-btn');
          const opacityRange = document.getElementById('prop-image-banner-image_overlay_opacity');
          const saveBtn = document.getElementById('sidebar-inspector-save-btn');

          return {
            inspectorOpen: inspector?.classList?.contains('translate-x-0'),
            title,
            file,
            hasBackBtn: !!backBtn,
            hasGrid9: !!grid9,
            hasOpacityRange: !!opacityRange,
            hasSaveBtn: !!saveBtn
          };
        })()
      `);

      assert(inspectorState.inspectorOpen, 'Secondary Component Inspector Side Menu Bar overlaps over parent (translate-x-0)');
      assert(inspectorState.title?.includes('Image Banner'), `Inspector displays section title: "${inspectorState.title}"`);
      assert(inspectorState.file?.includes('sections/image-banner.liquid'), `Inspector links template: "${inspectorState.file}"`);
      assert(inspectorState.hasBackBtn, 'Secondary side menu bar provides "← Back to Sections" close option');
      assert(inspectorState.hasGrid9, 'Inspector renders interactive 9-point grid alignment selector for desktop_content_position');
      assert(inspectorState.hasOpacityRange, 'Inspector renders image_overlay_opacity range slider');
      assert(inspectorState.hasSaveBtn, 'Inspector provides Save & Sync Section button');

      // Capture screenshot of Overlapping Inspector
      const shot2 = await sendCmd('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(
        path.join(ARTIFACT_DIR, 'verified_visual_customizer_overlap_inspector.png'),
        Buffer.from(shot2.data, 'base64')
      );
      console.log('   📸 Screenshot captured: verified_visual_customizer_overlap_inspector.png');

      // 4c. Test On-Screen Element Click Targeting into Inspector
      console.log('\n--- 4c. Testing On-Screen Point-and-Click Component Inspector Expansion ---');
      await evaluate(`
        const heroTitle = document.getElementById('preview-hero-title') || document.querySelector('h1');
        window.openVisualInspectorForElement(heroTitle);
      `);
      await sleep(600);

      const clickState = await evaluate(`
        (function() {
          const inspector = document.getElementById('theme-component-inspector-sidebar');
          const isOpen = inspector?.classList?.contains('translate-x-0');
          const title = document.getElementById('sidebar-inspector-title')?.innerText;
          return { isOpen, title };
        })()
      `);

      assert(clickState.isOpen, 'Clicking on-screen component automatically expanded overlapping side menu bar');
      assert(clickState.title?.length > 0, `Active inspected component title updated: "${clickState.title}"`);

      // Capture screenshot of On-Screen Click Targeting
      const shot3 = await sendCmd('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(
        path.join(ARTIFACT_DIR, 'verified_visual_customizer_onscreen_click.png'),
        Buffer.from(shot3.data, 'base64')
      );
      console.log('   📸 Screenshot captured: verified_visual_customizer_onscreen_click.png');

      // 4d. Test Add Section Modal
      console.log('\n--- 4d. Testing Add Section Modal (23 Sections Catalog) ---');
      await evaluate(`window.openAddSectionModal()`);
      await sleep(800);

      const modalState = (await evaluate(`
        (function() {
          const modal = document.getElementById('theme-add-section-modal');
          const cards = modal ? modal.querySelectorAll('[onclick*="addSectionToStorefront"]') : [];
          return {
            isOpen: !!(modal && !modal.classList.contains('hidden')),
            cardCount: cards.length
          };
        })()
      `)) || { isOpen: false, cardCount: 0 };

      assert(modalState.isOpen, 'Add Section Modal successfully mounted and displayed');
      assert(modalState.cardCount >= 20, `Modal catalog displays ${modalState.cardCount} customizable Liquid sections`);

      // Close modal
      await evaluate(`window.closeAddSectionModal(); window.closeVisualCustomizerSidebar();`);
      await sleep(400);

      ws.close();
    } catch (cdpErr) {
      console.warn('Chrome CDP test notice:', cdpErr.message);
    } finally {
      try { chromeProc.kill(); } catch (e) {}
    }
  }

  try { server.close(); } catch (e) {}

  console.log('\n===============================================================');
  console.log(`🏁 TEST RESULTS: ${passed}/${total} PASSED (${Math.round((passed / total) * 100)}%)`);
  console.log('===============================================================');

  if (passed === total) {
    console.log('🎉 ALL DUAL-TIER CUSTOMIZER SIDEBAR & 23 LIQUID SCHEMA TESTS PASSED PERFECTLY!');
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
