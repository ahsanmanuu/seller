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
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (res.exceptionDetails) {
      console.error('Eval error:', JSON.stringify(res.exceptionDetails));
    }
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
    '--window-size=1440,1150',
    '--no-sandbox',
    '--user-data-dir=C:\\Users\\MANUU\\AppData\\Local\\Temp\\chrome-dark-profile',
    'http://localhost:3000/seller'
  ]);

  console.log('Spawned Chrome for dark mode on port', port);
  await sleep(3500);

  try {
    const tabs = await getJson(`http://127.0.0.1:${port}/json/list`);
    const targetTab = tabs.find(t => t.url && t.url.includes('/seller')) || tabs[0];
    console.log('Selected target tab:', targetTab.title, targetTab.url);

    const client = new CdpClient(targetTab.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('DOM.enable');

    await sleep(2000);

    console.log('Setting Dark Mode directly and scrolling to cards...');
    await client.evaluate(`
      document.documentElement.classList.add('dark');
      localStorage.setItem('sellerhub_theme_mode', 'dark');
      if (window.fetchMembershipSilently) window.fetchMembershipSilently();
      if (window.fetchGoogleBusinessSilently) window.fetchGoogleBusinessSilently();
      const el = document.getElementById('seller-membership-card');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(1500);

    const darkCardsImg = path.join(artifactsDir, 'seller_dashboard_v11_membership_and_google_cards_dark.png');
    await client.captureScreenshot(darkCardsImg);

    client.close();
  } catch (err) {
    console.error('Error during dark mode capture:', err);
  } finally {
    chromeProcess.kill();
    console.log('Terminated Chrome process.');
  }
}

run();

