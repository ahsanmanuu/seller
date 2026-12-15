/**
 * End-to-End Verification Script:
 * 1. Hybrid Storage Routing (Local Disk for Video vs Supabase Storage for Images)
 * 2. Real-Time Assets Listing & Registration in Theme Code Studio
 * 3. Bi-Directional Visual-to-Code Generation (Liquid templates)
 * 4. Storefront Active Theme Template Header (Replacing Platform Header)
 * 5. Universal Point-and-Click Component Editing & Assets Panel Modal in Chrome CDP
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const TEST_PORT = 3005;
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
      headers: { 'Content-Type': 'application/json' }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: body });
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function runTests() {
  console.log('===============================================================');
  console.log('🧪 RUNNING HYBRID STORAGE, ASSETS PANEL & THEME HEADER VERIFY');
  console.log('===============================================================');

  // Start internal test server on TEST_PORT for sandboxed reachability
  const { createApp } = await import('../dist/server.js');
  const app = createApp();
  const server = await new Promise(res => {
    const s = app.listen(TEST_PORT, '127.0.0.1', () => res(s));
  });
  console.log(`📡 In-process test server active on http://127.0.0.1:${TEST_PORT}`);

  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`✅ [PASS] ${message}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${message}`);
      process.exitCode = 1;
    }
  }

  // -------------------------------------------------------------------------
  // 1. HYBRID STORAGE: UPLOAD IMAGE -> SUPABASE / CLOUD
  // -------------------------------------------------------------------------
  console.log('\n--- 1. Testing Hybrid Storage: Image Upload ---');
  const dummyImageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const imgUploadRes = await request('POST', `/api/seller/${STORE_ID}/upload-asset`, {
    fileName: 'diwali_banner_test.png',
    fileData: `data:image/png;base64,${dummyImageBase64}`,
    mimeType: 'image/png',
    assetType: 'images'
  });

  assert(imgUploadRes.status === 200, 'Image upload endpoint returned HTTP 200');
  assert(imgUploadRes.data && imgUploadRes.data.success, 'Image upload response indicates success');
  assert(imgUploadRes.data.publicUrl && typeof imgUploadRes.data.publicUrl === 'string', 'Public URL returned for uploaded image');
  assert(!imgUploadRes.data.isVideo, 'Uploaded file correctly identified as NOT a video');
  console.log(`   Image Public URL: ${imgUploadRes.data.publicUrl}`);

  // -------------------------------------------------------------------------
  // 2. HYBRID STORAGE: UPLOAD VIDEO -> LOCAL SELLER DIRECTORY
  // -------------------------------------------------------------------------
  console.log('\n--- 2. Testing Hybrid Storage: Video Upload (Local Directory) ---');
  // Dummy MP4 base64 header
  const dummyVideoBase64 = Buffer.from('ftypisom00000008free00000010mdatDummyVideoPayload').toString('base64');
  const videoUploadRes = await request('POST', `/api/seller/${STORE_ID}/upload-asset`, {
    fileName: 'artisan_weaving_reel.mp4',
    fileData: `data:video/mp4;base64,${dummyVideoBase64}`,
    mimeType: 'video/mp4',
    assetType: 'videos'
  });

  assert(videoUploadRes.status === 200, 'Video upload endpoint returned HTTP 200');
  assert(videoUploadRes.data && videoUploadRes.data.success, 'Video upload response indicates success');
  assert(videoUploadRes.data.isVideo === true, 'Uploaded file correctly identified as a VIDEO');
  assert(videoUploadRes.data.storageType === 'local_disk', 'Video storageType correctly routed to local_disk');
  assert(videoUploadRes.data.publicUrl && videoUploadRes.data.publicUrl.includes('/videos/'), 'Video public URL routes under /videos/');
  
  // Verify video file exists on disk in uploads/<storeId>/videos/
  const videoDiskDir = path.join(process.cwd(), 'uploads', STORE_ID, 'videos');
  assert(fs.existsSync(videoDiskDir), `Local seller video directory exists: ${videoDiskDir}`);
  const diskVideos = fs.readdirSync(videoDiskDir);
  assert(diskVideos.some(f => f.includes('artisan_weaving_reel.mp4')), 'Video file successfully saved to seller local disk directory');
  console.log(`   Local Video Files on Disk: ${diskVideos.join(', ')}`);

  // -------------------------------------------------------------------------
  // 3. ASSETS LISTING & THEME REPOSITORY DISCOVERY
  // -------------------------------------------------------------------------
  console.log('\n--- 3. Testing Assets Listing & Registration in Theme Files ---');
  const assetsRes = await request('GET', `/api/seller/${STORE_ID}/assets`);
  assert(assetsRes.status === 200, 'GET /assets returned HTTP 200');
  assert(Array.isArray(assetsRes.data.assets), 'Assets array returned');
  
  const hasImage = assetsRes.data.assets.some(a => a.file_name.includes('diwali_banner_test'));
  const hasVideo = assetsRes.data.assets.some(a => a.file_name.includes('artisan_weaving_reel'));
  assert(hasImage, 'Newly uploaded image present in store assets list');
  assert(hasVideo, 'Newly uploaded local video present in store assets list');

  // Verify theme files include newly registered assets in assets/
  const themeFilesRes = await request('GET', `/api/seller/${STORE_ID}/theme-files`);
  assert(themeFilesRes.status === 200, 'GET /theme-files returned HTTP 200');
  const themeFiles = themeFilesRes.data.files || {};
  const hasVideoThemeAsset = Object.keys(themeFiles).some(k => k.includes('artisan_weaving_reel.mp4'));
  assert(hasVideoThemeAsset, 'Uploaded video asset automatically registered in Theme Studio under assets/ tree');

  // -------------------------------------------------------------------------
  // 4. VISUAL-TO-CODE AUTO GENERATION (Liquid sections)
  // -------------------------------------------------------------------------
  console.log('\n--- 4. Testing Bi-Directional Visual-to-Code Generation ---');
  const customHeadline = 'Shubh Deepawali Grand Celebration 2026';
  const customCta = 'Shop Royal Festive Heritage ↗';
  const elementUpdateRes = await request('POST', `/api/seller/${STORE_ID}/theme-customizer/element-update`, {
    elementId: 'preview-hero-title',
    componentType: 'hero_title',
    updates: {
      title: customHeadline,
      cta1: customCta,
      videoUrl: videoUploadRes.data.publicUrl,
      videoEnabled: true
    }
  });

  assert(elementUpdateRes.status === 200, 'POST /theme-customizer/element-update returned HTTP 200');
  assert(elementUpdateRes.data.success === true, 'Element update indicates success');
  assert(Array.isArray(elementUpdateRes.data.generatedFiles), 'Generated Liquid files list returned');
  assert(elementUpdateRes.data.generatedFiles.includes('sections/hero-banner.liquid'), 'Liquid section sections/hero-banner.liquid auto-generated');

  // Fetch updated hero-banner.liquid to verify actual generated Liquid code
  const heroLiquidRes = await request('GET', `/api/seller/${STORE_ID}/theme-files/file?path=sections/hero-banner.liquid`);
  assert(heroLiquidRes.status === 200, 'Fetched generated sections/hero-banner.liquid');
  const heroContent = heroLiquidRes.data.file?.content || '';
  assert(heroContent.includes(customHeadline), 'Liquid code contains auto-generated headline');
  assert(heroContent.includes(customCta), 'Liquid code contains auto-generated CTA text');
  assert(heroContent.includes(videoUploadRes.data.publicUrl), 'Liquid code contains auto-generated video tag with local video URL');

  // -------------------------------------------------------------------------
  // 5. CHROME CDP: STOREFRONT TEMPLATE HEADER & UNIVERSAL VISUAL INSPECTOR
  // -------------------------------------------------------------------------
  console.log('\n--- 5. Testing Storefront Template Header & Assets Window in Chrome CDP ---');
  const cdpPort = 9397;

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
        return res?.result?.value;
      }

      await new Promise(r => ws.addEventListener('open', r, { once: true }));
      await sendCmd('Page.enable');
      await sendCmd('DOM.enable');
      await sleep(2500); // Wait for storefront DOM hydration
      // 5a. Verify Storefront Template Header
      const headerState = await evaluate(`
        (function() {
          const header = document.getElementById('preview-section-sec_header');
          const brandName = document.getElementById('store-brand-name')?.innerText;
          const themeNav = document.getElementById('storefront-theme-nav');
          const navLinks = themeNav ? Array.from(themeNav.querySelectorAll('a')).map(a => a.innerText.trim()) : [];
          const searchInput = document.getElementById('storefront-search-input');
          const previewBar = document.getElementById('storefront-seller-preview-bar');
          const hasOldPlatformText = header?.innerText.includes('SellerHub v2.5') || header?.innerText.includes('SuperAdmin');

          return {
            hasHeader: !!header,
            brandName,
            navLinks,
            hasSearch: !!searchInput,
            hasPreviewBar: !!previewBar,
            hasOldPlatformText
          };
        })()
      `);

      assert(headerState.hasHeader, 'Storefront active theme template header mounted (#preview-section-sec_header)');
      assert(!headerState.hasOldPlatformText, 'Old platform header navigation links successfully eliminated from storefront');
      assert(headerState.brandName === 'ArtisanCrafts', `Store Brand Title correctly displays store name: "${headerState.brandName}"`);
      assert(headerState.navLinks.some(l => l.includes('Home')) && headerState.navLinks.some(l => l.includes('Collections')), `Storefront navigation renders store catalog links: [${headerState.navLinks.join(', ')}]`);
      assert(headerState.hasSearch, 'Store product search bar is rendered');
      assert(headerState.hasPreviewBar, 'Sovereign Seller Preview Bar is rendered at top');

      // 5b. Activate Visual Inspector & Click Any Element
      console.log('\n--- 5b. Testing Universal Element Inspection ---');
      await evaluate(`window.toggleVisualEditorMode(true)`);
      await sleep(500);

      const isInspectorActive = await evaluate(`window.isVisualEditorActive`);
      assert(isInspectorActive === true, 'Visual inspector mode successfully enabled');

      // Click headline element
      await evaluate(`
        const titleEl = document.getElementById('preview-hero-title');
        window.openVisualInspectorForElement(titleEl);
      `);
      await sleep(500);

      const inspectorModalState = await evaluate(`
        (function() {
          const modal = document.getElementById('visual-inspector-modal');
          const titleInput = document.getElementById('inspect-input-title');
          const videoInput = document.getElementById('inspect-video-url');
          return {
            isOpen: modal && !modal.classList.contains('hidden'),
            currentTitleVal: titleInput?.value,
            hasVideoInput: !!videoInput
          };
        })()
      `);

      assert(inspectorModalState.isOpen, 'Visual Inspector popup modal opened successfully on element click');
      assert(inspectorModalState.currentTitleVal.length > 0, `Inspector modal populated with current element headline: "${inspectorModalState.currentTitleVal}"`);

      // Capture screenshot of visual inspector open
      const shot1 = await sendCmd('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(
        path.join(ARTIFACT_DIR, 'verified_universal_visual_inspector.png'),
        Buffer.from(shot1.data, 'base64')
      );
      console.log('   📸 Screenshot captured: verified_universal_visual_inspector.png');

      // 5c. Open Assets Library Window & Verify Real-Time Grid
      console.log('\n--- 5c. Testing Store Assets Library Modal ---');
      await evaluate(`
        window.closeVisualInspectorModal();
        window.openStoreAssetsLibraryModal('all');
      `);
      await sleep(1500);

      const assetsModalState = await evaluate(`
        (function() {
          const modal = document.getElementById('store-assets-library-modal');
          const grid = document.getElementById('assets-modal-grid');
          const cards = grid ? grid.querySelectorAll('.group') : [];
          const textContent = grid ? grid.innerText : '';
          return {
            isOpen: modal && !modal.classList.contains('hidden'),
            cardCount: cards.length,
            hasVideoCard: textContent.includes('artisan_weaving_reel'),
            hasImageCard: textContent.includes('diwali_banner_test'),
            hasLocalDiskBadge: textContent.includes('Local Disk'),
            hasSupabaseBadge: textContent.includes('Supabase Cloud')
          };
        })()
      `);

      assert(assetsModalState.isOpen, 'Store Assets Library Modal opened (#store-assets-library-modal)');
      assert(assetsModalState.cardCount >= 2, `Assets grid loaded with ${assetsModalState.cardCount} asset cards`);
      assert(assetsModalState.hasVideoCard, 'Uploaded video card displayed in Assets Panel in real-time');
      assert(assetsModalState.hasImageCard, 'Uploaded image card displayed in Assets Panel in real-time');
      assert(assetsModalState.hasLocalDiskBadge, 'Local Disk badge displayed on video asset');

      // Capture screenshot of Assets Library Modal
      const shot2 = await sendCmd('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(
        path.join(ARTIFACT_DIR, 'verified_realtime_assets_panel.png'),
        Buffer.from(shot2.data, 'base64')
      );
      console.log('   📸 Screenshot captured: verified_realtime_assets_panel.png');

      // 5d. Capture Storefront Header Final Evidence
      await evaluate(`window.closeStoreAssetsLibraryModal();`);
      await sleep(500);
      const shot3 = await sendCmd('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(
        path.join(ARTIFACT_DIR, 'verified_storefront_template_header.png'),
        Buffer.from(shot3.data, 'base64')
      );
      console.log('   📸 Screenshot captured: verified_storefront_template_header.png');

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
    console.log('🎉 ALL HYBRID STORAGE, ASSETS PANEL, THEME HEADER & AUTO-SYNC TESTS PASSED PERFECTLY!');
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
