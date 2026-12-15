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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-cdp-catalog-'));
  const chromeProcess = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    '--headless=new',
    '--hide-scrollbars',
    '--window-size=1550,1100',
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
      width: 1550,
      height: 1100,
      deviceScaleFactor: 1,
      mobile: false
    });

    console.log('--- Step 1: Navigate to Seller Products & Catalog Command Center ---');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/catalog' });
    await sleep(3000);

    // Capture dark mode dashboard
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_catalog_dashboard.png'));

    // Step 2: Open Slide-over Product Telemetry Drawer for prod_diya_01
    console.log('--- Step 2: Open Product Drawer for Peacock Diya ---');
    await client.evaluate(`{
      window.openProductDrawer('prod_diya_01');
    }`);
    await sleep(1000);
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_catalog_drawer_open.png'));

    // Step 3: Close drawer and filter by MAX_RTO
    console.log('--- Step 3: Filter by Max RTO Risk ---');
    await client.evaluate(`{
      window.closeProductDrawer();
      const btn = document.querySelector('[onclick*="MAX_RTO"]');
      window.filterByTab('MAX_RTO', btn);
    }`);
    await sleep(800);
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_catalog_rto_filtered.png'));

    // Step 4: Open 1-Click URL Scraper Modal with Staged Preview
    console.log('--- Step 4: Open 1-Click URL Scraper Modal ---');
    await client.evaluate(`{
      window.filterByTab('ALL');
      window.openUrlImportModal();
      document.getElementById('import-url-input').value = 'https://www.etsy.com/listing/brass-urli-bowl';
      window.triggerUrlScrape();
    }`);
    await sleep(1200);
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_catalog_url_import_modal.png'));

    // Step 5: Switch to Light Mode and verify high contrast
    console.log('--- Step 5: Switch to Light Mode ---');
    await client.evaluate(`{
      window.closeUrlImportModal();
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('sellerhub_theme', 'light');
    }`);
    await sleep(1000);
    await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_catalog_light_mode.png'));

    client.close();
    console.log('All Catalog verification screenshots captured successfully!');
  } finally {
    try { chromeProcess.kill('SIGKILL'); } catch(e) {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch(e) {}
  }
}

main().catch(err => {
  console.error('CDP verification error:', err);
  process.exit(1);
});

