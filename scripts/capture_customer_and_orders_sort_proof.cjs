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

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 1;
    this.callbacks = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) cb.reject(msg.error);
          else cb.resolve(msg.result);
        }
      };
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.id++;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return res.result ? res.result.value : undefined;
  }
  async captureScreenshot(filepath, clip = null) {
    const params = { format: 'png', captureBeyondViewport: true };
    if (clip) params.clip = clip;
    const res = await this.send('Page.captureScreenshot', params);
    fs.writeFileSync(filepath, Buffer.from(res.data, 'base64'));
    console.log(`Saved screenshot: ${filepath}`);
  }
}

async function main() {
  const tmpUserDataDir = path.join(os.tmpdir(), `chrome_proof_${Date.now()}`);
  fs.mkdirSync(tmpUserDataDir, { recursive: true });

  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-extensions',
    `--user-data-dir=${tmpUserDataDir}`,
    '--window-size=1440,900'
  ]);

  try {
    let version = null;
    for (let i = 0; i < 20; i++) {
      try {
        version = await getJson(`http://127.0.0.1:${port}/json/version`);
        if (version && version.webSocketDebuggerUrl) break;
      } catch (e) {
        await sleep(250);
      }
    }

    if (!version || !version.webSocketDebuggerUrl) {
      throw new Error('Chrome failed to start or debug endpoint unreachable');
    }

    const client = new CdpClient(version.webSocketDebuggerUrl);
    await client.connect();

    const targets = await getJson(`http://127.0.0.1:${port}/json`);
    const pageTarget = targets.find(t => t.type === 'page');
    const pageClient = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await pageClient.connect();

    await pageClient.send('Page.enable');
    await pageClient.send('DOM.enable');

    // -------------------------------------------------------------
    // PART 1: CUSTOMERS PAGE VERIFICATION
    // -------------------------------------------------------------
    console.log('Navigating to http://127.0.0.1:3000/seller/customers ...');
    await pageClient.send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/customers' });
    await sleep(2500);

    // 1A: Set Light Theme and Select 'Customer: A to Z'
    console.log('--- 1A: Customer Sort Pill in Light Theme (Customer: A to Z) ---');
    await pageClient.evaluate(`
      (() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        localStorage.setItem('sellerhub_mode', 'light');
        window.selectCustomerSortOption('name_asc', 'Customer: A to Z');
        const btn = document.getElementById('customer-sort-trigger-btn');
        if (btn) btn.focus();
      })()
    `);
    await sleep(400);

    // Bounding rect for focused pill (close up)
    const custPillRectLight = await pageClient.evaluate(`
      (() => {
        const btn = document.getElementById('customer-sort-trigger-btn');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX - 20),
          y: Math.round(r.top + window.scrollY - 15),
          width: Math.round(r.width + 40),
          height: Math.round(r.height + 30),
          scale: 1
        };
      })()
    `);
    if (custPillRectLight) {
      await pageClient.captureScreenshot(path.join(artifactsDir, 'verified_customer_sort_pill_light.png'), custPillRectLight);
    }

    // 1B: Customer Filter Toolbar Context (Search, Region, Tier, Sort together)
    console.log('--- 1B: Customer Filter Toolbar Full Context ---');
    const custToolbarRect = await pageClient.evaluate(`
      (() => {
        const bar = document.getElementById('customer-filter-toolbar');
        if (!bar) return null;
        const r = bar.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX - 10),
          y: Math.round(r.top + window.scrollY - 10),
          width: Math.round(r.width + 20),
          height: Math.round(r.height + 20),
          scale: 1
        };
      })()
    `);
    if (custToolbarRect) {
      await pageClient.captureScreenshot(path.join(artifactsDir, 'verified_customer_filter_toolbar_light.png'), custToolbarRect);
    }

    // 1C: Open Customer Sort Menu Popover in Light Mode
    console.log('--- 1C: Customer Sort Menu Open in Light Mode ---');
    await pageClient.evaluate(`
      (() => {
        window.toggleCustomerSortDropdown();
      })()
    `);
    await sleep(400);

    const custMenuRectLight = await pageClient.evaluate(`
      (() => {
        const container = document.getElementById('customer-sort-dropdown-container');
        if (!container) return null;
        const r = container.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX - 20),
          y: Math.round(r.top + window.scrollY - 15),
          width: Math.round(r.width + 40),
          height: Math.round(330),
          scale: 1
        };
      })()
    `);
    if (custMenuRectLight) {
      await pageClient.captureScreenshot(path.join(artifactsDir, 'verified_customer_sort_menu_open_light.png'), custMenuRectLight);
    }

    // 1D: Customer Sort Pill in Dark Theme
    console.log('--- 1D: Customer Sort Pill in Dark Theme ---');
    await pageClient.evaluate(`
      (() => {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
        localStorage.setItem('sellerhub_mode', 'dark');
        const menu = document.getElementById('customer-sort-menu');
        if (menu) menu.classList.add('hidden');
        const btn = document.getElementById('customer-sort-trigger-btn');
        if (btn) btn.focus();
      })()
    `);
    await sleep(400);
    if (custPillRectLight) {
      await pageClient.captureScreenshot(path.join(artifactsDir, 'verified_customer_sort_pill_dark.png'), custPillRectLight);
    }

    // -------------------------------------------------------------
    // PART 2: ORDERS PAGE VERIFICATION
    // -------------------------------------------------------------
    console.log('Navigating to http://127.0.0.1:3000/seller/orders ...');
    await pageClient.send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/orders' });
    await sleep(2500);

    // 2A: Set Light Theme and select Customer: A to Z
    console.log('--- 2A: Orders Sort Pill with Customer: A to Z in Light Mode ---');
    await pageClient.evaluate(`
      (() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        localStorage.setItem('sellerhub_mode', 'light');
        window.selectCustomSortOption('customer_asc', 'Customer: A to Z');
        const btn = document.getElementById('table-sort-trigger-btn');
        if (btn) btn.focus();
      })()
    `);
    await sleep(400);

    const ordersToolbarRect = await pageClient.evaluate(`
      (() => {
        const container = document.getElementById('table-sort-dropdown-container');
        const parent = container ? container.closest('div.flex') : null;
        if (!parent) return null;
        const r = parent.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX - 20),
          y: Math.round(r.top + window.scrollY - 15),
          width: Math.round(r.width + 40),
          height: Math.round(r.height + 30),
          scale: 1
        };
      })()
    `);
    if (ordersToolbarRect) {
      await pageClient.captureScreenshot(path.join(artifactsDir, 'verified_orders_toolbar_customer_sort_light.png'), ordersToolbarRect);
    }

    // -------------------------------------------------------------
    // PART 3: CATALOG PAGE VERIFICATION
    // -------------------------------------------------------------
    console.log('Navigating to http://127.0.0.1:3000/seller/catalog ...');
    await pageClient.send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/catalog' });
    await sleep(2500);

    console.log('--- 3A: Catalog Filter Toolbar & Exact Counts ---');
    const catalogToolbarRect = await pageClient.evaluate(`
      (() => {
        const bar = document.getElementById('catalog-filter-toolbar');
        if (!bar) return null;
        const r = bar.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX - 10),
          y: Math.round(r.top + window.scrollY - 10),
          width: Math.round(r.width + 20),
          height: Math.round(r.height + 20),
          scale: 1
        };
      })()
    `);
    if (catalogToolbarRect) {
      await pageClient.captureScreenshot(path.join(artifactsDir, 'verified_catalog_filter_toolbar_and_counts.png'), catalogToolbarRect);
    }

    console.log('All verification captures completed successfully!');
  } finally {
    try { chromeProc.kill(); } catch (e) {}
    try { fs.rmSync(tmpUserDataDir, { recursive: true, force: true }); } catch (e) {}
  }
}

main().catch(err => {
  console.error('Fatal error during capture:', err);
  process.exit(1);
});
