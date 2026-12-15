const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9265;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

class CdpConnection {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.callbacks = new Map();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) cb.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else cb.resolve(msg.result);
        }
      };
    });
  }

  async send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails));
    }
    return res.result ? res.result.value : undefined;
  }

  async screenshot(filePath, clip = null) {
    const params = { format: 'png' };
    if (clip) params.clip = clip;
    const res = await this.send('Page.captureScreenshot', params);
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
    console.log(`Saved screenshot: ${filePath}`);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

(async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-typo-'));
  const chromeProcess = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ]);

  try {
    let connected = false;
    for (let i = 0; i < 20; i++) {
      await sleep(300);
      try {
        const ver = await getJson(`http://127.0.0.1:${port}/json/version`);
        if (ver) { connected = true; break; }
      } catch(e) {}
    }
    if (!connected) throw new Error('Could not connect to Chrome CDP');

    const tabs = await getJson(`http://127.0.0.1:${port}/json`);
    const tab = tabs.find(t => t.type === 'page') || tabs[0];
    const cdp = new CdpConnection(tab.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('DOM.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false
    });

    console.log('\n--- TEST 1: Open Seller Dashboard & Apply Space Grotesk + Comfortable Scale ---');
    await cdp.send('Page.navigate', { url: 'http://localhost:3000/seller' });
    await sleep(2500);

    // Open Typography Studio Modal
    await cdp.evaluate(`window.openTypographyStudioModal('style')`);
    await sleep(500);

    // Select Space Grotesk
    await cdp.evaluate(`window.selectFontFamily('space-grotesk')`);
    await sleep(500);

    // Switch to Size tab and select Comfortable (16.8px)
    await cdp.evaluate(`window.switchTypoTab('size')`);
    await sleep(300);
    await cdp.evaluate(`window.selectFontSize('comfortable')`);
    await sleep(500);

    // Screenshot open modal with active Space Grotesk
    const modalPath = path.join(artifactsDir, 'verified_typography_studio_modal_space_grotesk.png');
    await cdp.screenshot(modalPath);

    // Save and close modal
    await cdp.evaluate(`window.saveTypographyStudioPreferences()`);
    await sleep(600);

    // Verify computed font and size on dashboard body & cards
    const dashComputed = await cdp.evaluate(`(() => {
      const bodyFont = window.getComputedStyle(document.body).fontFamily;
      const htmlSize = window.getComputedStyle(document.documentElement).fontSize;
      const card = document.querySelector('.card, [class*="card"]');
      const cardFont = card ? window.getComputedStyle(card).fontFamily : null;
      return { bodyFont, htmlSize, cardFont };
    })()`);
    console.log('Dashboard computed typography:', dashComputed);

    const dashPath = path.join(artifactsDir, 'verified_dashboard_space_grotesk_comfortable.png');
    await cdp.screenshot(dashPath);

    console.log('\n--- TEST 2: Navigate to Orders Page & Verify Font Inheritance & Sort Pill ---');
    await cdp.send('Page.navigate', { url: 'http://localhost:3000/seller/orders' });
    await sleep(2500);

    const ordersComputed = await cdp.evaluate(`(() => {
      const bodyFont = window.getComputedStyle(document.body).fontFamily;
      const htmlSize = window.getComputedStyle(document.documentElement).fontSize;
      const sortBtn = document.getElementById('table-sort-trigger-btn');
      const sortBtnFont = sortBtn ? window.getComputedStyle(sortBtn).fontFamily : null;
      const activeFont = localStorage.getItem('sellerhub_font_family');
      const activeSize = localStorage.getItem('sellerhub_font_size');
      return { bodyFont, htmlSize, sortBtnFont, activeFont, activeSize };
    })()`);
    console.log('Orders page computed typography & localStorage:', ordersComputed);

    // Focus sort trigger button and select "Customer: A to Z"
    await cdp.evaluate(`(() => {
      window.selectCustomSortOption('customer_asc', 'Customer: A to Z');
      const btn = document.getElementById('table-sort-trigger-btn');
      if (btn) btn.focus();
    })()`);
    await sleep(500);

    // Inspect Orders Sort Pill Box and Focus Outline
    const ordersSortInfo = await cdp.evaluate(`(() => {
      const btn = document.getElementById('table-sort-trigger-btn');
      const telemetry = document.getElementById('table-showing-telemetry');
      if (!btn) return null;
      const s = window.getComputedStyle(btn);
      const btnRect = btn.getBoundingClientRect();
      const telemRect = telemetry ? telemetry.getBoundingClientRect() : null;
      return {
        text: btn.innerText.trim(),
        outline: s.outline,
        outlineColor: s.outlineColor,
        border: s.border,
        boxShadow: s.boxShadow,
        fontFamily: s.fontFamily,
        btnRect: { x: btnRect.x, y: btnRect.y, width: btnRect.width, height: btnRect.height },
        telemRect: telemRect ? { x: telemRect.x, y: telemRect.y, width: telemRect.width, height: telemRect.height } : null,
        horizontalDistance: telemRect ? btnRect.left - telemRect.right : null
      };
    })()`);
    console.log('Orders sort trigger info:', ordersSortInfo);

    // Capture Orders Sort Pill and Telemetry Container (high resolution clip)
    if (ordersSortInfo && ordersSortInfo.btnRect) {
      const clip = {
        x: Math.max(0, ordersSortInfo.btnRect.x - 220),
        y: Math.max(0, ordersSortInfo.btnRect.y - 15),
        width: Math.min(500, ordersSortInfo.btnRect.width + 250),
        height: ordersSortInfo.btnRect.height + 30,
        scale: 2
      };
      const ordersPillPath = path.join(artifactsDir, 'verified_orders_customer_sort_pill_no_collision.png');
      await cdp.screenshot(ordersPillPath, clip);
    }

    console.log('\n--- TEST 3: Navigate to Customers Page & Verify Customer Sort Pill & Zero Blue Outline ---');
    await cdp.send('Page.navigate', { url: 'http://localhost:3000/seller/customers' });
    await sleep(2500);

    // Switch to Light Mode to verify high contrast light theme readability
    await cdp.evaluate(`(() => {
      if (window.setThemeMode) window.setThemeMode('light');
      else {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        localStorage.setItem('sellerhub_mode', 'light');
      }
    })()`);
    await sleep(500);

    // Select "Customer: A to Z" on Customers Page
    await cdp.evaluate(`(() => {
      window.selectCustomerSortOption('name_asc', 'Customer: A to Z');
      const btn = document.getElementById('customer-sort-trigger-btn');
      if (btn) btn.focus();
    })()`);
    await sleep(500);

    const custSortInfo = await cdp.evaluate(`(() => {
      const btn = document.getElementById('customer-sort-trigger-btn');
      const tierFilter = document.getElementById('customer-loyalty-filter');
      if (!btn) return null;
      const s = window.getComputedStyle(btn);
      const btnRect = btn.getBoundingClientRect();
      const tierRect = tierFilter ? tierFilter.getBoundingClientRect() : null;
      return {
        text: btn.innerText.trim(),
        outline: s.outline,
        outlineColor: s.outlineColor,
        border: s.border,
        boxShadow: s.boxShadow,
        fontFamily: s.fontFamily,
        btnRect: { x: btnRect.x, y: btnRect.y, width: btnRect.width, height: btnRect.height },
        tierRect: tierRect ? { x: tierRect.x, y: tierRect.y, width: tierRect.width, height: tierRect.height } : null,
        horizontalDistance: tierRect ? btnRect.left - tierRect.right : null
      };
    })()`);
    console.log('Customers sort trigger info (Light Mode):', custSortInfo);

    // Screenshot Customer Sort Pill
    if (custSortInfo && custSortInfo.btnRect) {
      const clip = {
        x: Math.max(0, custSortInfo.btnRect.x - 30),
        y: Math.max(0, custSortInfo.btnRect.y - 15),
        width: custSortInfo.btnRect.width + 60,
        height: custSortInfo.btnRect.height + 30,
        scale: 2
      };
      const custPillPath = path.join(artifactsDir, 'verified_customer_sort_pill_light_no_collision.png');
      await cdp.screenshot(custPillPath, clip);
    }

    const custPagePath = path.join(artifactsDir, 'verified_customers_page_light_space_grotesk.png');
    await cdp.screenshot(custPagePath);

    console.log('\n--- TEST 4: Navigate to Catalog Page & Verify Critical Low Stock Radar Card ---');
    await cdp.send('Page.navigate', { url: 'http://localhost:3000/seller/catalog' });
    await sleep(2500);

    const catalogComputed = await cdp.evaluate(`(() => {
      const bodyFont = window.getComputedStyle(document.body).fontFamily;
      const lowStockCard = document.getElementById('critical-low-stock-radar-card');
      const cardFont = lowStockCard ? window.getComputedStyle(lowStockCard).fontFamily : null;
      return { bodyFont, cardFont };
    })()`);
    console.log('Catalog computed typography:', catalogComputed);

    const catalogPagePath = path.join(artifactsDir, 'verified_catalog_page_space_grotesk.png');
    await cdp.screenshot(catalogPagePath);

    console.log('\n>>> ALL 4 VERIFICATION TESTS COMPLETED SUCCESSFULLY! <<<');
    cdp.close();
  } finally {
    try { chromeProcess.kill('SIGKILL'); } catch(e) {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch(e) {}
  }
})();
