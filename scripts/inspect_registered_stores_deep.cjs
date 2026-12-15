const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9274;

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
  }
  close() {
    try { this.ws.close(); } catch(e) {}
  }
}

(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-deep-'));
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

    // Track network failures
    const failedRequests = [];
    client.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Network.loadingFailed') {
        failedRequests.push({ url: msg.params.requestId, errorText: msg.params.errorText });
      }
      if (msg.method === 'Network.responseReceived') {
        const r = msg.params.response;
        if (r.status >= 400) {
          failedRequests.push({ url: r.url, status: r.status, statusText: r.statusText });
        }
      }
    });

    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Network.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false
    });

    console.log('Navigating to http://localhost:3000/registered-stores ...');
    await client.send('Page.navigate', { url: 'http://localhost:3000/registered-stores' });
    await sleep(3500);

    const issues = await client.evaluate(`(() => {
      const res = {
        failedRequestsCount: 0,
        zeroHeightElements: [],
        collapsingElements: [],
        overflowElements: [],
        brokenImages: [],
        modalsInfo: []
      };

      // Check all images
      document.querySelectorAll('img').forEach(img => {
        if (!img.complete || img.naturalWidth === 0) {
          res.brokenImages.push({ src: img.src, alt: img.alt });
        }
      });

      // Check major containers
      const ids = ['stores-directory-grid', 'dynamic-category-pills', 'trending-tabs-container', 'category-popup-modal'];
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) {
          res.zeroHeightElements.push({ id, reason: 'NOT_FOUND' });
        } else {
          const rect = el.getBoundingClientRect();
          const computed = window.getComputedStyle(el);
          if (rect.height === 0 && computed.display !== 'none') {
            res.zeroHeightElements.push({ id, rect, display: computed.display });
          }
        }
      });

      // Check all store cards
      const cards = document.querySelectorAll('[id^=\"dir-card-\"]');
      cards.forEach(card => {
        const rect = card.getBoundingClientRect();
        if (rect.height < 50 || rect.width < 50) {
          res.collapsingElements.push({ id: card.id, rect });
        }
        // Check if contents overflow card
        if (card.scrollHeight > card.clientHeight + 5) {
          res.overflowElements.push({ id: card.id, scrollH: card.scrollHeight, clientH: card.clientHeight });
        }
      });

      // Check modals
      document.querySelectorAll('[id$=\"-modal\"]').forEach(m => {
        res.modalsInfo.push({ id: m.id, isHidden: m.classList.contains('hidden'), display: window.getComputedStyle(m).display });
      });

      return res;
    })()`);

    console.log('Deep Inspection Issues:', JSON.stringify(issues, null, 2));
    console.log('Failed HTTP requests:', JSON.stringify(failedRequests, null, 2));

    client.close();
  } finally {
    chromeProcess.kill();
  }
})();

