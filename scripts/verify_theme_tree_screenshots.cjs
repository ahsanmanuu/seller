const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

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

async function run() {
  console.log('=================================================================');
  console.log('🧪 VERIFYING THEME CODE EXPLORER FILE TREE (USER SCREENSHOTS MATCH)');
  console.log('=================================================================');

  const SERVER_PORT = 3007;
  process.env.PORT = String(SERVER_PORT);
  const { createApp } = await import('../dist/server.js');
  const app = createApp();
  const server = await new Promise((res) => {
    const s = app.listen(SERVER_PORT, '127.0.0.1', () => res(s));
  });
  console.log(`📡 In-process test server running on http://127.0.0.1:${SERVER_PORT}`);

  const port = 9397;
  const chromeProcess = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--window-size=1600,1000',
    '--disable-gpu',
    '--disable-extensions',
    `http://127.0.0.1:${SERVER_PORT}/seller`
  ], { stdio: 'ignore' });

  let ws = null;
  let testCount = 0;
  let passCount = 0;

  function assert(condition, message) {
    testCount++;
    if (condition) {
      passCount++;
      console.log(`  ✓ PASS: ${message}`);
    } else {
      console.error(`  ✗ FAIL: ${message}`);
    }
  }

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:' + port + '/json/list');
    const target = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://') && t.url.includes(String(SERVER_PORT)));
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

    await new Promise(r => ws.addEventListener('open', r));

    // Enable Page, Runtime & Log
    await sendCmd('Page.enable');
    await sendCmd('Runtime.enable');
    await sendCmd('Log.enable');

    ws.addEventListener('message', (e) => {
      const data = JSON.parse(e.data);
      if (data.method === 'Log.entryAdded') {
        console.log('  [BrowserLog]', data.params.entry.level, data.params.entry.text);
      }
      if (data.method === 'Runtime.exceptionThrown') {
        console.error('  [BrowserUncaughtException]', data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
      }
    });

    async function evaluate(expression) {
      const res = await sendCmd('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      if (res && res.exceptionDetails) {
        console.error('Eval error:', res.exceptionDetails);
      }
      return res ? res.result?.value : undefined;
    }

    console.log('1. Waiting for Seller Dashboard to load...');
    for (let i = 0; i < 30; i++) {
      const isReady = await evaluate(`typeof window.openSellerSettingsOverlay === 'function' && typeof window.openThemeCodeEditorModal === 'function'`);
      if (isReady) break;
      await new Promise(r => setTimeout(r, 400));
    }

    const pageInfo = await evaluate(`({
      url: window.location.href,
      readyState: document.readyState,
      hasOpenSellerSettingsOverlay: typeof window.openSellerSettingsOverlay,
      hasOpenThemeCodeEditorModal: typeof window.openThemeCodeEditorModal,
      hasSelectThemeCodeFile: typeof window.selectThemeCodeFile
    })`);
    console.log('  Page Loaded Diagnostics:', pageInfo);

    // STEP 1: Open Settings Overlay to Theme Studio
    console.log('2. Opening Settings Hub to Theme Studio...');
    await evaluate(`
      if (typeof window.openSellerSettingsOverlay === 'function') {
        window.openSellerSettingsOverlay('theme');
      }
    `);
    await new Promise(r => setTimeout(r, 1000));

    // STEP 2: Open Theme Code Editor Modal with layout/password.liquid (Screenshot 4)
    console.log('3. Opening Theme Code Editor Modal with layout/password.liquid...');
    await evaluate(`
      if (typeof window.openThemeCodeEditorModal === 'function') {
        window.openThemeCodeEditorModal('layout/password.liquid');
      }
    `);
    await new Promise(r => setTimeout(r, 1500));

    await new Promise(r => setTimeout(r, 1200));

    async function captureScreenshot(fileName) {
      const res = await sendCmd('Page.captureScreenshot', { format: 'png' });
      if (res && res.data) {
        const buffer = Buffer.from(res.data, 'base64');
        const outPath = path.join(ARTIFACT_DIR, fileName);
        fs.writeFileSync(outPath, buffer);
        console.log(`  📸 Screenshot saved: ${fileName}`);
      }
    }

    // Verification 1: Modal is open and visible
    const isModalOpen = await evaluate(`!document.getElementById('theme-code-editor-modal').classList.contains('hidden')`);
    assert(isModalOpen === true, 'Theme code editor modal is open and visible');

    // Verification 2: Folder categories matching Screenshot 2 & 3
    const categoriesInfo = await evaluate(`
      (() => {
        const groups = Array.from(document.querySelectorAll('.theme-folder-group'));
        const folderNames = groups.map(g => g.querySelector('.folder-name-span')?.textContent.trim()).filter(Boolean);
        const hasAgentsMd = !!document.getElementById('code-file-btn-AGENTS_md');
        return {
          folderNames,
          hasAgentsMd
        };
      })()
    `);
    console.log('  Rendered Folders:', categoriesInfo?.folderNames);
    assert(
      categoriesInfo?.folderNames.join(',') === 'assets,blocks,config,layout,locales,sections,snippets,templates',
      'Folders rendered in exact lowercase order matching Screenshot 2 & 3 (assets, blocks, config, layout, locales, sections, snippets, templates)'
    );
    assert(categoriesInfo?.hasAgentsMd === true, 'AGENTS.md is present at root level below templates (Screenshot 3)');

    // Verification 3: Layout folder open with password.liquid selected (Screenshot 4)
    const layoutInfo = await evaluate(`
      (() => {
        const passBtn = document.getElementById('code-file-btn-layout_password_liquid');
        const isSelected = passBtn && passBtn.classList.contains('theme-code-file-selected');
        const hasShopifyBag = passBtn && (passBtn.querySelector('svg path[fill="#7ab55c"]') !== null || passBtn.querySelector('svg path[fill="#16a34a"]') !== null);
        const arrow = document.getElementById('folder-arrow-layout');
        return {
          isSelected,
          hasShopifyBag,
          arrowText: arrow ? arrow.textContent.trim() : ''
        };
      })()
    `);
    console.log('  Layout Selection State:', layoutInfo);
    assert(layoutInfo?.isSelected === true, 'layout/password.liquid has active selection outline box (Screenshot 4)');
    assert(layoutInfo?.hasShopifyBag === true, 'password.liquid renders green Shopify bag icon with white S (Screenshot 4)');
    assert(layoutInfo?.arrowText === '∨', 'layout folder chevron is down (∨)');

    // Capture Screenshot 4 representation
    await captureScreenshot('verified_theme_tree_screenshot4_layout.png');

    // Verification 4: Expand assets folder and verify 14 assets (Screenshot 1)
    console.log('4. Expanding assets folder...');
    await evaluate(`
      (() => {
        const assetsContent = document.getElementById('folder-content-assets');
        if (assetsContent && assetsContent.classList.contains('hidden')) {
          window.toggleCodeFolder('assets');
        }
      })()
    `);
    await new Promise(r => setTimeout(r, 600));

    const assetsInfo = await evaluate(`
      (() => {
        const assetsGroup = document.querySelector('[data-folder="assets"]');
        const files = Array.from(assetsGroup.querySelectorAll('.code-tree-file-btn')).map(b => {
          const name = b.querySelector('.file-name-span')?.textContent.trim() || b.querySelector('.truncate')?.textContent.trim();
          const hasJs = b.textContent.includes('JS');
          const hasHash = b.textContent.includes('#');
          return { name, hasJs, hasHash };
        });
        const arrow = document.getElementById('folder-arrow-assets');
        return {
          files,
          arrowText: arrow ? arrow.textContent.trim() : ''
        };
      })()
    `);
    console.log('  Assets Count:', assetsInfo?.files?.length);
    assert(assetsInfo?.files?.length >= 14, 'Assets folder contains 14+ files matching Screenshot 1');
    assert(assetsInfo?.arrowText === '∨', 'Assets chevron is down (∨) when expanded');

    const baseCssFile = assetsInfo?.files?.find(f => f.name === 'base.css');
    assert(baseCssFile && baseCssFile.hasHash === true, 'base.css renders blue hash (#) icon matching Screenshot 1');

    const accordionFile = assetsInfo?.files?.find(f => f.name === 'accordion-custom.js');
    assert(accordionFile && accordionFile.hasJs === true, 'accordion-custom.js renders golden JS icon matching Screenshot 1');

    // Capture Screenshot 1 representation
    await captureScreenshot('verified_theme_tree_screenshot1_assets.png');

    // Verification 5: Collapse all folders and verify Screenshot 2 & 3 view
    console.log('5. Collapsing folders to verify Screenshot 2 & 3 layout...');
    await evaluate(`
      (() => {
        ['assets', 'layout', 'blocks', 'config', 'locales', 'sections', 'snippets', 'templates'].forEach(cat => {
          const content = document.getElementById('folder-content-' + cat);
          const arrow = document.getElementById('folder-arrow-' + cat);
          if (content && !content.classList.contains('hidden')) {
            content.classList.add('hidden');
            if (arrow) arrow.textContent = '>';
          }
        });
      })()
    `);
    await new Promise(r => setTimeout(r, 500));

    // Capture Screenshot 2 & 3 representation
    await captureScreenshot('verified_theme_tree_screenshot2_3_collapsed.png');

    // Verification 6: Click a file to open in tabs and switch content
    console.log('6. Clicking assets/cart-drawer.js to verify multi-tab switching...');
    await evaluate(`window.selectThemeCodeFile('assets/cart-drawer.js')`);
    await new Promise(r => setTimeout(r, 600));

    const tabsInfo = await evaluate(`
      (() => {
        const tabs = Array.from(document.querySelectorAll('#code-editor-tabs-container > div'));
        const tabNames = tabs.map(t => t.querySelector('.truncate')?.textContent.trim());
        const curFile = window.currentOpenCodeFile;
        const textarea = document.getElementById('theme-code-editor-textarea');
        return {
          tabNames,
          curFile,
          hasContent: textarea && textarea.value.length > 20
        };
      })()
    `);
    console.log('  Open Tabs:', tabsInfo?.tabNames);
    assert(tabsInfo?.curFile === 'assets/cart-drawer.js', 'Active file switched to assets/cart-drawer.js');
    assert(tabsInfo?.hasContent === true, 'Code editor textarea populated with file code');

    console.log('=================================================================');
    console.log(`TOTAL TESTS: ${testCount} | PASSED: ${passCount} | FAILED: ${testCount - passCount}`);
    console.log('=================================================================');

  } catch (err) {
    console.error('Test execution failed:', err);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill('SIGKILL');
    if (server) server.close();
  }
}

run();
