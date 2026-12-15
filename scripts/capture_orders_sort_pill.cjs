const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9260;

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
    console.log('Saved screenshot:', filepath);
  }
  close() {
    try { this.ws.close(); } catch(e) {}
  }
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-cdp-pill-'));
  const chromeProcess = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    '--headless=new',
    '--hide-scrollbars',
    '--window-size=1700,1200',
    '--disable-gpu'
  ]);

  try {
    let version = null;
    for (let i = 0; i < 40; i++) {
      try {
        version = await getJson(`http://localhost:${port}/json/version`);
        if (version) break;
      } catch (e) {
        await sleep(250);
      }
    }
    if (!version) throw new Error('Chrome did not respond');

    const tabs = await getJson(`http://localhost:${port}/json`);
    const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
    const client = new CdpClient(pageTab.webSocketDebuggerUrl);
    await client.connect();

    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Runtime.enable');

    console.log('Navigating to http://localhost:3000/seller/orders ...');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/orders' });
    await sleep(3000);

    // Step 1: Light Mode with Customer: A to Z selected
    console.log('--- Step 1: Light Mode with Customer: A to Z selected ---');
    await client.evaluate(`
      (() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        localStorage.setItem('sellerhub_mode', 'light');
        window.selectCustomSortOption('customer_asc', 'Customer: A to Z');
      })()
    `);
    await sleep(500);

    const pillRectLight = await client.evaluate(`
      (() => {
        const btn = document.getElementById('table-sort-trigger-btn');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX - 25),
          y: Math.round(r.top + window.scrollY - 15),
          width: Math.round(r.width + 50),
          height: Math.round(r.height + 30),
          scale: 1
        };
      })()
    `);
    console.log('Pill Rect Light:', pillRectLight);

    if (pillRectLight) {
      await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_orders_sort_pill_light_mode.png'), pillRectLight);
      await client.captureScreenshot(path.join(artifactsDir, 'verified_orders_customer_sort_pill.png'), pillRectLight);
    }

    // Step 2: Toolbar context (Telemetry badge + Sort pill together, showing zero collision)
    console.log('--- Step 2: Toolbar context showing telemetry badge and sort pill ---');
    const toolbarRectLight = await client.evaluate(`
      (() => {
        const container = document.getElementById('table-sort-dropdown-container');
        const parent = container ? container.closest('div.flex') : null;
        if (!parent) return null;
        const r = parent.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX - 30),
          y: Math.round(r.top + window.scrollY - 20),
          width: Math.round(r.width + 60),
          height: Math.round(r.height + 40),
          scale: 1
        };
      })()
    `);
    console.log('Toolbar Rect Light:', toolbarRectLight);
    if (toolbarRectLight) {
      await client.captureScreenshot(path.join(artifactsDir, 'verified_orders_toolbar_sort_context.png'), toolbarRectLight);
    }

    // Step 3: Open Custom Sort Menu Popover in Light Mode
    console.log('--- Step 3: Open Custom Sort Menu Popover in Light Mode ---');
    await client.evaluate(`
      (() => {
        const menu = document.getElementById('table-sort-menu');
        const chevron = document.getElementById('table-sort-chevron-icon');
        const trigger = document.getElementById('table-sort-trigger-btn');
        if (menu) {
          menu.classList.remove('hidden', 'opacity-0', 'scale-95');
          menu.classList.add('opacity-100', 'scale-100');
        }
        if (chevron) chevron.classList.add('rotate-180');
        if (trigger) trigger.setAttribute('aria-expanded', 'true');
      })()
    `);
    await sleep(400);

    const menuRectLight = await client.evaluate(`
      (() => {
        const container = document.getElementById('table-sort-dropdown-container');
        if (!container) return null;
        const r = container.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX - 35),
          y: Math.round(r.top + window.scrollY - 15),
          width: Math.round(r.width + 70),
          height: Math.round(r.height + 280),
          scale: 1
        };
      })()
    `);
    console.log('Menu Rect Light:', menuRectLight);
    if (menuRectLight) {
      await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_orders_sort_dropdown_menu_open_light.png'), menuRectLight);
    }

    // Step 4: Switch to Dark Mode with Opened Custom Sort Menu
    console.log('--- Step 4: Switch to Dark Mode with Opened Custom Sort Menu ---');
    await client.evaluate(`
      (() => {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
        localStorage.setItem('sellerhub_mode', 'dark');
      })()
    `);
    await sleep(400);

    if (menuRectLight) {
      await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_orders_sort_dropdown_menu_open_dark.png'), menuRectLight);
    }

    // Step 5: Close Menu in Dark Mode and Capture Dark Mode Closed Sort Pill
    console.log('--- Step 5: Close Menu in Dark Mode and Capture Dark Mode Closed Sort Pill ---');
    await client.evaluate(`
      (() => {
        const menu = document.getElementById('table-sort-menu');
        const chevron = document.getElementById('table-sort-chevron-icon');
        const trigger = document.getElementById('table-sort-trigger-btn');
        if (menu) {
          menu.classList.add('hidden', 'opacity-0', 'scale-95');
          menu.classList.remove('opacity-100', 'scale-100');
        }
        if (chevron) chevron.classList.remove('rotate-180');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
      })()
    `);
    await sleep(300);

    if (pillRectLight) {
      await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_orders_sort_pill_dark_mode.png'), pillRectLight);
    }

    console.log('All sort pill and dropdown verification captures successfully generated!');
    client.close();
  } catch (err) {
    console.error('Error during capture:', err);
  } finally {
    try { chromeProcess.kill('SIGTERM'); } catch (e) {}
  }
}

main().catch(console.error);
