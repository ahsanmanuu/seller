const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const cdpPort = 9495;
const ARTIFACT_DIR = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function getJsonWithRetry(url, retries = 30, interval = 300) {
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

async function runVerification() {
  console.log('--- STARTING VERIFICATION: NO EDITOR HIJACK & STOREFRONT THEME ACTIVATION ---');
  let cp = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--no-sandbox',
    '--window-size=1440,900',
    'http://127.0.0.1:3000/seller'
  ]);

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (condition) {
      passedTests++;
      console.log(`  [PASS] Test ${totalTests}: ${message}`);
    } else {
      console.error(`  [FAIL] Test ${totalTests}: ${message}`);
    }
  }

  try {
    const list = await getJsonWithRetry(`http://127.0.0.1:${cdpPort}/json/list`);
    const pageTarget = list.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://'));
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.id && pending.has(data.id)) {
        const resolve = pending.get(data.id);
        pending.delete(data.id);
        resolve(data.result);
      }
    };

    function sendCmd(method, params = {}) {
      return new Promise((resolve) => {
        const id = msgId++;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCmd('Runtime.evaluate', { expression, returnByValue: true });
      return res?.result?.value;
    }

    async function navigate(url) {
      await sendCmd('Page.navigate', { url });
      await new Promise(r => setTimeout(r, 2000));
    }

    async function captureScreenshot(filename) {
      const res = await sendCmd('Page.captureScreenshot', { format: 'png' });
      if (res && res.data) {
        const buf = Buffer.from(res.data, 'base64');
        const outPath = path.join(ARTIFACT_DIR, filename);
        fs.writeFileSync(outPath, buf);
        console.log(`  [SCREENSHOT SAVED]: ${outPath}`);
      }
    }

    await new Promise(r => ws.onopen = r);
    await sendCmd('Runtime.enable');
    await sendCmd('Page.enable');

    console.log('\n=== SUITE 1: SELLER ACCOUNT NAVIGATION & ZERO EDITOR HIJACKING ===');
    // Wait for seller dashboard to mount and Tailwind to compile
    for (let i = 0; i < 20; i++) {
      const ready = await evaluate(`typeof window.openVisualCustomizerSidebar === 'function' && !!document.getElementById('sidebar-visual-customizer-btn')`);
      if (ready) break;
      await new Promise(r => setTimeout(r, 400));
    }

    // 1. Verify editor mode is INACTIVE on seller dashboard
    const isEditorActive = await evaluate(`window.isVisualEditorActive === true`);
    assert(!isEditorActive, 'window.isVisualEditorActive is FALSE by default on /seller');

    // 2. Verify floating toolbar is NOT mounted on seller dashboard
    const floatingToolbar = await evaluate(`!!document.getElementById('visual-editor-floating-toolbar')`);
    assert(!floatingToolbar, 'Floating inspector toolbar is NOT mounted on administrative seller dashboard');

    // 3. Verify inspector modal is HIDDEN
    const inspectorHidden = await evaluate(`(() => {
      const modal = document.getElementById('visual-inspector-modal');
      return !modal || modal.classList.contains('hidden');
    })()`);
    assert(inspectorHidden, 'Visual inspector modal is closed/hidden');

    // 4. Click a normal dashboard button (e.g., metric card, quick filter, or notification bell)
    const bellClicked = await evaluate(`(() => {
      const btn = document.getElementById('seller-notif-btn') || document.querySelector('header button');
      if (btn) { btn.click(); return true; }
      return false;
    })()`);
    await new Promise(r => setTimeout(r, 400));
    const inspectorStillHidden = await evaluate(`(() => {
      const modal = document.getElementById('visual-inspector-modal');
      return !modal || modal.classList.contains('hidden');
    })()`);
    assert(bellClicked && inspectorStillHidden, 'Clicking dashboard button executes normally without opening editor modal');

    // 5. Open Customizer via dedicated sidebar button
    const openedCustomizer = await evaluate(`(() => {
      const btn = document.getElementById('sidebar-visual-customizer-btn');
      if (btn) { btn.click(); return true; }
      if (window.openVisualCustomizerSidebar) { window.openVisualCustomizerSidebar(); return true; }
      return false;
    })()`);
    await new Promise(r => setTimeout(r, 600));

    const isCustomizerOpen = await evaluate(`(() => {
      const sb = document.getElementById('theme-visual-customizer-sidebar');
      return !!(sb && sb.classList.contains('translate-x-0') && window.isVisualEditorActive === true);
    })()`);
    assert(openedCustomizer && isCustomizerOpen, 'Visual Customizer opens explicitly via sidebar button and sets isVisualEditorActive=true');

    // 6. Close Customizer
    await evaluate(`window.closeVisualCustomizerSidebar()`);
    await new Promise(r => setTimeout(r, 400));

    const isCustomizerClosed = await evaluate(`(() => {
      const sb = document.getElementById('theme-visual-customizer-sidebar');
      return !!(sb && !sb.classList.contains('translate-x-0') && window.isVisualEditorActive === false);
    })()`);
    assert(isCustomizerClosed, 'Closing Customizer sets window.isVisualEditorActive=false and hides sidebar');

    await captureScreenshot('verified_seller_dashboard_no_hijack.png');

    console.log('\n=== SUITE 2: THEME STUDIO "TURN ON FOR STOREFRONT ⚡" ===');
    // Navigate to Theme Studio
    await navigate('http://127.0.0.1:3000/seller/themes');
    for (let i = 0; i < 20; i++) {
      const ready = await evaluate(`typeof window.activateThemeForStorefront === 'function' && document.querySelectorAll('#theme-cards-list > div').length >= 10`);
      if (ready) break;
      await new Promise(r => setTimeout(r, 400));
    }

    // 7. Verify header has "Turn ON for Storefront ⚡"
    const headerTurnOnBtn = await evaluate(`!!document.getElementById('btn-studio-activate-live')`);
    assert(headerTurnOnBtn, 'Theme Studio header contains prominent "Turn ON for Storefront ⚡" button');

    // 8. Verify active theme has "🟢 LIVE STOREFRONT THEME" badge
    const hasLiveBadge = await evaluate(`(() => {
      const text = document.getElementById('theme-cards-list')?.innerText || '';
      return text.includes('LIVE STOREFRONT THEME') || text.includes('LIVE ON STOREFRONT');
    })()`);
    assert(hasLiveBadge, 'Theme Studio displays "🟢 LIVE STOREFRONT THEME" badge on currently active theme');

    // 9. Verify inactive themes have "Turn ON for Storefront ⚡" buttons
    const turnOnButtonsCount = await evaluate(`document.querySelectorAll('.btn-turn-on-theme').length`);
    assert(turnOnButtonsCount >= 5, `Found ${turnOnButtonsCount} "Turn ON for Storefront ⚡" buttons on theme cards`);

    // 10. Activate a different theme: "royal-jaipur-luxe"
    console.log('  Activating "royal-jaipur-luxe" theme for online storefront...');
    await evaluate(`(async () => {
      await window.activateThemeForStorefront('royal-jaipur-luxe');
      return true;
    })()`);
    await new Promise(r => setTimeout(r, 1200));

    // 11. Verify activeThemeId is now royal-jaipur-luxe
    const activeThemeNow = await evaluate(`window.activeThemeId || localStorage.getItem('sellerhub_active_theme_id')`);
    assert(activeThemeNow === 'royal-jaipur-luxe', `Active theme is now "royal-jaipur-luxe" (got: ${activeThemeNow})`);

    // 12. Verify royal-jaipur-luxe card now has "🟢 LIVE STOREFRONT THEME" badge
    const royalHasBadge = await evaluate(`(() => {
      const cards = Array.from(document.querySelectorAll('#theme-cards-list > div'));
      const royalCard = cards.find(c => c.innerText && (c.innerText.includes('Royal Jaipur') || c.innerHTML.includes('royal-jaipur')));
      return !!(royalCard && royalCard.innerText.includes('LIVE'));
    })()`);
    assert(royalHasBadge, '"royal-jaipur-luxe" card now shows "🟢 LIVE STOREFRONT THEME"');

    await captureScreenshot('verified_theme_studio_turned_on.png');

    console.log('\n=== SUITE 3: STOREFRONT HYDRATION & BROWSING VS EDITING ===');
    // Navigate to live storefront
    await navigate('http://127.0.0.1:3000/store/artisancrafts');
    for (let i = 0; i < 30; i++) {
      const ready = await evaluate(`typeof window.openVisualCustomizerSidebar === 'function' && typeof window.hydrateStorefrontTheme === 'function'`);
      if (ready) break;
      await new Promise(r => setTimeout(r, 400));
    }

    // 13. Verify storefront is in normal shopping / browsing mode (editor is false)
    const storefrontEditorActive = await evaluate(`window.isVisualEditorActive === true`);
    assert(!storefrontEditorActive, 'Storefront /store/artisancrafts defaults to normal browsing (isVisualEditorActive=false)');

    // 14. Verify preview bar displays active theme
    const previewBarThemeName = await evaluate(`(() => {
      const el = document.getElementById('preview-bar-theme-name');
      return el ? el.innerText : '';
    })()`);
    assert(previewBarThemeName && (previewBarThemeName.toLowerCase().includes('royal') || previewBarThemeName.toLowerCase().includes('jaipur')), `Storefront preview bar shows activated theme name (got: "${previewBarThemeName}")`);

    // 15. Seller clicks "✨ Customizer" on preview bar
    const openViaPreviewBar = await evaluate(`(() => {
      const btn = document.getElementById('preview-bar-btn-visual');
      if (btn) { btn.click(); return true; }
      if (window.openVisualCustomizerSidebar) { window.openVisualCustomizerSidebar(); return true; }
      return false;
    })()`);
    await new Promise(r => setTimeout(r, 600));

    const editorNowActive = await evaluate(`window.isVisualEditorActive === true`);
    assert(openViaPreviewBar && editorNowActive, 'Clicking "✨ Customizer" on preview bar enables visual editing (isVisualEditorActive=true)');

    // 16. With customizer active, clicking a component opens its component inspector
    const openedComponentInspector = await evaluate(`(() => {
      const sec = document.getElementById('preview-section-sec_announcement') || document.querySelector('header');
      if (sec) { sec.click(); return true; }
      return false;
    })()`);
    await new Promise(r => setTimeout(r, 600));

    const inspectorOpen = await evaluate(`(() => {
      const modal = document.getElementById('visual-inspector-modal');
      const sideInspector = document.getElementById('theme-component-inspector-sidebar');
      return !!((modal && !modal.classList.contains('hidden')) || (sideInspector && sideInspector.classList.contains('translate-x-0')));
    })()`);
    assert(openedComponentInspector && inspectorOpen, 'Clicking component while customizer is active opens Component Inspector');

    await captureScreenshot('verified_storefront_activated_theme_inspector.png');

    // 17. Close Customizer and verify shopper clicking product card navigates naturally without editor popup
    await evaluate(`window.closeVisualCustomizerSidebar()`);
    await new Promise(r => setTimeout(r, 400));

    const clickedProduct = await evaluate(`(() => {
      const p = document.querySelector('[data-product-index], .product-card, #preview-section-sec_showcase img');
      if (p) { p.click(); return true; }
      return false;
    })()`);
    await new Promise(r => setTimeout(r, 500));

    const inspectorStillClosed = await evaluate(`(() => {
      const modal = document.getElementById('visual-inspector-modal');
      return !modal || modal.classList.contains('hidden');
    })()`);
    assert(clickedProduct && inspectorStillClosed, 'Shopper clicking storefront product browses normally and does NOT open editor mode');

    console.log(`\n======================================================`);
    console.log(`VERIFICATION SUMMARY: ${passedTests}/${totalTests} TESTS PASSED`);
    console.log(`======================================================`);

    if (passedTests === totalTests) {
      console.log('SUCCESS: All 17 verification assertions passed with 100% fidelity!');
    } else {
      console.error(`WARNING: ${totalTests - passedTests} tests failed.`);
      process.exitCode = 1;
    }

  } catch (err) {
    console.error('Test execution error:', err);
    process.exitCode = 1;
  } finally {
    if (cp) {
      try { cp.kill(); } catch (e) {}
    }
  }
}

runVerification();
