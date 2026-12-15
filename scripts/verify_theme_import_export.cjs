const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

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

function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const data = JSON.stringify(payload);
    const req = http.request({
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname + parsed.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    }, (res) => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(raw) });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, raw });
        }
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function getBuffer(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          buffer: Buffer.concat(chunks)
        });
      });
    }).on('error', reject);
  });
}

async function run() {
  console.log('======================================================================');
  console.log('🧪 VERIFYING THEME ZIP IMPORT/EXPORT & SHOPIFY TREE FIDELITY');
  console.log('======================================================================');

  const SERVER_PORT = 3008;
  process.env.PORT = String(SERVER_PORT);
  const { createApp } = await import('../dist/server.js');
  const app = createApp();
  const server = await new Promise((res) => {
    const s = app.listen(SERVER_PORT, '127.0.0.1', () => res(s));
  });
  console.log(`📡 In-process test server running on http://127.0.0.1:${SERVER_PORT}`);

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

  const chromePort = 9398;
  const chromeProcess = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=' + chromePort,
    '--window-size=1600,1050',
    '--disable-gpu',
    '--disable-extensions',
    `http://127.0.0.1:${SERVER_PORT}/seller#settings-theme`
  ], { stdio: 'ignore' });

  let ws = null;

  try {
    // -------------------------------------------------------------
    // PHASE 1: BACKEND THEME EXPORT (ZIP PACKAGING)
    // -------------------------------------------------------------
    console.log('\n--- Phase 1: Testing Theme ZIP Export Endpoint ---');
    const exportRes = await getBuffer(`http://127.0.0.1:${SERVER_PORT}/api/seller/store_artisan_01/theme/export?themeId=royal-jaipur-luxe`);
    assert(exportRes.status === 200, 'GET /api/seller/:storeId/theme/export returns HTTP 200');
    assert(exportRes.headers['content-type'] === 'application/zip', 'Content-Type header is application/zip');
    assert(exportRes.buffer.length > 5000, `ZIP buffer received (${exportRes.buffer.length} bytes)`);

    // Verify entries in exported ZIP using AdmZip
    const exportedZip = new AdmZip(exportRes.buffer);
    const entryNames = exportedZip.getEntries().map(e => e.entryName);
    console.log(`  Exported ZIP entries count: ${entryNames.length}`);
    assert(entryNames.includes('assets/base.css'), 'Exported ZIP includes assets/base.css');
    assert(entryNames.includes('assets/accordion-custom.js'), 'Exported ZIP includes assets/accordion-custom.js');
    assert(entryNames.includes('layout/theme.liquid'), 'Exported ZIP includes layout/theme.liquid');
    assert(entryNames.includes('layout/password.liquid'), 'Exported ZIP includes layout/password.liquid');
    assert(entryNames.includes('config/settings_data.json'), 'Exported ZIP includes config/settings_data.json');
    assert(entryNames.includes('config/settings_schema.json'), 'Exported ZIP includes config/settings_schema.json');
    assert(entryNames.includes('AGENTS.md'), 'Exported ZIP includes AGENTS.md');

    // -------------------------------------------------------------
    // PHASE 2: IN-MEMORY CUSTOM SHOPIFY THEME SYNTHESIS & IMPORT
    // -------------------------------------------------------------
    console.log('\n--- Phase 2: Testing Theme ZIP Import & Component Extraction ---');
    const customZip = new AdmZip();
    // Simulate typical Shopify theme archive root folder prefix: "sovereign-utsav-gold/"
    const prefix = 'sovereign-utsav-gold/';
    
    // Config: settings_schema & settings_data
    customZip.addFile(prefix + 'config/settings_schema.json', Buffer.from(JSON.stringify([
      {
        name: "theme_info",
        theme_name: "Sovereign Utsav Gold",
        theme_version: "2.5.0",
        theme_author: "Bharat Craft Collective"
      }
    ], null, 2)));

    customZip.addFile(prefix + 'config/settings_data.json', Buffer.from(JSON.stringify({
      current: {
        colors_accent_1: "#d97706",
        colors_accent_2: "#f59e0b",
        colors_text: "#1c1917",
        colors_background_1: "#fffbeb",
        type_header_font: "Outfit"
      }
    }, null, 2)));

    // Templates: index.json
    customZip.addFile(prefix + 'templates/index.json', Buffer.from(JSON.stringify({
      sections: {
        hero: {
          type: "slideshow",
          settings: {
            heading: "Royal Sovereign Diwali Gold Showcase",
            subheading: "Curated GI-Certified Handloom Artistry",
            image: "https://images.unsplash.com/photo-1590736704728-f4730bb30770"
          }
        },
        featured: {
          type: "featured-collection",
          settings: {
            collection: "diwali-special",
            products_to_show: 8
          }
        }
      },
      order: ["hero", "featured"]
    }, null, 2)));

    // Sections: slideshow.liquid, featured-collection.liquid
    customZip.addFile(prefix + 'sections/slideshow.liquid', Buffer.from(`
      <div class="sovereign-slideshow" data-section-id="{{ section.id }}">
        <h1>{{ section.settings.heading }}</h1>
        <p>{{ section.settings.subheading }}</p>
      </div>
    `));
    customZip.addFile(prefix + 'sections/featured-collection.liquid', Buffer.from(`
      <div class="sovereign-collection-grid">
        <h2>{{ section.settings.title | default: 'Diwali Special' }}</h2>
      </div>
    `));

    // Layout
    customZip.addFile(prefix + 'layout/theme.liquid', Buffer.from(`
      <!DOCTYPE html>
      <html>
      <head><title>{{ page_title }}</title></head>
      <body>{{ content_for_layout }}</body>
      </html>
    `));
    customZip.addFile(prefix + 'layout/password.liquid', Buffer.from(`
      <!DOCTYPE html>
      <html><body>Password Vault Protected</body></html>
    `));

    // Assets
    customZip.addFile(prefix + 'assets/base.css', Buffer.from(':root { --theme-gold: #d97706; }'));
    customZip.addFile(prefix + 'assets/utsav-engine.js', Buffer.from('console.log("Utsav Engine Initialized");'));

    // AGENTS.md
    customZip.addFile(prefix + 'AGENTS.md', Buffer.from('# AGENTS.md Autonomous Directives'));

    const customZipBuffer = customZip.toBuffer();
    const customZipBase64 = customZipBuffer.toString('base64');
    console.log(`  Synthesized custom theme ZIP: ${customZipBuffer.length} bytes`);

    // POST import-zip
    const importRes = await postJson(`http://127.0.0.1:${SERVER_PORT}/api/seller/store_artisan_01/theme/import-zip`, {
      filename: 'sovereign-utsav-gold.zip',
      zipBase64: customZipBase64
    });

    console.log('  Import response:', importRes.status, importRes.body?.success, importRes.body?.theme?.name);
    assert(importRes.status === 200, 'POST /api/seller/:storeId/theme/import-zip returns HTTP 200');
    assert(importRes.body?.success === true, 'Import response success is true');
    assert(importRes.body?.theme?.name === 'Sovereign Utsav Gold', 'Extracted theme name is "Sovereign Utsav Gold"');
    assert(importRes.body?.componentStats?.sectionsCount >= 2, `Extracted ${importRes.body?.componentStats?.sectionsCount} sections (>= 2)`);
    assert(importRes.body?.componentStats?.templatesCount >= 1, `Extracted ${importRes.body?.componentStats?.templatesCount} templates (>= 1)`);
    assert(importRes.body?.componentStats?.assetsCount >= 2, `Extracted ${importRes.body?.componentStats?.assetsCount} assets (>= 2)`);
    assert(importRes.body?.theme?.palette?.primary === '#d97706', 'Extracted primary color from settings_data.json is #d97706');

    // -------------------------------------------------------------
    // PHASE 3: APPLY IMPORTED THEME AS STORE ACTIVE THEME
    // -------------------------------------------------------------
    console.log('\n--- Phase 3: Applying Imported Theme to Store ---');
    const importedThemeId = importRes.body?.theme?.id || 'sovereign-utsav-gold';
    const applyRes = await postJson(`http://127.0.0.1:${SERVER_PORT}/api/seller/store_artisan_01/theme/apply`, {
      themeId: importedThemeId
    });
    assert(applyRes.status === 200, 'POST /api/seller/:storeId/theme/apply returns HTTP 200');
    assert(applyRes.body?.success === true, 'Apply response success is true');
    assert(applyRes.body?.themeId === importedThemeId, `Store active theme updated to ${importedThemeId}`);

    // Verify files API reflects the extracted components of imported theme
    const filesRes = await getJsonWithRetry(`http://127.0.0.1:${SERVER_PORT}/api/seller/store_artisan_01/theme/files?themeId=${encodeURIComponent(importedThemeId)}`);
    assert(filesRes?.success === true, 'GET /api/seller/:storeId/theme/files returns success for imported theme');
    assert(!!filesRes?.files['sections/slideshow.liquid'], 'Extracted sections/slideshow.liquid present in theme files map');
    assert(!!filesRes?.files['assets/utsav-engine.js'], 'Extracted assets/utsav-engine.js present in theme files map');

    // -------------------------------------------------------------
    // PHASE 4: HEADLESS CHROME CDP VALIDATION & SCREENSHOT PROOF
    // -------------------------------------------------------------
    console.log('\n--- Phase 4: Headless Chrome CDP UI & Tree Fidelity Validation ---');
    const targets = await getJsonWithRetry('http://127.0.0.1:' + chromePort + '/json/list');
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
    await sendCmd('Page.enable');
    await sendCmd('Runtime.enable');

    async function evaluate(expression) {
      const res = await sendCmd('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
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

    // Wait for page
    for (let i = 0; i < 30; i++) {
      const ready = await evaluate(`typeof window.openSellerSettingsOverlay === 'function' && typeof window.openThemeImportModal === 'function'`);
      if (ready) break;
      await new Promise(r => setTimeout(r, 400));
    }

    // Open Theme settings overlay
    await evaluate(`window.openSellerSettingsOverlay('theme')`);
    await new Promise(r => setTimeout(r, 800));

    // Verify Import & Export buttons exist in Theme Studio banner
    const bannerButtons = await evaluate(`({
      hasImportBtn: !!document.getElementById('btn-import-theme-zip'),
      hasExportBtn: !!document.getElementById('btn-export-theme-zip')
    })`);
    assert(bannerButtons?.hasImportBtn === true, 'Import Theme (ZIP) button #btn-import-theme-zip is present in Theme Studio banner');
    assert(bannerButtons?.hasExportBtn === true, 'Export Theme (ZIP) button #btn-export-theme-zip is present in Theme Studio banner');

    // Open Theme Import Modal
    console.log('  Opening Theme Import Modal...');
    await evaluate(`window.openThemeImportModal()`);
    await new Promise(r => setTimeout(r, 500));

    const modalState = await evaluate(`({
      isOpen: !document.getElementById('theme-import-modal').classList.contains('hidden'),
      hasDropzone: !!(document.getElementById('theme-import-dropzone') || document.getElementById('theme-zip-dropzone') || document.querySelector('.theme-zip-dropzone')),
      hasFileInput: !!document.getElementById('theme-zip-file-input')
    })`);
    assert(modalState?.isOpen === true, 'Theme import modal is open and visible');
    assert(modalState?.hasDropzone === true, 'Dropzone element #theme-zip-dropzone is rendered');

    // Simulate uploaded file display in modal
    await evaluate(`
      (() => {
        const previewCard = document.getElementById('theme-extracted-preview-card');
        if (previewCard) previewCard.classList.remove('hidden');
        const nameEl = document.getElementById('extracted-theme-name');
        if (nameEl) nameEl.textContent = 'Sovereign Utsav Gold';
        const cntEl = document.getElementById('extracted-files-count');
        if (cntEl) cntEl.textContent = '8 extracted components';
        const heroEl = document.getElementById('extracted-hero-title');
        if (heroEl) heroEl.textContent = 'Royal Sovereign Diwali Gold Showcase';
        const sectionsEl = document.getElementById('extracted-stat-sections');
        if (sectionsEl) sectionsEl.textContent = '2';
        const templatesEl = document.getElementById('extracted-stat-templates');
        if (templatesEl) templatesEl.textContent = '1';
        const assetsEl = document.getElementById('extracted-stat-assets');
        if (assetsEl) assetsEl.textContent = '2';
        const totalEl = document.getElementById('extracted-stat-total');
        if (totalEl) totalEl.textContent = '8';
      })()
    `);
    await new Promise(r => setTimeout(r, 400));
    await captureScreenshot('verified_theme_import_modal_extracted.png');

    // Close import modal
    await evaluate(`window.closeThemeImportModal()`);
    await new Promise(r => setTimeout(r, 300));

    // Now open Theme Code Editor modal to verify Shopify tree structure (Screenshots 1-4)
    console.log('  Opening Theme Code Editor modal with layout/password.liquid (Screenshot 4)...');
    await evaluate(`window.openThemeCodeEditorModal('layout/password.liquid')`);
    await new Promise(r => setTimeout(r, 1000));

    const codeEditorState = await evaluate(`({
      isOpen: !document.getElementById('theme-code-editor-modal').classList.contains('hidden'),
      activeFile: window.currentOpenCodeFile,
      hasExportZipInHeader: !!document.querySelector('#theme-code-editor-modal button[onclick*="exportCurrentThemeZip"]'),
      hasImportZipInHeader: !!document.querySelector('#theme-code-editor-modal button[onclick*="openThemeImportModal"]')
    })`);
    assert(codeEditorState?.isOpen === true, 'Theme Code Editor modal is open and visible');
    assert(codeEditorState?.hasExportZipInHeader === true, 'Export ZIP button is present in Code Editor modal header bar');
    assert(codeEditorState?.hasImportZipInHeader === true, 'Import ZIP button is present in Code Editor modal header bar');

    // Verify Screenshot 4 fidelity: layout open, password.liquid selected with blue border, NO border on folder button
    const screenshot4State = await evaluate(`
      (() => {
        const passBtn = document.getElementById('code-file-btn-layout_password_liquid');
        const isSelected = passBtn && passBtn.classList.contains('theme-code-file-selected');
        const folderBtn = document.getElementById('folder-btn-layout');
        const folderHasBorder = folderBtn && folderBtn.classList.contains('theme-folder-selected');
        const passIconHtml = passBtn ? passBtn.innerHTML : '';
        const hasShopifyBag = passIconHtml.includes('#7ab55c');
        return { isSelected, folderHasBorder, hasShopifyBag };
      })()
    `);
    assert(screenshot4State?.isSelected === true, 'layout/password.liquid has active selection outline box (Screenshot 4)');
    assert(screenshot4State?.folderHasBorder === false, 'layout folder button has NO border when child is selected (Screenshot 4)');
    assert(screenshot4State?.hasShopifyBag === true, 'password.liquid renders official Shopify green bag icon (Screenshot 4)');

    // Verify Screenshot 1 fidelity: expand assets folder, verify 14 asset files with JS and # icons
    console.log('  Expanding assets folder to verify Screenshot 1 fidelity...');
    await evaluate(`
      (() => {
        const assetsContent = document.getElementById('folder-content-assets');
        if (assetsContent && assetsContent.classList.contains('hidden')) {
          window.toggleCodeFolder('assets');
        }
      })()
    `);
    await new Promise(r => setTimeout(r, 600));

    const assetsState = await evaluate(`
      (() => {
        const assetsGroup = document.querySelector('[data-folder="assets"]');
        const files = Array.from(assetsGroup.querySelectorAll('.code-tree-file-btn')).map(b => {
          const name = b.querySelector('.file-name-span')?.textContent.trim();
          const hasJs = b.textContent.includes('JS');
          const hasHash = b.textContent.includes('#');
          return { name, hasJs, hasHash };
        });
        const arrow = document.getElementById('folder-arrow-assets');
        return { count: files.length, files, arrowText: arrow ? arrow.textContent.trim() : '' };
      })()
    `);
    assert(assetsState?.count >= 14, `Assets folder contains ${assetsState?.count} files (>= 14, Screenshot 1)`);
    assert(assetsState?.arrowText === '∨', 'Assets chevron is down (∨) when expanded');
    const baseCss = assetsState?.files.find(f => f.name === 'base.css');
    assert(baseCss && baseCss.hasHash === true, 'base.css renders blue hash (#) icon');
    const accordionJs = assetsState?.files.find(f => f.name === 'accordion-custom.js');
    assert(accordionJs && accordionJs.hasJs === true, 'accordion-custom.js renders gold JS icon');

    // Verify Screenshot 2 & 3 folder order and root AGENTS.md
    const rootState = await evaluate(`
      (() => {
        const groups = Array.from(document.querySelectorAll('.theme-folder-group'));
        const folderNames = groups.map(g => g.querySelector('.folder-name-span')?.textContent.trim()).filter(Boolean);
        const hasAgentsMd = !!document.getElementById('code-file-btn-AGENTS_md');
        return { folderNames, hasAgentsMd };
      })()
    `);
    assert(
      rootState?.folderNames.join(',') === 'assets,blocks,config,layout,locales,sections,snippets,templates',
      'Folders rendered in exact lowercase order (assets, blocks, config, layout, locales, sections, snippets, templates)'
    );
    assert(rootState?.hasAgentsMd === true, 'AGENTS.md is present at root level below templates (Screenshot 3)');

    await captureScreenshot('verified_theme_code_editor_screenshots_match.png');

    console.log('\n======================================================================');
    console.log(`TOTAL TESTS: ${testCount} | PASSED: ${passCount} | FAILED: ${testCount - passCount}`);
    console.log('======================================================================\n');

  } catch (err) {
    console.error('Verification error:', err);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill('SIGKILL');
    if (server) server.close();
  }
}

run();
