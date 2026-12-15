const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACT_DIR = "C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87";

function delay(ms) {
  return new Promise(res => setTimeout(res, ms));
}

function getJsonWithRetry(url, retries = 25, interval = 400) {
  return new Promise((resolve, reject) => {
    function attempt(count) {
      http.get(url, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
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
  console.log("=================================================================");
  console.log("🎨 VERIFYING ON-SCREEN VISUAL EDITOR & SUPABASE ASSET STORAGE");
  console.log("=================================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  const port = 9390;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1520,980',
    '--disable-gpu',
    '--disable-extensions',
    'http://127.0.0.1:3000/seller'
  ];

  console.log(`Launching Chrome on port ${port}...`);
  const chromeProcess = spawn(CHROME_PATH, chromeArgs, { stdio: 'ignore' });

  let ws = null;

  try {
    const listUrl = `http://127.0.0.1:${port}/json/list`;
    const targets = await getJsonWithRetry(listUrl);
    console.log('Targets discovered:', targets.map(t => ({ type: t.type, url: t.url })));
    const target = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://') && t.url.includes('3000'));
    if (!target) throw new Error('No page target found');

    ws = new WebSocket(target.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();

    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        console.log(`[Browser Console]`, msg.params.type, msg.params.args.map(a => a.value || a.description).join(' '));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        console.error(`[Browser Exception]`, msg.params.exceptionDetails);
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      }
    });

    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', rej);
    });

    async function sendCommand(method, params = {}) {
      const id = msgId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await sendCommand('Runtime.enable');
    await sendCommand('Page.enable');

    async function evaluate(expression) {
      const res = await sendCommand('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      if (res.exceptionDetails) {
        throw new Error('Evaluation error: ' + JSON.stringify(res.exceptionDetails));
      }
      return res.result?.value;
    }

    async function captureScreenshot(filename) {
      const shot = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const buffer = Buffer.from(shot.data, 'base64');
      const outPath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(outPath, buffer);
      console.log(`  📸 Screenshot saved: ${filename}`);
    }

    // Wait for document to reach 'complete' AND window.openSellerSettingsOverlay to be loaded
    console.log("Waiting for document readiness and scripts initialization...");
    await evaluate(`new Promise((resolve) => {
      let attempts = 0;
      function check() {
        if ((document.readyState === 'complete' || attempts > 60) && 
            typeof window.openSellerSettingsOverlay === 'function' && 
            typeof window.initVisualEditor === 'function') {
          resolve(true);
        } else {
          attempts++;
          setTimeout(check, 100);
        }
      }
      check();
    })`);

    // =========================================================================
    // STEP 1: Open Settings Hub Drawer (Theme Setting Default)
    // =========================================================================
    console.log("\n[STEP 1] Opening Settings Hub to Theme Setting Studio...");
    const initCheck = await evaluate(`(() => {
      return {
        hasBtn: !!document.getElementById('sidebar-settings-btn'),
        hasFn: typeof window.openSellerSettingsOverlay === 'function',
        hasEditorFn: typeof window.initVisualEditor === 'function',
        docReady: document.readyState
      };
    })()`);
    console.log("  🔍 Init Check:", initCheck);

    await evaluate(`(() => {
      if (typeof window.openSellerSettingsOverlay === 'function') {
        window.openSellerSettingsOverlay('theme');
      } else {
        const btn = document.getElementById('sidebar-settings-btn');
        if (btn) btn.click();
      }
    })()`);
    await delay(1200);

    const overlayDebug = await evaluate(`(() => {
      const overlay = document.getElementById('seller-settings-overlay');
      const drawer = document.getElementById('seller-settings-drawer');
      const title = document.getElementById('workspace-header-title');
      return {
        hasOverlay: !!overlay,
        overlayClasses: overlay ? overlay.className : null,
        hasDrawer: !!drawer,
        drawerClasses: drawer ? drawer.className : null,
        titleText: title ? title.innerText : null
      };
    })()`);
    console.log("  🔍 Overlay Debug:", overlayDebug);

    const overlayOpen = overlayDebug.hasOverlay && !overlayDebug.overlayClasses.includes('hidden');
    assert(overlayOpen, "Settings Hub opened with Theme Setting as active workspace");

    // Initialize visual editor annotations on theme workspace
    await evaluate(`if (typeof window.initVisualEditor === 'function') window.initVisualEditor();`);
    await delay(300);

    // =========================================================================
    // TEST 1: Visual Editor Floating Toolbar & Toggle
    // =========================================================================
    console.log("\n[TEST 1] Verifying Visual Editor Floating Toolbar & Activation...");
    const toolbarInfo = await evaluate(`(() => {
      const toolbar = document.getElementById('visual-editor-floating-toolbar');
      const btnTheme = document.getElementById('btn-toggle-visual-editor-theme');
      const btnCanvas = document.getElementById('btn-canvas-click-to-edit');
      return {
        hasToolbar: !!toolbar,
        hasThemeBtn: !!btnTheme,
        hasCanvasBtn: !!btnCanvas
      };
    })()`);

    assert(toolbarInfo && toolbarInfo.hasToolbar, "Floating Visual Editor Toolbar is mounted on screen");
    assert(toolbarInfo && toolbarInfo.hasThemeBtn, "Operational Banner has 'On-Screen Visual Inspector' button");
    assert(toolbarInfo && toolbarInfo.hasCanvasBtn, "Canvas Chrome Bar has 'Click-to-Edit Mode' button");

    // Toggle Inspector Mode ON
    await evaluate(`window.toggleVisualEditorMode(true);`);
    await delay(300);

    const isEditorActive = await evaluate(`window.isVisualEditorActive`);
    assert(isEditorActive === true, "Visual On-Screen Inspector is activated (window.isVisualEditorActive = true)");

    await captureScreenshot('verified_visual_inspector_active.png');

    // =========================================================================
    // TEST 2: Page Component Annotations
    // =========================================================================
    console.log("\n[TEST 2] Verifying Component Annotations (data-editable & data-component-type)...");
    const annotatedCount = await evaluate(`(() => {
      return document.querySelectorAll('[data-editable="true"]').length;
    })()`);
    assert(annotatedCount >= 10, `At least 10 page components annotated with click-to-edit metadata (found: ${annotatedCount})`);

    // =========================================================================
    // TEST 3: Click Component & Verify Floating Inspector Modal
    // =========================================================================
    console.log("\n[TEST 3] Clicking Component (#preview-hero-title) & Opening Inspector Modal...");
    await evaluate(`(() => {
      const titleEl = document.getElementById('preview-hero-title');
      if (titleEl) window.openVisualInspectorForElement(titleEl);
    })()`);
    await delay(400);

    const modalState = await evaluate(`(() => {
      const modal = document.getElementById('visual-inspector-modal');
      const titleInput = document.getElementById('inspect-input-title');
      const headerTitle = document.getElementById('inspector-header-title');
      const headerType = document.getElementById('inspector-header-type');
      return {
        isOpen: modal ? !modal.classList.contains('hidden') : false,
        headerTitleText: headerTitle ? headerTitle.innerText.trim() : '',
        headerTypeText: headerType ? headerType.innerText.trim() : '',
        titleVal: titleInput ? titleInput.value : ''
      };
    })()`);

    assert(modalState && modalState.isOpen, "Visual Inspector Modal opened on screen");
    assert(modalState && modalState.headerTitleText.includes('Hero'), `Header indicates component: "${modalState ? modalState.headerTitleText : ''}"`);
    assert(modalState && modalState.titleVal.length > 0, `Title input pre-populated with current headline: "${modalState ? modalState.titleVal : ''}"`);

    await captureScreenshot('verified_visual_inspector_modal_open.png');

    // =========================================================================
    // TEST 4: Tweak Component Live (Text, Color, Font Size) & Verify Live DOM
    // =========================================================================
    console.log("\n[TEST 4] Modifying Component (Headline, Emerald Color, Font Size) & Verifying Live DOM...");
    await evaluate(`(() => {
      const titleInput = document.getElementById('inspect-input-title');
      const fgColor = document.getElementById('inspect-color-fg');
      const fgText = document.getElementById('inspect-color-fg-text');
      
      if (titleInput) titleInput.value = 'Sacred Sovereign Indian Metallurgy & Brasscraft';
      if (fgColor) fgColor.value = '#10b981';
      if (fgText) fgText.value = '#10b981';

      window.setInspectorFontSize('36px');
      window.applyInspectorChanges();
    })()`);
    await delay(300);

    const tweakedElState = await evaluate(`(() => {
      const el = document.getElementById('preview-hero-title');
      const modal = document.getElementById('visual-inspector-modal');
      return {
        modalClosed: modal ? modal.classList.contains('hidden') : true,
        text: el ? el.innerText.trim() : '',
        fontSize: el ? el.style.fontSize : '',
        color: el ? el.style.color : ''
      };
    })()`);

    assert(tweakedElState && tweakedElState.modalClosed, "Inspector modal closed after applying changes");
    assert(tweakedElState && tweakedElState.text.includes('Sacred Sovereign Indian Metallurgy'), 
      `Live DOM headline updated to "${tweakedElState ? tweakedElState.text : ''}"`);
    assert(tweakedElState && tweakedElState.fontSize === '36px', `Live DOM font size scaled to 36px`);
    assert(tweakedElState && (tweakedElState.color.includes('16, 185, 129') || tweakedElState.color === '#10b981'), 
      `Live DOM foreground color updated to emerald (${tweakedElState ? tweakedElState.color : ''})`);

    await captureScreenshot('verified_visual_inspector_tweaked_element.png');

    // =========================================================================
    // TEST 5: Supabase Storage Asset & Document Upload API
    // =========================================================================
    console.log("\n[TEST 5] Testing Supabase Storage Asset Upload & Document Isolation...");
    const uploadResult = await evaluate(`(async () => {
      const b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const res = await fetch('/api/seller/store_artisan_01/upload-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: 'artisan_guild_seal.png',
          fileData: b64,
          assetType: 'logos',
          mimeType: 'image/png'
        })
      });
      return await res.json();
    })()`);

    assert(uploadResult && uploadResult.success, "Asset upload API succeeded");
    assert(uploadResult && uploadResult.publicUrl && uploadResult.publicUrl.includes('store_artisan_01'), 
      `Asset public URL isolated under store_artisan_01: "${uploadResult ? uploadResult.publicUrl : ''}"`);
    assert(uploadResult && uploadResult.asset && uploadResult.asset.asset_type === 'logos', 
      `Asset record has asset_type 'logos'`);

    // Document Storage Test (Invoice PDF)
    const docResult = await evaluate(`(async () => {
      const b64 = btoa('%PDF-1.4 sample invoice text');
      const res = await fetch('/api/seller/store_artisan_01/save-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docName: 'sample_gst_invoice.pdf',
          docData: b64,
          docType: 'invoices',
          mimeType: 'application/pdf',
          metadata: { orderId: 'ord_101' }
        })
      });
      return await res.json();
    })()`);

    assert(docResult && docResult.success, "Document save API succeeded");
    assert(docResult && docResult.asset && docResult.asset.asset_type === 'invoices', "Document stored under 'invoices' asset type");
    assert(docResult && docResult.publicUrl && docResult.publicUrl.includes('store_artisan_01'), 
      `Document URL includes store ID: "${docResult ? docResult.publicUrl : ''}"`);

    // =========================================================================
    // TEST 6: Category Management (Adding a Category to Strip)
    // =========================================================================
    console.log("\n[TEST 6] Testing Category Addition to Strip...");
    const initialCatCount = await evaluate(`document.querySelectorAll('#preview-section-sec_categories .grid > div').length`);
    
    await evaluate(`(() => {
      window.addNewCategoryToStrip();
    })()`);
    await delay(200);

    const newCatCount = await evaluate(`document.querySelectorAll('#preview-section-sec_categories .grid > div').length`);
    assert(newCatCount === initialCatCount + 1, `New category pill added to strip (from ${initialCatCount} to ${newCatCount})`);

    // =========================================================================
    // TEST 7: Product Card Tweak (Price, MRP, Discount Tag)
    // =========================================================================
    console.log("\n[TEST 7] Tweaking Product Card (Price, MRP, Discount Tag)...");
    await evaluate(`(() => {
      const card = document.querySelector('#preview-section-sec_showcase .grid > div');
      if (card) {
        window.openVisualInspectorForElement(card);
        const priceInput = document.getElementById('inspect-prod-price');
        const mrpInput = document.getElementById('inspect-prod-mrp');
        const tagInput = document.getElementById('inspect-prod-discount-tag');

        if (priceInput) priceInput.value = '1499';
        if (mrpInput) mrpInput.value = '2499';
        if (tagInput) tagInput.value = '40% OFF';

        window.applyInspectorChanges();
      }
    })()`);
    await delay(300);

    const tweakedCardState = await evaluate(`(() => {
      const card = document.querySelector('#preview-section-sec_showcase .grid > div');
      return {
        text: card ? card.innerText : ''
      };
    })()`);
    assert(tweakedCardState && tweakedCardState.text.includes('₹1499'), "Product card updated price to ₹1499");
    assert(tweakedCardState && tweakedCardState.text.includes('40% OFF'), "Product card updated discount tag to 40% OFF");

    // =========================================================================
    // TEST 8: Storefront Home Page Inspector Mount & Activation
    // =========================================================================
    console.log("\n[TEST 8] Navigating to Public Storefront Home (/store/artisancrafts) & Verifying Inspector...");
    await sendCommand('Page.navigate', { url: 'http://127.0.0.1:3000/store/artisancrafts' });
    await delay(2500);

    const storefrontInspectorState = await evaluate(`(() => {
      const toolbar = document.getElementById('visual-editor-floating-toolbar');
      return {
        hasToolbar: !!toolbar,
        canToggle: typeof window.toggleVisualEditorMode === 'function'
      };
    })()`);

    assert(storefrontInspectorState && storefrontInspectorState.hasToolbar, "Visual Editor floating toolbar is mounted on storefront");
    assert(storefrontInspectorState && storefrontInspectorState.canToggle, "toggleVisualEditorMode is available on storefront");

    // Toggle on storefront
    await evaluate(`window.toggleVisualEditorMode(true);`);
    await delay(300);
    const sfEditorActive = await evaluate(`window.isVisualEditorActive`);
    assert(sfEditorActive === true, "Visual inspector active on public storefront");

    await captureScreenshot('verified_visual_inspector_storefront.png');

    console.log("\n=================================================================");
    console.log(`✅ VERIFICATION COMPLETE: ${passed} Passed, ${failed} Failed`);
    console.log("=================================================================");

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }

  } catch (err) {
    console.error("Verification error:", err);
    process.exit(1);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}

runVerification();
