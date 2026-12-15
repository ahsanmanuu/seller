const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9226;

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

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outputPath, Buffer.from(res.data, 'base64'));
    console.log('Saved screenshot:', outputPath);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
    '--window-size=1440,1100',
    '--no-sandbox',
    '--user-data-dir=C:\\Users\\MANUU\\AppData\\Local\\Temp\\chrome-test-profile-v10',
    'http://localhost:3000/seller'
  ]);

  console.log('Spawned headless Chrome on port', port);
  await sleep(3500);

  try {
    const tabs = await getJson(`http://127.0.0.1:${port}/json/list`);
    const targetTab = tabs.find(t => t.type === 'page' && t.webSocketDebuggerUrl) || tabs[0];
    console.log('Target tab:', targetTab.title);

    const client = new CdpClient(targetTab.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('DOM.enable');

    await sleep(2000);

    // 1. LIGHT MODE - TOP VIEW
    console.log('Capturing Light Mode Top View...');
    await client.evaluate(`
      window.scrollTo(0, 0);
      document.documentElement.classList.remove('dark');
      localStorage.setItem('sellerhub_theme_mode', 'light');
      if (window.updateNetworkSignalTelemetry) window.updateNetworkSignalTelemetry(false);
    `);
    await sleep(1000);

    const lightModeImg = path.join(artifactsDir, 'seller_dashboard_v10_light_mode_high_contrast.png');
    await client.captureScreenshot(lightModeImg);

    // 2. LIGHT MODE - SCROLLED (OMNICHANNEL & ORDERS)
    console.log('Capturing Light Mode Scrolled View...');
    await client.evaluate(`
      const target = document.getElementById('orders-ledger-section');
      if (target) target.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(800);

    const lightScrolledImg = path.join(artifactsDir, 'seller_dashboard_v10_light_mode_orders_and_inboxes.png');
    await client.captureScreenshot(lightScrolledImg);

    // 3. NETWORK DIAGNOSTICS MODAL
    console.log('Opening Network Diagnostics Modal...');
    await client.evaluate(`
      window.scrollTo(0, 0);
      if (window.openNetworkDiagnosticsModal) window.openNetworkDiagnosticsModal();
    `);
    await sleep(800);

    const netModalImg = path.join(artifactsDir, 'seller_dashboard_v10_network_diagnostics_modal.png');
    await client.captureScreenshot(netModalImg);

    // 4. DARK MODE - TOP VIEW
    console.log('Capturing Dark Mode Top View...');
    await client.evaluate(`
      if (window.closeNetworkDiagnosticsModal) window.closeNetworkDiagnosticsModal();
      window.scrollTo(0, 0);
      document.documentElement.classList.add('dark');
      localStorage.setItem('sellerhub_theme_mode', 'dark');
      if (window.updateNetworkSignalTelemetry) window.updateNetworkSignalTelemetry(false);
    `);
    await sleep(1000);

    const darkModeImg = path.join(artifactsDir, 'seller_dashboard_v10_dark_mode_vibrant.png');
    await client.captureScreenshot(darkModeImg);

    // 5. DARK MODE - SCROLLED (OMNICHANNEL & ORDERS)
    console.log('Capturing Dark Mode Scrolled View...');
    await client.evaluate(`
      const target = document.getElementById('orders-ledger-section');
      if (target) target.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(800);

    const darkScrolledImg = path.join(artifactsDir, 'seller_dashboard_v10_dark_mode_orders_and_inboxes.png');
    await client.captureScreenshot(darkScrolledImg);

    client.close();
  } catch (err) {
    console.error('Error during verification:', err);
  } finally {
    chromeProcess.kill();
    console.log('Terminated Chrome process.');
  }
}

run();
