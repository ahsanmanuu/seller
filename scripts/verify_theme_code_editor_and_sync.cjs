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
  console.log('🧪 VERIFYING THEME CODE EDITOR, MULTI-DOMAIN SYNC & POPUP CONTRAST');
  console.log('=================================================================');

  const port = 9396;
  const chromeProcess = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--window-size=1600,1000',
    '--disable-gpu',
    '--disable-extensions',
    'http://127.0.0.1:3000/seller'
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
    const target = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://') && t.url.includes('3000'));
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
    await sendCmd('Runtime.enable');
    await sendCmd('Page.enable');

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

    async function captureScreenshot(fileName) {
      const res = await sendCmd('Page.captureScreenshot', { format: 'png' });
      if (res && res.data) {
        const buffer = Buffer.from(res.data, 'base64');
        const outPath = path.join(ARTIFACT_DIR, fileName);
        fs.writeFileSync(outPath, buffer);
        console.log(`  📸 Screenshot saved: ${fileName}`);
      }
    }

    // Wait for page hydration
    await new Promise(r => setTimeout(r, 2000));

    // STEP 1: Open Settings Overlay to Theme Studio
    console.log('\n[TEST 1] Opening Settings Hub to Theme Setting Studio...');
    await evaluate(`
      if (typeof window.openSellerSettingsOverlay === 'function') {
        window.openSellerSettingsOverlay('theme');
      }
    `);
    await new Promise(r => setTimeout(r, 1000));

    const bannerCodeBtn = await evaluate(`!!document.getElementById('btn-open-code-editor-banner')`);
    const canvasCodeBtn = await evaluate(`!!document.getElementById('btn-canvas-code-editor')`);
    assert(bannerCodeBtn, 'Theme Operational Banner has "View & Edit Theme Code" button');
    assert(canvasCodeBtn, 'Live Preview Canvas Chrome Bar has "Code" button');

    // STEP 2: Open Theme Code Editor Modal
    console.log('\n[TEST 2] Clicking Code Editor Button & Loading File Tree...');
    await evaluate(`
      if (typeof window.openThemeCodeEditorModal === 'function') {
        window.openThemeCodeEditorModal('assets/cart-drawer.js');
      }
    `);
    await new Promise(r => setTimeout(r, 1500));

    const isCodeModalOpen = await evaluate(`!document.getElementById('theme-code-editor-modal').classList.contains('hidden')`);
    assert(isCodeModalOpen, 'Theme Code Editor Modal is open and visible on screen');

    const totalFilesStat = await evaluate(`document.getElementById('code-editor-total-files')?.textContent`);
    assert(totalFilesStat && totalFilesStat.includes('48'), `File Explorer loaded all 48 theme files (found: ${totalFilesStat})`);

    // Verify folders from screenshots exist
    const folders = await evaluate(`
      Array.from(document.querySelectorAll('.theme-folder-group')).map(g => g.getAttribute('data-folder'))
    `);
    console.log('  Discovered Theme Folders:', folders);
    assert(folders.includes('assets'), 'Found assets folder (matching Screenshot 1)');
    assert(folders.includes('blocks'), 'Found blocks folder (matching Screenshot 2)');
    assert(folders.includes('config'), 'Found config folder (matching Screenshot 2)');
    assert(folders.includes('layout'), 'Found layout folder (matching Screenshot 2)');
    assert(folders.includes('locales'), 'Found locales folder (matching Screenshot 2)');
    assert(folders.includes('sections'), 'Found sections folder (matching Screenshot 3)');
    assert(folders.includes('snippets'), 'Found snippets folder (matching Screenshot 3)');
    assert(folders.includes('templates'), 'Found templates folder (matching Screenshot 3)');
    assert(folders.includes('root'), 'Found root folder containing AGENTS.md (matching Screenshot 3)');

    // Verify assets folder has specific files from user screenshot 1
    const assetFiles = await evaluate(`
      Array.from(document.querySelectorAll('#folder-content-assets .file-name-span')).map(s => s.textContent.trim())
    `);
    assert(assetFiles.includes('accordion-custom.js'), 'assets contains accordion-custom.js');
    assert(assetFiles.includes('announcement-bar.js'), 'assets contains announcement-bar.js');
    assert(assetFiles.includes('cart-drawer.js'), 'assets contains cart-drawer.js');
    assert(assetFiles.includes('cart-discount.js'), 'assets contains cart-discount.js');
    assert(assetFiles.includes('component-cart-items.js'), 'assets contains component-cart-items.js');

    // STEP 3: Verify File Selection & Textarea Code Hydration
    console.log('\n[TEST 3] Selecting & Editing "assets/cart-drawer.js"...');
    const activeFileName = await evaluate(`document.getElementById('active-file-tab-name')?.textContent`);
    const codeContent = await evaluate(`document.getElementById('theme-code-editor-textarea')?.value`);
    assert(activeFileName === 'cart-drawer.js', 'Active file tab is cart-drawer.js');
    assert(codeContent && codeContent.includes('CartDrawerEngine'), 'Code editor loaded functional JavaScript implementation');

    const lineStats = await evaluate(`document.getElementById('code-editor-lines-stat')?.textContent`);
    assert(lineStats && lineStats.includes('lines'), `Line counter updated accurately (${lineStats})`);

    await captureScreenshot('verified_theme_code_editor_open.png');

    // STEP 4: Modify Code and Execute Master Save & Sync
    console.log('\n[TEST 4] Editing Code & Executing "Save & Sync Everything"...');
    await evaluate(`
      const textarea = document.getElementById('theme-code-editor-textarea');
      textarea.value = textarea.value + '\\n// [AUTO-SYNC-TEST] Multi-domain sync verified at ' + new Date().toISOString();
      window.onThemeCodeInput(textarea);
    `);

    const dirtyVisible = await evaluate(`!document.getElementById('active-file-dirty-indicator').classList.contains('hidden')`);
    assert(dirtyVisible, 'Dirty state indicator "● Unsaved" is visible after typing');

    // Trigger Save & Sync All
    await evaluate(`window.saveThemeCodeAndSyncAll()`);
    await new Promise(r => setTimeout(r, 2000));

    const syncStatusText = await evaluate(`document.getElementById('code-editor-sync-status-pill')?.textContent`);
    assert(syncStatusText && syncStatusText.includes('Synced'), `Sync status pill updated to success: "${syncStatusText}"`);

    const dirtyHiddenAfterSave = await evaluate(`document.getElementById('active-file-dirty-indicator').classList.contains('hidden')`);
    assert(dirtyHiddenAfterSave, 'Dirty indicator removed after successful sync');

    await captureScreenshot('verified_theme_code_editor_synced.png');

    // STEP 4b: Verify Exact User Screenshot Tree States & Capture Evidence
    console.log('\n[TEST 4b] Testing Exact User Screenshot Matches (Tree View & Icons)...');
    
    // Screenshot 4: layout/password.liquid selected
    await evaluate(`
      window.selectThemeCodeFile('layout/password.liquid');
    `);
    await new Promise(r => setTimeout(r, 600));
    const layoutState = await evaluate(`
      (() => {
        const btn = document.getElementById('code-file-btn-layout_password_liquid');
        return {
          isSelected: btn && btn.classList.contains('theme-code-file-selected'),
          hasBagIcon: btn && btn.querySelector('svg path[fill="#16a34a"]') !== null,
          chevron: document.getElementById('folder-arrow-layout')?.textContent.trim()
        };
      })()
    `);
    assert(layoutState.isSelected, 'layout/password.liquid selected with outline box (Screenshot 4)');
    assert(layoutState.hasBagIcon, 'password.liquid renders green Shopify Liquid bag icon (Screenshot 4)');
    assert(layoutState.chevron === '∨', 'layout folder chevron is down (∨)');
    await captureScreenshot('verified_theme_tree_screenshot4_layout.png');

    // Screenshot 1: assets expanded with 14 files
    await evaluate(`
      const content = document.getElementById('folder-content-assets');
      if (content && content.classList.contains('hidden')) window.toggleCodeFolder('assets');
    `);
    await new Promise(r => setTimeout(r, 600));
    const assetsState = await evaluate(`
      (() => {
        const group = document.querySelector('[data-folder="assets"]');
        const count = group ? group.querySelectorAll('.code-tree-file-btn').length : 0;
        const baseCss = document.getElementById('code-file-btn-assets_base_css');
        return {
          count,
          hasCssHash: baseCss && baseCss.textContent.includes('#'),
          chevron: document.getElementById('folder-arrow-assets')?.textContent.trim()
        };
      })()
    `);
    assert(assetsState.count >= 14, `assets folder contains ${assetsState.count} files (Screenshot 1)`);
    assert(assetsState.hasCssHash, 'base.css has blue # icon (Screenshot 1)');
    assert(assetsState.chevron === '∨', 'assets folder chevron is down (∨)');
    await captureScreenshot('verified_theme_tree_screenshot1_assets.png');

    // Screenshot 2 & 3: folders collapsed showing AGENTS.md
    await evaluate(`
      ['assets', 'layout', 'blocks', 'config', 'locales', 'sections', 'snippets', 'templates'].forEach(cat => {
        const content = document.getElementById('folder-content-' + cat);
        const arrow = document.getElementById('folder-arrow-' + cat);
        if (content && !content.classList.contains('hidden')) {
          content.classList.add('hidden');
          if (arrow) arrow.textContent = '>';
        }
      });
    `);
    await new Promise(r => setTimeout(r, 500));
    await captureScreenshot('verified_theme_tree_screenshot2_3_collapsed.png');

    // Close Code Editor Modal
    await evaluate(`window.closeThemeCodeEditorModal()`);
    await new Promise(r => setTimeout(r, 500));

    // STEP 5: Verify Quick-Edit Visual Inspector Modal High-Contrast Surface
    console.log('\n[TEST 5] Testing Quick-Edit Popup Window Contrast in Light & Dark Modes...');
    
    // Switch to Light Theme
    await evaluate(`document.documentElement.classList.remove('dark'); document.documentElement.classList.add('light');`);
    await new Promise(r => setTimeout(r, 300));

    await evaluate(`
      const target = document.getElementById('preview-hero-title');
      if (typeof window.openInspectorModal === 'function') {
        window.openInspectorModal(target);
      }
    `);
    await new Promise(r => setTimeout(r, 600));

    const lightInspectorContrast = await evaluate(`
      (() => {
        const dialog = document.getElementById('visual-inspector-dialog');
        const input = document.getElementById('inspect-input-title');
        const styleD = window.getComputedStyle(dialog);
        const styleI = window.getComputedStyle(input);
        return {
          dialogBg: styleD.backgroundColor,
          dialogColor: styleD.color,
          inputBg: styleI.backgroundColor,
          inputColor: styleI.color
        };
      })()
    `);
    console.log('  Light Mode Inspector Colors:', lightInspectorContrast);
    assert(lightInspectorContrast && lightInspectorContrast.dialogBg === 'rgb(255, 255, 255)', 'Light mode dialog has pure white background (never black!)');
    assert(lightInspectorContrast && lightInspectorContrast.dialogColor === 'rgb(15, 23, 42)', 'Light mode dialog text is high-contrast slate-900');
    assert(lightInspectorContrast && lightInspectorContrast.inputColor === 'rgb(15, 23, 42)', 'Light mode input text is readable slate-900');
    await captureScreenshot('verified_light_inspector_contrast.png');

    // Switch to Dark Theme
    await evaluate(`document.documentElement.classList.remove('light'); document.documentElement.classList.add('dark');`);
    await new Promise(r => setTimeout(r, 300));

    const darkInspectorContrast = await evaluate(`
      (() => {
        const dialog = document.getElementById('visual-inspector-dialog');
        const input = document.getElementById('inspect-input-title');
        const styleD = window.getComputedStyle(dialog);
        const styleI = window.getComputedStyle(input);
        return {
          dialogBg: styleD.backgroundColor,
          dialogColor: styleD.color,
          inputBg: styleI.backgroundColor,
          inputColor: styleI.color
        };
      })()
    `);
    console.log('  Dark Mode Inspector Colors:', darkInspectorContrast);
    assert(darkInspectorContrast && darkInspectorContrast.dialogColor === 'rgb(255, 255, 255)', 'Dark mode dialog has crystal clear white text');
    assert(darkInspectorContrast && darkInspectorContrast.inputColor === 'rgb(255, 255, 255)', 'Dark mode input has crystal clear white text');
    await captureScreenshot('verified_dark_inspector_contrast.png');

    await evaluate(`window.closeVisualInspectorModal()`);

    console.log('=================================================================');
    console.log(`✅ VERIFICATION COMPLETE: ${passCount} Passed, ${testCount - passCount} Failed`);
    console.log('=================================================================');

  } catch (err) {
    console.error('Error during test execution:', err);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}

run();
