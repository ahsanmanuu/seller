const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9262;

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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-cdp-orders-'));
  const chromeProcess = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    '--headless=new',
    '--hide-scrollbars',
    '--window-size=1600,1400',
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

    const tabs = await getJson(`http://localhost:${port}/json`);
    const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
    const client = new CdpClient(pageTab.webSocketDebuggerUrl);
    await client.connect();

    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Runtime.enable');

    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/orders' });
    await sleep(3000);

    // Switch to light mode first to match the user's snippet!
    await client.evaluate(`{
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('sellerhub_theme', 'light');
      const sel = document.getElementById('table-sort-select');
      if (sel) {
        sel.value = 'customer_asc';
        sel.dispatchEvent(new Event('change'));
      }
    }`);
    await sleep(500);

    // Get the bounding box of the table controls container
    const clip = await client.evaluate(`{
      const sel = document.getElementById('table-sort-select');
      if (!sel) null;
      sel.scrollIntoView({ block: 'center' });
      const parent = sel.closest('.p-4') || sel.parentElement.parentElement;
      const r = parent.getBoundingClientRect();
      ({
        x: Math.round(Math.max(0, r.x)),
        y: Math.round(Math.max(0, r.y)),
        width: Math.round(r.width),
        height: Math.round(r.height),
        scale: 1
      });
    }`);

    console.log('Parent clip:', clip);
    if (clip) {
      await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_orders_sort_pill_light_mode.png'), clip);
    }

    // Now capture in dark mode as well
    await client.evaluate(`{
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('sellerhub_theme', 'dark');
    }`);
    await sleep(500);
    if (clip) {
      await client.captureScreenshot(path.join(artifactsDir, 'verified_seller_orders_sort_pill_dark_mode.png'), clip);
    }

    client.close();
  } finally {
    try { chromeProcess.kill('SIGKILL'); } catch(e) {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch(e) {}
  }
}

main().catch(console.error);

