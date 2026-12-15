const { spawn } = require('child_process');
const http = require('http');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const cdpPort = 9499;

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
  console.log('--- STARTING THEME EDITING VERIFICATION SUITE ---');
  let cp = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--no-sandbox',
    '--window-size=1440,900',
    'http://127.0.0.1:3000/store/artisancrafts'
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

    await new Promise(r => ws.onopen = r);
    await sendCmd('Runtime.enable');
    await sendCmd('Page.enable');

    console.log('\n=== SUITE 1: STOREFRONT PREVIEW POINT-AND-CLICK THEME EDITING ===');
    // Wait for Tailwind CDN and scripts to complete hydration
    for (let i = 0; i < 20; i++) {
      const ready = await evaluate(`typeof window.openVisualCustomizerSidebar === 'function'`);
      if (ready) break;
      await new Promise(r => setTimeout(r, 300));
    }

    // 1. Check preview bar
    const previewBarExists = await evaluate(`!!document.getElementById('storefront-seller-preview-bar')`);
    assert(previewBarExists, 'Storefront Seller Preview Bar is rendered at top of page');

    // 2. Open Visual Customizer Sidebar
    await evaluate(`window.openVisualCustomizerSidebar()`);
    await new Promise(r => setTimeout(r, 400));

    const sidebarOpen = await evaluate(`document.getElementById('theme-visual-customizer-sidebar')?.classList.contains('translate-x-0')`);
    assert(sidebarOpen, 'Visual Customizer Sidebar smoothly opens (translate-x-0)');

    // 3. Verify Backdrop pointer-events on desktop
    const backdropPointerEvents = await evaluate(`document.getElementById('visual-customizer-backdrop')?.classList.contains('pointer-events-none')`);
    assert(backdropPointerEvents, 'Backdrop has pointer-events: none on desktop, allowing canvas click-through');

    // 4. Click Hero Title to inspect
    await evaluate(`
      const heroTitle = document.getElementById('preview-hero-title');
      window.handleCanvasElementClick(heroTitle);
    `);
    await new Promise(r => setTimeout(r, 500));

    const inspectorOpen = await evaluate(`document.getElementById('theme-component-inspector-sidebar')?.classList.contains('translate-x-0')`);
    assert(inspectorOpen, 'Component Inspector Sidebar opens on canvas element click');

    const inspectorTitle = await evaluate(`document.getElementById('sidebar-inspector-title')?.textContent`);
    assert(inspectorTitle && inspectorTitle.includes('Hero'), `Component Inspector shows Slideshow / Hero properties (got: "${inspectorTitle}")`);

    // 5. Test Live DOM Update on input
    await evaluate(`window.onCustomizerLiveInput('slideshow', 'heading', 'Regal Moradabad Brasswork Exclusive')`);
    const updatedHeroText = await evaluate(`document.getElementById('preview-hero-title')?.innerText`);
    assert(updatedHeroText && updatedHeroText.includes('Regal Moradabad'), `Hero Title live-updates on canvas (got: "${updatedHeroText}")`);

    // 6. Click Header / Logo to inspect
    await evaluate(`
      const logo = document.getElementById('store-brand-title') || document.querySelector('#preview-section-sec_header');
      window.handleCanvasElementClick(logo);
    `);
    await new Promise(r => setTimeout(r, 500));

    const headerInspectorTitle = await evaluate(`document.getElementById('sidebar-inspector-title')?.textContent`);
    assert(headerInspectorTitle && headerInspectorTitle.includes('Header'), `Inspector switches to Header (got: "${headerInspectorTitle}")`);

    // 7. Click Announcement Bar
    await evaluate(`
      const ann = document.getElementById('preview-section-sec_announcement');
      window.handleCanvasElementClick(ann);
    `);
    await new Promise(r => setTimeout(r, 500));

    const annInspectorTitle = await evaluate(`document.getElementById('sidebar-inspector-title')?.textContent`);
    assert(annInspectorTitle && annInspectorTitle.includes('Announcement'), `Inspector switches to Announcement Bar (got: "${annInspectorTitle}")`);

    // 8. Click Footer
    await evaluate(`
      const footer = document.getElementById('preview-section-sec_footer');
      window.handleCanvasElementClick(footer);
    `);
    await new Promise(r => setTimeout(r, 500));

    const footerInspectorTitle = await evaluate(`document.getElementById('sidebar-inspector-title')?.textContent`);
    assert(footerInspectorTitle && footerInspectorTitle.includes('Footer'), `Inspector switches to Modern Luxury Footer (got: "${footerInspectorTitle}")`);

    // 9. Close Customizer
    await evaluate(`window.closeVisualCustomizerSidebar()`);
    await new Promise(r => setTimeout(r, 400));
    const sidebarClosed = await evaluate(`!document.getElementById('theme-visual-customizer-sidebar')?.classList.contains('translate-x-0')`);
    assert(sidebarClosed, 'Visual Customizer Sidebar closes cleanly on close action');

    console.log('\n=== SUITE 2: THEME STUDIO (/seller/themes) ACTION BUTTONS & CUSTOMIZER ===');
    await evaluate(`window.location.href = 'http://127.0.0.1:3000/seller/themes'`);
    await new Promise(r => setTimeout(r, 2500));

    // 10. Check buttons in theme studio
    const hasCustomizerBtn = await evaluate(`!!document.getElementById('btn-studio-open-customizer')`);
    assert(hasCustomizerBtn, 'Theme Studio Header has "✨ Visual Customizer" button');

    const hasCodeEditorBtn = await evaluate(`!!document.getElementById('btn-studio-code-editor')`);
    assert(hasCodeEditorBtn, 'Theme Studio Header has "</> Code" button');

    const hasImportZipBtn = await evaluate(`!!document.getElementById('btn-studio-import-zip')`);
    assert(hasImportZipBtn, 'Theme Studio Header has "Import ZIP" button');

    // 11. Launch Visual Customizer from Theme Studio
    await evaluate(`document.getElementById('btn-studio-open-customizer')?.click()`);
    await new Promise(r => setTimeout(r, 600));

    const studioSidebarOpen = await evaluate(`document.getElementById('theme-visual-customizer-sidebar')?.classList.contains('translate-x-0')`);
    assert(studioSidebarOpen, 'Visual Customizer launches inside Theme Studio (/seller/themes)');

    // 12. Launch Theme Code Editor from Theme Studio
    await evaluate(`window.closeVisualCustomizerSidebar()`);
    await evaluate(`document.getElementById('btn-studio-code-editor')?.click()`);
    await new Promise(r => setTimeout(r, 600));

    const codeEditorModalOpen = await evaluate(`!document.getElementById('theme-code-editor-modal')?.classList.contains('hidden')`);
    assert(codeEditorModalOpen, 'Theme Code Editor Modal opens in Theme Studio (/seller/themes)');

    console.log('\n=== SUITE 3: SELLER DASHBOARD (/seller) DIRECT NAVIGATION ===');
    await evaluate(`window.location.href = 'http://127.0.0.1:3000/seller'`);
    await new Promise(r => setTimeout(r, 2500));

    // 13. Check sidebar visual customizer button
    const hasNavCustomizerBtn = await evaluate(`!!document.getElementById('sidebar-visual-customizer-btn')`);
    assert(hasNavCustomizerBtn, 'Seller Dashboard Navigation has "✨ Visual Customizer" under Storefront & Design');

    // 14. Launch Customizer from Dashboard
    await evaluate(`document.getElementById('sidebar-visual-customizer-btn')?.click()`);
    await new Promise(r => setTimeout(r, 600));

    const dashCustomizerOpen = await evaluate(`
      document.getElementById('theme-visual-customizer-sidebar')?.classList.contains('translate-x-0') ||
      !document.getElementById('seller-settings-overlay')?.classList.contains('hidden')
    `);
    assert(dashCustomizerOpen, 'Visual Theme Customizer opens from Seller Dashboard');

    console.log(`\n========================================`);
    console.log(`TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${totalTests - passedTests}`);
    console.log(`SCORE: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    console.log(`========================================\n`);

    ws.close();
  } catch (err) {
    console.error('Test Suite Error:', err);
  } finally {
    cp.kill();
  }
}

runVerification();
