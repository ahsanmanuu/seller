const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9228;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(new Error('Failed to parse JSON: ' + data.slice(0, 100))); }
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
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    return res.result ? res.result.value : null;
  }

  async captureScreenshot(filename) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join(artifactsDir, filename);
    fs.writeFileSync(outPath, buffer);
    console.log('Saved screenshot:', outPath);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--window-size=1440,1050',
    'http://localhost:3000/seller/orders'
  ]);

  try {
    let connected = false;
    let list = null;
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      try {
        list = await getJson(`http://127.0.0.1:${port}/json/list`);
        if (list && list.length > 0) {
          connected = true;
          break;
        }
      } catch (e) {}
    }

    if (!connected || !list) {
      throw new Error('Chrome did not start in time');
    }

    const pageTarget = list.find(t => t.type === 'page');
    const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    console.log('Connected to Chrome CDP!');
    await sleep(2000);

    // 1. Dark Mode Master Orders View
    await client.evaluate(`
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    `);
    await sleep(1000);
    await client.captureScreenshot('seller_orders_hub_v1_dark_mode.png');

    // 2. Light Mode Master Orders View
    await client.evaluate(`
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    `);
    await sleep(1000);
    await client.captureScreenshot('seller_orders_hub_v1_light_mode.png');

    // 3. Open Live Tracking Modal
    await client.evaluate(`
      window.openTrackingModal('ord_103');
    `);
    await sleep(800);
    await client.captureScreenshot('seller_orders_tracking_modal.png');
    await client.evaluate(`window.closeTrackingModal();`);
    await sleep(300);

    // 4. Open 4x6" Thermal Shipping Label Modal
    await client.evaluate(`
      window.openLabelModal('ord_101');
    `);
    await sleep(800);
    await client.captureScreenshot('seller_orders_thermal_label_modal.png');
    await client.evaluate(`window.closeLabelModal();`);
    await sleep(300);

    // 5. Open NDR AI Resolution Modal
    await client.evaluate(`
      window.openNdrModal('ord_105');
    `);
    await sleep(800);
    await client.captureScreenshot('seller_orders_ndr_resolution_modal.png');
    await client.evaluate(`window.closeNdrModal();`);
    await sleep(300);

    // 6. Navigate to /seller to verify renamed "Orders" navigation item
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller' });
    await sleep(2000);
    await client.captureScreenshot('seller_dashboard_sidebar_orders_renamed.png');

    client.close();
    console.log('All Orders visual verifications captured successfully!');
  } finally {
    chromeProc.kill();
  }
}

run().catch(console.error);

