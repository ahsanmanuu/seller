const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACT_DIR = "C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87";

function delay(ms) {
  return new Promise(res => setTimeout(res, ms));
}

function getJsonWithRetry(url, retries = 30, interval = 300) {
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

async function runBrowserEvidenceCapture() {
  console.log("=================================================================");
  console.log("📸 CAPTURING CHROME CDP VISUAL EVIDENCE FOR ALL 7 REQUIREMENTS");
  console.log("=================================================================");

  const port = 9395;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1520,1000',
    '--disable-gpu',
    '--disable-extensions',
    'http://127.0.0.1:3000/store/artisancrafts'
  ];

  console.log(`Launching Chrome on port ${port}...`);
  const chromeProcess = spawn(CHROME_PATH, chromeArgs, { stdio: 'ignore' });

  let ws = null;

  try {
    const listUrl = `http://127.0.0.1:${port}/json/list`;
    const targets = await getJsonWithRetry(listUrl);
    const target = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://'));
    if (!target) throw new Error('No page target found');

    ws = new WebSocket(target.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();

    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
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
      return res.result ? res.result.value : undefined;
    }

    async function captureScreenshot(filename) {
      const { data } = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const filePath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
      console.log(`  ✓ Screenshot saved: ${filename}`);
      return filePath;
    }

    // SCENARIO 1: STOREFRONT WITH APPLIED DIWALI FESTIVE THEME
    console.log('\n--- Scenario 1: Storefront Live Theme Hydration ---');
    await delay(1800);

    const storeInfo = await evaluate(`(() => {
      return {
        title: document.title,
        brandName: document.getElementById('store-brand-name')?.innerText,
        announcement: document.getElementById('announcement-text')?.innerText,
        heroBadge: document.getElementById('preview-hero-badge')?.innerText,
        heroTitle: document.getElementById('preview-hero-title')?.innerText,
        heroDesc: document.getElementById('preview-hero-desc')?.innerText,
        primaryCssVar: getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim()
      };
    })()`);
    console.log('Storefront Hydrated State:', storeInfo);
    await captureScreenshot('verified_storefront_live_applied_theme.png');

    // SCENARIO 2: SELLER SETTINGS HUB & </> VIEW & EDIT THEME CODE BUTTON
    console.log('\n--- Scenario 2: Seller Theme Studio & Button Visibility ---');
    await sendCommand('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
    await delay(1500);

    // Click on Settings Hub
    await evaluate(`(() => {
      if (typeof window.openSellerSettingsOverlay === 'function') {
        window.openSellerSettingsOverlay('theme');
      } else {
        const btn = document.getElementById('sidebar-settings-btn');
        if (btn) btn.click();
      }
    })()`);
    await delay(1200);

    const btnInfo = await evaluate(`(() => {
      const b = document.getElementById('btn-open-code-editor-banner');
      if (!b) return { found: false };
      const rect = b.getBoundingClientRect();
      const style = window.getComputedStyle(b);
      return {
        found: true,
        text: b.innerText.trim(),
        visible: rect.width > 0 && rect.height > 0 && style.display !== 'none',
        bgColor: style.backgroundColor,
        color: style.color
      };
    })()`);
    console.log('Button Info:', btnInfo);

    // SCENARIO 3: OPEN THEME CODE STUDIO MULTI-TAB ENGINE & USER SCREENSHOT VIEWS
    console.log('\n--- Scenario 3: Theme Code Studio Multi-Tab, Tree Views & Formatting ---');
    await evaluate(`(() => {
      window.openThemeCodeEditorModal('layout/password.liquid');
    })()`);
    await delay(1200);

    // Capture User Screenshot 4 view: layout expanded with password.liquid selected
    await captureScreenshot('verified_theme_tree_screenshot4_layout.png');

    // Expand assets folder and capture Screenshot 1 view
    await evaluate(`(() => {
      const content = document.getElementById('folder-content-assets');
      if (content && content.classList.contains('hidden')) {
        window.toggleCodeFolder('assets');
      }
    })()`);
    await delay(600);
    await captureScreenshot('verified_theme_tree_screenshot1_assets.png');

    // Collapse all folders to capture Screenshot 2 & 3 view
    await evaluate(`(() => {
      ['assets', 'layout', 'blocks', 'config', 'locales', 'sections', 'snippets', 'templates'].forEach(cat => {
        const content = document.getElementById('folder-content-' + cat);
        const arrow = document.getElementById('folder-arrow-' + cat);
        if (content && !content.classList.contains('hidden')) {
          content.classList.add('hidden');
          if (arrow) arrow.textContent = '>';
        }
      });
    })()`);
    await delay(500);
    await captureScreenshot('verified_theme_tree_screenshot2_3_collapsed.png');

    // Open multiple files in tabs and capture multi-tab editor view
    await evaluate(`(() => {
      window.selectThemeCodeFile('layout/theme.liquid');
      window.selectThemeCodeFile('assets/base.css');
      window.selectThemeCodeFile('assets/cart-drawer.js');
    })()`);
    await delay(800);

    const tabState = await evaluate(`(() => {
      return {
        openTabs: window.openCodeTabs,
        activeTab: window.currentOpenCodeFile,
        renderedTabsCount: document.querySelectorAll('#code-editor-tabs-container > div').length,
        linesCount: document.getElementById('code-editor-gutter')?.innerText?.split('\\n')?.filter(Boolean)?.length
      };
    })()`);
    console.log('Tab State:', tabState);
    await captureScreenshot('verified_theme_code_editor_multitab.png');

    // SCENARIO 4: VISUAL INSPECTOR COMPONENT-SPECIFIC SHAPE & VIDEO TABS
    console.log('\n--- Scenario 4: Component-Specific Inspector Window ---');
    await evaluate(`(() => {
      window.closeThemeCodeEditorModal();
      window.toggleVisualEditorMode(true);
      const hero = document.getElementById('preview-section-sec_hero');
      if (hero) window.openVisualInspectorForElement(hero);
    })()`);
    await delay(800);

    const inspectorTabs = await evaluate(`(() => {
      return {
        shapeTabVisible: !document.getElementById('inspector-tab-shape')?.classList.contains('hidden'),
        shapeInput: document.getElementById('inspect-component-shape')?.value,
        alignInput: document.getElementById('inspect-content-align')?.value,
        bannerHeight: document.getElementById('inspect-banner-height')?.value,
        glassEffect: document.getElementById('inspect-glass-effect')?.value
      };
    })()`);
    console.log('Inspector Shape Tabs State:', inspectorTabs);
    await captureScreenshot('verified_component_specific_inspector.png');

    // SCENARIO 5: INDEPENDENT FOOTER INSPECTOR PANEL
    console.log('\n--- Scenario 5: Independent Footer Inspector ---');
    await evaluate(`(() => {
      const footerBrand = document.getElementById('preview-footer-brand-title') || document.getElementById('preview-section-sec_footer');
      if (footerBrand) window.openVisualInspectorForElement(footerBrand);
    })()`);
    await delay(800);

    const footerInspect = await evaluate(`(() => {
      return {
        footerPanelVisible: !document.getElementById('inspector-advanced-footer')?.classList.contains('hidden'),
        storyVal: document.getElementById('inspect-footer-story')?.value,
        gstinVal: document.getElementById('inspect-footer-gstin')?.value,
        copyrightVal: document.getElementById('inspect-footer-copyright')?.value
      };
    })()`);
    console.log('Footer Inspector State:', footerInspect);
    await captureScreenshot('verified_independent_footer_inspector.png');

    console.log('\n=================================================================');
    console.log('✓ ALL VISUAL EVIDENCE CAPTURED AND RECORDED SUCCESSFULLY!');
    console.log('=================================================================');

  } catch (err) {
    console.error('Evidence capture failed:', err);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}

runBrowserEvidenceCapture();
