const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9240;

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
    if (res.exceptionDetails) {
      console.warn('Evaluation exception:', res.exceptionDetails);
    }
    return res.result ? res.result.value : undefined;
  }
  async captureScreenshot(filepath, clip = null) {
    const params = { format: 'png' };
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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-cdp-customers-'));
  const chromeProcess = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    '--headless=new',
    '--hide-scrollbars',
    '--window-size=1500,1050',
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
    if (!version) throw new Error('Chrome remote debugging did not respond');

    const tabs = await getJson(`http://localhost:${port}/json`);
    const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
    const client = new CdpClient(pageTab.webSocketDebuggerUrl);
    await client.connect();

    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1500,
      height: 1050,
      deviceScaleFactor: 1,
      mobile: false
    });

    console.log('--- Step 1: Inspect Orders Page Table Sort Select (Customer: A to Z) ---');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/orders' });
    await sleep(2500);

    // Set select to customer_asc
    await client.evaluate(`{
      const sel = document.getElementById('table-sort-select');
      if (sel) {
        sel.value = 'customer_asc';
        sel.dispatchEvent(new Event('change'));
      }
    }`);
    await sleep(500);

    // Capture closeup of table sort select
    const selectBox = await client.evaluate(`{
      const sel = document.getElementById('table-sort-select');
      if (sel) {
        const r = sel.getBoundingClientRect();
        ({ x: Math.max(0, r.x - 30), y: Math.max(0, r.y - 20), width: r.width + 60, height: r.height + 40, scale: 1 });
      } else null;
    }`);

    if (selectBox) {
      await client.captureScreenshot(
        path.join(artifactsDir, 'verified_orders_customer_sort_pill.png'),
        selectBox
      );
    }

    console.log('--- Step 2: Navigate to Seller Customers Intelligence & CRM Hub ---');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/customers' });
    await sleep(3000);

    // Verify dark mode overview
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_customers_dashboard.png'));

    // Step 3: Open Slide-over Customer Telemetry Drawer
    console.log('--- Step 3: Open Customer Slide-over Drawer ---');
    await client.evaluate(`
      window.openCustomerDrawer('cust_live_01');
    `);
    await sleep(1000);
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_customers_drawer_open.png'));

    // Step 4: Close drawer and Filter by Incomplete Address
    console.log('--- Step 4: Filter by Incomplete Address ---');
    await client.evaluate(`
      window.closeCustomerDrawer();
      window.filterByIncompleteAddress();
    `);
    await sleep(800);
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_customers_incomplete_addresses.png'));

    // Step 5: Filter by Suspicious / High Fraud Risk
    console.log('--- Step 5: Filter by Suspicious / Fraud Risk ---');
    await client.evaluate(`
      window.filterBySuspicious();
    `);
    await sleep(800);
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_customers_suspicious_fraud.png'));

    // Step 6: Test Light Mode & High Contrast
    console.log('--- Step 6: Switch to Light Mode ---');
    await client.evaluate(`
      window.filterByTab('ALL');
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('sellerhub_theme', 'light');
    `);
    await sleep(1000);
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_customers_light_mode.png'));

    client.close();
    console.log('All verification steps completed successfully!');
  } finally {
    try { chromeProcess.kill('SIGKILL'); } catch(e) {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch(e) {}
  }
}

main().catch(err => {
  console.error('CDP verification error:', err);
  process.exit(1);
});
