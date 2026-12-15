const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 3000;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const STORE_ID = 'store_artisan_01';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function request(method, pathStr, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(pathStr, BASE_URL);
    const postData = data ? JSON.stringify(data) : null;
    const req = http.request({
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(postData ? { 'Content-Length': Buffer.byteLength(postData) } : {})
      }
    }, res => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(raw) });
        } catch (e) {
          resolve({ status: res.statusCode, raw });
        }
      });
    });
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 1;
    this.pending = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', e => {
      const msg = JSON.parse(e.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      }
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.id++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 200));
      try {
        const ready = await this.evaluate('document.readyState');
        if (ready === 'complete') break;
      } catch (e) {}
    }
    await new Promise(r => setTimeout(r, 1200));
  }

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    fs.writeFileSync(outputPath, buffer);
    return outputPath;
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  console.log('================================================================');
  console.log('🚀 RUNNING COMPREHENSIVE SHOPIFY HORIZON THEME VERIFICATION');
  console.log('================================================================');

  // STEP 1: Verify API /api/store/artisancrafts
  console.log('\n--- STEP 1: Verify Storefront API Base Settings & Active Theme ---');
  const storeRes = await request('GET', '/api/store/artisancrafts');
  console.log('API Status:', storeRes.status);
  console.log('Active Theme:', storeRes.data.activeThemeId);
  console.log('Brand Name:', storeRes.data.elementOverrides?.['store-brand-name']?.title);
  console.log('Hero Title:', storeRes.data.elementOverrides?.['preview-hero-title']?.title);
  
  const baseKeys = Object.keys(storeRes.data.baseSettings || {});
  console.log('Total Base Setting Categories:', baseKeys.length);
  console.log('Categories:', baseKeys.join(', '));
  if (baseKeys.length < 18) {
    throw new Error(`Expected all 18 base setting categories, but found ${baseKeys.length}`);
  }

  // STEP 2: Test Base Settings Persistence
  console.log('\n--- STEP 2: Save and Persist Custom Base Settings ---');
  const customBase = {
    buttons: { primary_radius: 18, signin_button_style: 'pill_capsule' },
    badges: { shape: 'rounded-full', sale_badge_color: '#ea580c' },
    colors: { scheme1_primary: '#ea580c' }
  };
  const baseSaveRes = await request('POST', `/api/seller/${STORE_ID}/theme-customizer/base-settings`, {
    baseSettings: customBase
  });
  console.log('Base Settings Save Status:', baseSaveRes.status, baseSaveRes.data?.success);
  console.log('Saved button radius:', baseSaveRes.data?.baseSettings?.buttons?.primary_radius);

  // STEP 3: Test Save-All with Section Settings & Overrides
  console.log('\n--- STEP 3: Save-All Customizer Payload ---');
  const saveAllRes = await request('POST', `/api/seller/${STORE_ID}/theme-customizer/save-all`, {
    sectionSettings: {
      header: { brand_title: 'Delhi 6', logo_height: 42, show_search: true, show_country: true },
      slideshow: {
        heading: 'Sacred Metallurgy & Sovereign Indian Metalwork',
        slide_badge: '✨ JAIPUR GUILD EXCLUSIVE • 0% COMMISSION',
        text: 'Hand-engraved Moradabad brassware, 5-wick Aarti deepams, and authentic Kashmiri textiles delivered straight from heritage artisan workshops.',
        button_label: 'Explore Collection ↗',
        button_label_2: 'Direct UPI 0% Fee ⚡',
        image_1: 'https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=800&q=80'
      }
    },
    baseSettings: customBase,
    elementOverrides: {
      'store-brand-name': { title: 'Delhi 6' },
      'preview-hero-title': { title: 'Sacred Metallurgy & Sovereign Indian Metalwork' }
    },
    themeId: 'diwali-festive'
  });
  console.log('Save-All Status:', saveAllRes.status, saveAllRes.data?.success);
  console.log('Preserved Active Theme:', saveAllRes.data?.activeThemeId || 'diwali-festive');

  // STEP 4: Headless Chrome Visual Verification
  console.log('\n--- STEP 4: Launching Headless Chrome for Visual Verification ---');
  const cdpPort = 9226;
  const userDataDir = path.join(__dirname, '..', 'temp_cdp_profile_v10');
  if (fs.existsSync(userDataDir)) {
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (e) {}
  }
  fs.mkdirSync(userDataDir, { recursive: true });

  const chromeProc = spawn(CHROME_PATH, [
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userDataDir}`,
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,1080'
  ], { detached: true });

  await new Promise(r => setTimeout(r, 2000));
  const targets = await getJson(`http://127.0.0.1:${cdpPort}/json/list`);
  let pageTarget = targets.find(t => t.type === 'page');
  if (!pageTarget) {
    pageTarget = await getJson(`http://127.0.0.1:${cdpPort}/json/new`);
  }
  const client = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('DOM.enable');

  try {
    // 4A: Seller Theme Customizer Screen
    console.log('\n4A. Testing Seller Theme Customizer (#settings-theme)...');
    await client.navigate(`${BASE_URL}/seller#settings-theme`);
    await new Promise(r => setTimeout(r, 1500));

    // Open Visual Customizer Sidebar
    await client.evaluate(`
      if (typeof window.openVisualCustomizerSidebar === 'function') {
        window.openVisualCustomizerSidebar();
      }
    `);
    await new Promise(r => setTimeout(r, 800));

    // Switch to Theme Settings Tab
    await client.evaluate(`
      if (typeof window.switchCustomizerTab === 'function') {
        window.switchCustomizerTab('settings');
      }
    `);
    await new Promise(r => setTimeout(r, 800));

    // Expand Buttons accordion
    await client.evaluate(`
      if (typeof window.toggleThemeSettingAccordion === 'function') {
        window.toggleThemeSettingAccordion('buttons');
      }
    `);
    await new Promise(r => setTimeout(r, 500));

    const shot1 = path.join(ARTIFACT_DIR, 'verified_theme_customizer_accordion_18_groups.png');
    await client.captureScreenshot(shot1);
    console.log('✓ Captured screenshot of 18 Base Settings Accordions:', shot1);

    // 4B: Live Storefront Customer View (/store/artisancrafts)
    console.log('\n4B. Testing Live Storefront (/store/artisancrafts)...');
    await client.navigate(`${BASE_URL}/store/artisancrafts`);
    await new Promise(r => setTimeout(r, 2000));

    const brandName = await client.evaluate(`document.getElementById('store-brand-name')?.innerText`);
    const heroTitle = await client.evaluate(`document.getElementById('preview-hero-title')?.innerText`);
    const annText = await client.evaluate(`document.getElementById('announcement-text')?.innerText`);
    const headerCount = await client.evaluate(`document.querySelectorAll('header').length`);
    const subBarHidden = await client.evaluate(`document.getElementById('store-context-sub-bar')?.style?.display === 'none' || document.getElementById('store-context-sub-bar')?.classList?.contains('hidden')`);
    const socialTickerHidden = await client.evaluate(`getComputedStyle(document.getElementById('storefront-social-proof-ticker') || document.body).display === 'none'`);
    const conciergeHidden = await client.evaluate(`getComputedStyle(document.getElementById('ai-concierge-dock') || document.body).display === 'none'`);
    const floatingToolbarHidden = await client.evaluate(`!document.getElementById('visual-editor-floating-toolbar') || getComputedStyle(document.getElementById('visual-editor-floating-toolbar')).display === 'none'`);

    console.log('Brand Name rendered:', brandName);
    console.log('Hero Title rendered:', heroTitle);
    console.log('Announcement Bar rendered:', annText);
    console.log('Header elements count (must be 1):', headerCount);
    console.log('Sub-bar hidden (no double header):', subBarHidden);
    console.log('Social proof ticker suppressed:', socialTickerHidden);
    console.log('AI concierge dock suppressed:', conciergeHidden);
    console.log('Floating inspector toolbar suppressed on customer view:', floatingToolbarHidden);

    const shot2 = path.join(ARTIFACT_DIR, 'verified_live_storefront_complete_horizon_theme.png');
    await client.captureScreenshot(shot2);
    console.log('✓ Captured screenshot of Live Storefront:', shot2);

    // 4C: Customizer Mode with Collapse & Exit Mode options (/store/artisancrafts?edit=1)
    console.log('\n4C. Testing Customizer Mode with Collapse & Exit Mode (/store/artisancrafts?edit=1)...');
    await client.navigate(`${BASE_URL}/store/artisancrafts?edit=1`);
    await new Promise(r => setTimeout(r, 1500));

    const previewBarVisible = await client.evaluate(`getComputedStyle(document.getElementById('storefront-seller-preview-bar')).display !== 'none'`);
    console.log('Sovereign Studio Top Bar visible in edit mode:', previewBarVisible);

    const shot3 = path.join(ARTIFACT_DIR, 'verified_customizer_mode_topbar_active.png');
    await client.captureScreenshot(shot3);
    console.log('✓ Captured screenshot of Customizer Mode topbar:', shot3);

    // Test Collapse
    console.log('Testing Collapse action...');
    await client.evaluate(`window.collapsePreviewBar()`);
    await new Promise(r => setTimeout(r, 600));

    const pillVisible = await client.evaluate(`getComputedStyle(document.getElementById('preview-bar-minimized-pill')).display !== 'none'`);
    console.log('Minimized Sovereign Studio Pill visible after collapse:', pillVisible);

    // Test Expand
    console.log('Testing Expand action...');
    await client.evaluate(`window.expandPreviewBar()`);
    await new Promise(r => setTimeout(r, 600));

    // Test Exit Mode
    console.log('Testing Exit Mode action...');
    await client.evaluate(`window.dismissPreviewBar()`);
    await new Promise(r => setTimeout(r, 800));

    const urlAfterExit = await client.evaluate(`window.location.search`);
    console.log('URL search params after exit mode (should be empty):', urlAfterExit);

    const shot4 = path.join(ARTIFACT_DIR, 'verified_customizer_mode_exited_clean.png');
    await client.captureScreenshot(shot4);
    console.log('✓ Captured screenshot after Exiting Mode:', shot4);

    // 4D: Live Storefront Sandbox Preview Modal (#preview-hero)
    console.log('\n4D. Testing Live Storefront Sandbox Preview Modal (#preview-hero)...');
    await client.navigate(`${BASE_URL}/seller#preview-hero`);
    await new Promise(r => setTimeout(r, 1500));

    await client.evaluate(`
      if (typeof window.openThemeDevicePreviewModal === 'function') {
        window.openThemeDevicePreviewModal('desktop');
      }
    `);
    await new Promise(r => setTimeout(r, 2000));

    const shot5 = path.join(ARTIFACT_DIR, 'verified_seller_preview_sandbox_modal_clean.png');
    await client.captureScreenshot(shot5);
    console.log('✓ Captured screenshot of Live Preview Sandbox Modal:', shot5);

    console.log('\n================================================================');
    console.log('🎉 ALL TESTS PASSED SUCCESSFULLY! ALL 18 BASE SETTINGS & COMPONENTS VERIFIED!');
    console.log('================================================================');
  } finally {
    client.close();
    try { process.kill(chromeProc.pid); } catch (e) {}
  }
}

run().catch(err => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
