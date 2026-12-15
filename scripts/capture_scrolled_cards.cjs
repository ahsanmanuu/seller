const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9269;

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
  close() {
    if (this.ws) this.ws.close();
  }
}

async function capture() {
  const tempProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-capture-scroll-'));
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tempProfile}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,1080'
  ]);

  let versionInfo = null;
  for (let i = 0; i < 30; i++) {
    try {
      versionInfo = await getJson(`http://127.0.0.1:${port}/json/version`);
      if (versionInfo) break;
    } catch (e) {
      await sleep(200);
    }
  }

  if (!versionInfo) throw new Error('Chrome failed to start');

  const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.send('Page.enable');
  await client.send('DOM.enable');

  // 1. Sort Pill Close-up with scrolling
  console.log('--- 1. Capturing Sort Pill Close-up in Orders ---');
  await client.send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/orders' });
  await sleep(1500);

  await client.send('Runtime.evaluate', {
    expression: `document.getElementById('table-sort-trigger-btn').scrollIntoView({ behavior: 'instant', block: 'center' });`
  });
  await sleep(400);

  const sortPillBox = await client.send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.getElementById('table-sort-trigger-btn');
      const r = el.getBoundingClientRect();
      return { x: Math.max(0, r.x - 180), y: Math.max(0, r.y - 12), width: r.width + 200, height: r.height + 24 };
    })()`,
    returnByValue: true
  });
  const clipSort = sortPillBox.result.value;
  const shotSort = await client.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: clipSort.x, y: clipSort.y, width: clipSort.width, height: clipSort.height, scale: 1 }
  });
  fs.writeFileSync(path.join(artifactsDir, 'verified_sort_pill_no_collision.png'), Buffer.from(shotSort.data, 'base64'));
  console.log('Saved verified_sort_pill_no_collision.png (scrolled)');

  // 2. Dashboard Section 3.5 Cancelled & Low Stock cards
  console.log('--- 2. Capturing Dashboard Cancelled & Low Stock Cards ---');
  await client.send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
  await sleep(1500);

  await client.send('Runtime.evaluate', {
    expression: `document.getElementById('dash-cancelled-card').scrollIntoView({ behavior: 'instant', block: 'center' });`
  });
  await sleep(400);

  const dashRiskBox = await client.send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.getElementById('dash-cancelled-card').parentElement;
      const r = el.getBoundingClientRect();
      return { x: Math.max(0, r.x - 20), y: Math.max(0, r.y - 30), width: r.width + 40, height: r.height + 60 };
    })()`,
    returnByValue: true
  });
  const clip4 = dashRiskBox.result.value;
  const shot4 = await client.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: clip4.x, y: clip4.y, width: clip4.width, height: clip4.height, scale: 1 }
  });
  fs.writeFileSync(path.join(artifactsDir, 'verified_dashboard_cancelled_and_lowstock_cards.png'), Buffer.from(shot4.data, 'base64'));
  console.log('Saved verified_dashboard_cancelled_and_lowstock_cards.png (scrolled)');

  client.close();
  chromeProcess.kill();
  console.log('Finished capturing scrolled views!');
}

capture().catch(e => {
  console.error('Capture error:', e);
  process.exit(1);
});

