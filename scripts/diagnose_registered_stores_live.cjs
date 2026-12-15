const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9273;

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
          if (msg.error) cb.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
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
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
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
    try { this.ws.close(); } catch(e) {}
  }
}

(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-regstores-'));
  const chromeProcess = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check'
  ]);

  try {
    let connected = false;
    for (let i = 0; i < 30; i++) {
      await sleep(250);
      try {
        const ver = await getJson(`http://localhost:${port}/json/version`);
        if (ver) { connected = true; break; }
      } catch(e) {}
    }
    if (!connected) throw new Error('Could not connect to Chrome');

    const tabs = await getJson(`http://localhost:${port}/json`);
    const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
    const client = new CdpClient(pageTab.webSocketDebuggerUrl);
    await client.connect();

    // Listen for console and exceptions
    const consoleLogs = [];
    client.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        consoleLogs.push({ type: msg.params.type, args: msg.params.args.map(a => a.value || a.description) });
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        consoleLogs.push({ type: 'EXCEPTION', text: msg.params.exceptionDetails.text, exception: msg.params.exceptionDetails.exception?.description });
      }
    });

    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1200,
      deviceScaleFactor: 2,
      mobile: false
    });

    console.log('Navigating to http://localhost:3000/registered-stores ...');
    await client.send('Page.navigate', { url: 'http://localhost:3000/registered-stores' });
    await sleep(3000);

    console.log('Console logs during load:', JSON.stringify(consoleLogs, null, 2));

    // Inspect DOM state of the page
    const pageInspection = await client.evaluate(`(() => {
      const storeCards = document.querySelectorAll('[id^=\"dir-card-\"]');
      const storeContainer = document.getElementById('stores-grid-container') || document.querySelector('.grid');
      const hero = document.querySelector('section');
      const footer = document.querySelector('footer');
      
      const cardsInfo = Array.from(storeCards).map(card => {
        const rect = card.getBoundingClientRect();
        const computed = window.getComputedStyle(card);
        const nameEl = card.querySelector('h3') || card.querySelector('h2');
        return {
          id: card.id,
          name: nameEl ? nameEl.innerText : 'Unknown',
          width: rect.width,
          height: rect.height,
          top: rect.top,
          display: computed.display,
          visibility: computed.visibility,
          opacity: computed.opacity,
          hasChildren: card.children.length
        };
      });

      return {
        totalCards: storeCards.length,
        storeContainerExists: !!storeContainer,
        cardsInfo,
        bodyHeight: document.body.scrollHeight,
        docTitle: document.title,
        scriptsLoaded: {
          platformTheme: typeof window.toggleDarkMode === 'function',
          storesCatalog: typeof STORES_CATALOG !== 'undefined' ? STORES_CATALOG.length : 0,
          renderFunction: typeof renderStoresDirectory === 'function'
        }
      };
    })()`);

    console.log('Page Inspection Result:', JSON.stringify(pageInspection, null, 2));

    await client.screenshot(path.join(artifactsDir, 'registered_stores_diagnosis_top.png'), {
      x: 0, y: 0, width: 1440, height: 1200, scale: 2
    });

    await client.screenshot(path.join(artifactsDir, 'registered_stores_diagnosis_full.png'));

    client.close();
  } finally {
    chromeProcess.kill();
  }
})();

