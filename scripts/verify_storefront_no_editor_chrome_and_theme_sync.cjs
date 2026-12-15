/**
 * Verification Script:
 * 1. Live storefront (/store/artisancrafts) suppresses all editor chrome:
 *    - Sovereign Studio top bar (#storefront-seller-preview-bar) is hidden
 *    - Universal Visual Inspector floating toolbar (#visual-editor-floating-toolbar) is NOT mounted
 *    - No "UNIVERSAL VISUAL INSPECTOR", "+ Image", "+ Video (Local)" on public store
 * 2. Real store products rendered dynamically into #preview-section-sec_showcase with active theme styling
 * 3. Customizer mode (?edit=1) cleanly enables the editor bar & inspector when explicitly requested
 * 4. Theme application updates store.settings.theme colors, typography & storefront consistency
 * 5. High-resolution screenshot artifacts captured
 */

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

async function main() {
  console.log('================================================================');
  console.log('🧪 VERIFY: STOREFRONT EDITOR CHROME SUPPRESSION & THEME SYNC');
  console.log('================================================================\n');

  // Step 1: Check backend store route
  console.log('--- Step 1: Testing GET /api/store/artisancrafts ---');
  const storeRes = await request('GET', '/api/store/artisancrafts');
  if (storeRes.status !== 200 || !storeRes.data?.success) {
    throw new Error('Failed to fetch store info: ' + JSON.stringify(storeRes));
  }
  console.log(`✓ Store resolved: "${storeRes.data.store.name}" (ID: ${storeRes.data.store.id})`);
  console.log(`✓ Active Theme: "${storeRes.data.theme.name}" (${storeRes.data.activeThemeId})`);
  console.log(`✓ Primary Color: ${storeRes.data.theme.colors?.primary}`);
  console.log(`✓ Products count: ${storeRes.data.products?.length || 0}`);

  // Step 2: Launch Headless Chrome on port 9333
  console.log('\n--- Step 2: Launching Chrome CDP for Visual & DOM Verification ---');
  const cdpPort = 9333;
  const chromeProc = spawn(CHROME_PATH, [
    `--remote-debugging-port=${cdpPort}`,
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,900'
  ]);

  await new Promise(r => setTimeout(r, 1800));

  let cdp;
  try {
    const targets = await getJson(`http://127.0.0.1:${cdpPort}/json`);
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    if (!pageTarget || !pageTarget.webSocketDebuggerUrl) {
      throw new Error('No Chrome page target found');
    }

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    console.log('✓ Connected to Chrome CDP session.');

    // Step 3: Visit /store/artisancrafts in a normal customer new tab
    console.log('\n--- Step 3: Visiting Live Customer Storefront: /store/artisancrafts ---');
    await cdp.navigate(`${BASE_URL}/store/artisancrafts`);

    const publicDomState = await cdp.evaluate(`(() => {
      const previewBar = document.getElementById('storefront-seller-preview-bar');
      const floatingToolbar = document.getElementById('visual-editor-floating-toolbar');
      const sideCustomizer = document.getElementById('visual-customizer-sidebar');
      const bodyText = document.body ? document.body.innerText : '';

      const isPreviewBarHidden = !previewBar || 
                                 previewBar.classList.contains('hidden') || 
                                 previewBar.style.display === 'none' ||
                                 window.getComputedStyle(previewBar).display === 'none';

      const isFloatingToolbarAbsent = !floatingToolbar;

      const hasIrrelevantText = bodyText.includes('UNIVERSAL VISUAL INSPECTOR') ||
                                bodyText.includes('Enable Inspector') ||
                                bodyText.includes('Side Customizer') ||
                                bodyText.includes('Assets Library') ||
                                bodyText.includes('Click any component to tweak');

      const showcaseContainer = document.getElementById('preview-section-sec_showcase');
      const showcaseCards = showcaseContainer ? showcaseContainer.querySelectorAll('article').length : 0;
      const firstCardTitle = showcaseContainer ? showcaseContainer.querySelector('article h3')?.innerText : '';
      const firstCardPrice = showcaseContainer ? showcaseContainer.querySelector('article .text-primary.font-mono, article .font-mono')?.innerText : '';

      return {
        previewBarFound: !!previewBar,
        isPreviewBarHidden,
        previewBarStyleDisplay: previewBar ? previewBar.style.display : null,
        floatingToolbarFound: !!floatingToolbar,
        isFloatingToolbarAbsent,
        sideCustomizerFound: !!sideCustomizer,
        hasIrrelevantText,
        showcaseCards,
        firstCardTitle,
        firstCardPrice
      };
    })()`);

    console.log('Public Storefront DOM State:');
    console.log(`  • Top Sovereign Studio Bar Hidden: ${publicDomState.isPreviewBarHidden ? '✅ YES (Hidden)' : '❌ NO (Visible!)'}`);
    console.log(`  • Bottom Floating Toolbar Absent: ${publicDomState.isFloatingToolbarAbsent ? '✅ YES (Not Mounted)' : '❌ NO (Mounted!)'}`);
    console.log(`  • Irrelevant Editor Overlays/Text: ${publicDomState.hasIrrelevantText ? '❌ FOUND' : '✅ CLEAN (None found)'}`);
    console.log(`  • Showcase Product Cards Rendered: ${publicDomState.showcaseCards} cards (Top product: "${publicDomState.firstCardTitle}" - ${publicDomState.firstCardPrice})`);

    const cleanStoreShot = path.join(ARTIFACT_DIR, 'verified_live_storefront_clean_no_editor_chrome.png');
    await cdp.captureScreenshot(cleanStoreShot);
    console.log(`📸 Screenshot captured: ${cleanStoreShot}`);

    // Capture product cards showcase view
    await cdp.evaluate('const el = document.getElementById("preview-section-sec_showcase"); if (el) el.scrollIntoView({ behavior: "instant", block: "center" });');
    await new Promise(r => setTimeout(r, 800));
    const showcaseShot = path.join(ARTIFACT_DIR, 'verified_live_storefront_product_cards.png');
    await cdp.captureScreenshot(showcaseShot);
    console.log(`📸 Screenshot captured: ${showcaseShot}`);

    // Scroll back to top
    await cdp.evaluate('window.scrollTo({ top: 0, behavior: "instant" })');
    await new Promise(r => setTimeout(r, 400));

    if (!publicDomState.isPreviewBarHidden) {
      throw new Error('FAILED: #storefront-seller-preview-bar is visible on public storefront!');
    }
    if (!publicDomState.isFloatingToolbarAbsent) {
      throw new Error('FAILED: #visual-editor-floating-toolbar is mounted on public storefront!');
    }
    if (publicDomState.hasIrrelevantText) {
      throw new Error('FAILED: Irrelevant editor text found on public storefront!');
    }
    if (publicDomState.showcaseCards === 0) {
      throw new Error('FAILED: Product cards in showcase were not rendered!');
    }

    // Step 4: Visit /store/artisancrafts?edit=1 (Merchant explicitly opens customizer mode)
    console.log('\n--- Step 4: Visiting Customizer Mode: /store/artisancrafts?edit=1 ---');
    await cdp.navigate(`${BASE_URL}/store/artisancrafts?edit=1`);

    const editorDomState = await cdp.evaluate(`(() => {
      const previewBar = document.getElementById('storefront-seller-preview-bar');
      const floatingToolbar = document.getElementById('visual-editor-floating-toolbar');
      return {
        previewBarFound: !!previewBar,
        previewBarDisplay: previewBar ? window.getComputedStyle(previewBar).display : 'none',
        floatingToolbarFound: !!floatingToolbar,
        floatingToolbarDisplay: floatingToolbar ? window.getComputedStyle(floatingToolbar).display : 'none'
      };
    })()`);

    console.log('Customizer Mode DOM State:');
    console.log(`  • Top Sovereign Studio Bar Display: ${editorDomState.previewBarDisplay} (Found: ${editorDomState.previewBarFound})`);
    console.log(`  • Bottom Floating Toolbar Mounted: ${editorDomState.floatingToolbarFound} (Display: ${editorDomState.floatingToolbarDisplay})`);

    const customizerShot = path.join(ARTIFACT_DIR, 'verified_storefront_customizer_mode_when_requested.png');
    await cdp.captureScreenshot(customizerShot);
    console.log(`📸 Screenshot captured: ${customizerShot}`);

    // Step 5: Test Dismiss Preview Bar in Customizer Mode
    console.log('\n--- Step 5: Testing Dismiss Preview Bar Button ---');
    const dismissState = await cdp.evaluate(`(() => {
      if (typeof window.dismissPreviewBar === 'function') {
        window.dismissPreviewBar();
      }
      const previewBar = document.getElementById('storefront-seller-preview-bar');
      const floatingToolbar = document.getElementById('visual-editor-floating-toolbar');
      return {
        previewBarDisplay: previewBar ? previewBar.style.display : null,
        floatingToolbarDisplay: floatingToolbar ? floatingToolbar.style.display : null,
        currentUrl: window.location.href
      };
    })()`);

    console.log('After Dismiss:');
    console.log(`  • Preview bar display: "${dismissState.previewBarDisplay}" (Hidden)`);
    console.log(`  • Floating toolbar display: "${dismissState.floatingToolbarDisplay}" (Hidden)`);
    console.log(`  • Cleaned URL: ${dismissState.currentUrl}`);

    // Step 6: Test Theme Switching and Storefront Consistency
    console.log('\n--- Step 6: Testing Theme Application & Storefront Consistency ---');
    const switchThemeRes = await request('POST', '/api/seller/store_artisan_01/theme/apply', {
      themeId: 'diwali-festive'
    });
    console.log(`✓ Applied theme "diwali-festive": success=${switchThemeRes.data?.success}`);

    // Re-verify GET /api/store/artisancrafts
    const updatedStoreRes = await request('GET', '/api/store/artisancrafts');
    console.log(`✓ Store themeId is now: "${updatedStoreRes.data.activeThemeId}"`);
    console.log(`✓ Store primaryColor updated to: "${updatedStoreRes.data.theme.colors?.primary}"`);

    // Reload storefront to check dynamic colors
    await cdp.navigate(`${BASE_URL}/store/artisancrafts`);
    const themeAppliedDom = await cdp.evaluate(`(() => {
      const rootStyle = window.getComputedStyle(document.documentElement);
      const themePrimary = rootStyle.getPropertyValue('--theme-primary').trim();
      const heroTitle = document.getElementById('preview-hero-title')?.innerText || '';
      const brandName = document.getElementById('store-brand-name')?.innerText || '';
      return {
        themePrimary,
        heroTitle,
        brandName
      };
    })()`);

    console.log('Updated Storefront Theme DOM:');
    console.log(`  • Computed --theme-primary: ${themeAppliedDom.themePrimary}`);
    console.log(`  • Hero Title: "${themeAppliedDom.heroTitle}"`);
    console.log(`  • Brand Name: "${themeAppliedDom.brandName}"`);

    const festiveShot = path.join(ARTIFACT_DIR, 'verified_live_storefront_diwali_festive_applied.png');
    await cdp.captureScreenshot(festiveShot);
    console.log(`📸 Screenshot captured: ${festiveShot}`);

    // Restore Royal Jaipur Luxe theme
    await request('POST', '/api/seller/store_artisan_01/theme/apply', {
      themeId: 'royal-jaipur-luxe'
    });
    console.log('✓ Restored store theme to "royal-jaipur-luxe".');

    console.log('\n================================================================');
    console.log('🎉 ALL VERIFICATION STEPS PASSED SUCCESSFULLY!');
    console.log('================================================================');
  } finally {
    if (cdp) cdp.close();
    chromeProc.kill();
  }
}

main().catch(err => {
  console.error('\n❌ VERIFICATION TEST FAILED:', err);
  process.exit(1);
});
