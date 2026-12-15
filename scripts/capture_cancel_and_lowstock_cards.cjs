const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9268;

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
    this.ws = null;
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
  const tempProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-capture-cancel-'));
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tempProfile}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,960'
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

  console.log('--- 1. Capturing Orders Page: Cancelled Metrics Card & Low Stock Line Badges ---');
  await client.send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/orders' });
  await sleep(1500);

  // Capture top metric cards including Cancelled card
  const ordersMetricsBox = await client.send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.getElementById('metric-cancelled-card') || document.querySelector('.grid.grid-cols-1.sm\\\\:grid-cols-2');
      const r = el.getBoundingClientRect();
      return { x: 0, y: Math.max(0, r.y - 120), width: 1400, height: 420 };
    })()`,
    returnByValue: true
  });
  const clip1 = ordersMetricsBox.result.value;
  const shot1 = await client.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: clip1.x, y: clip1.y, width: clip1.width, height: clip1.height, scale: 1 }
  });
  fs.writeFileSync(path.join(artifactsDir, 'verified_orders_cancelled_metric_card.png'), Buffer.from(shot1.data, 'base64'));
  console.log('Saved verified_orders_cancelled_metric_card.png');

  // Trigger Cancel Order Modal
  console.log('--- 2. Triggering Cancel Order Modal Flow ---');
  await client.send('Runtime.evaluate', {
    expression: `window.openCancelOrderModal('ord_102');`
  });
  await sleep(600);

  const cancelModalBox = await client.send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.querySelector('#cancel-order-modal > div');
      const r = el.getBoundingClientRect();
      return { x: Math.max(0, r.x - 40), y: Math.max(0, r.y - 40), width: r.width + 80, height: r.height + 80 };
    })()`,
    returnByValue: true
  });
  const clip2 = cancelModalBox.result.value;
  const shot2 = await client.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: clip2.x, y: clip2.y, width: clip2.width, height: clip2.height, scale: 1 }
  });
  fs.writeFileSync(path.join(artifactsDir, 'verified_orders_cancel_modal_flow.png'), Buffer.from(shot2.data, 'base64'));
  console.log('Saved verified_orders_cancel_modal_flow.png');

  // Close cancel modal and check sort pill for zero outline & zero collision
  await client.send('Runtime.evaluate', { expression: `window.closeCancelOrderModal();` });
  await sleep(300);

  console.log('--- 3. Verifying Sort Pill Zero Outline & Zero S Collision ---');
  const sortPillBox = await client.send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.getElementById('table-sort-trigger-btn');
      const r = el.getBoundingClientRect();
      return { x: Math.max(0, r.x - 140), y: Math.max(0, r.y - 15), width: r.width + 160, height: r.height + 30 };
    })()`,
    returnByValue: true
  });
  const clipSort = sortPillBox.result.value;
  const shotSort = await client.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: clipSort.x, y: clipSort.y, width: clipSort.width, height: clipSort.height, scale: 1 }
  });
  fs.writeFileSync(path.join(artifactsDir, 'verified_sort_pill_no_collision.png'), Buffer.from(shotSort.data, 'base64'));
  console.log('Saved verified_sort_pill_no_collision.png');

  // Navigate to Catalog Page
  console.log('--- 4. Capturing Catalog Page: Critical Low Stock & Replenishment Radar ---');
  await client.send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/catalog' });
  await sleep(1500);

  const radarCardBox = await client.send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.getElementById('low-stock-radar-card');
      const r = el.getBoundingClientRect();
      return { x: Math.max(0, r.x - 20), y: Math.max(0, r.y - 20), width: r.width + 40, height: r.height + 40 };
    })()`,
    returnByValue: true
  });
  const clip3 = radarCardBox.result.value;
  const shot3 = await client.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: clip3.x, y: clip3.y, width: clip3.width, height: clip3.height, scale: 1 }
  });
  fs.writeFileSync(path.join(artifactsDir, 'verified_catalog_low_stock_radar_card.png'), Buffer.from(shot3.data, 'base64'));
  console.log('Saved verified_catalog_low_stock_radar_card.png');

  // Navigate to Dashboard Cockpit
  console.log('--- 5. Capturing Dashboard Cockpit: Cancelled Orders & Low Stock Cards ---');
  await client.send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
  await sleep(1500);

  const dashRiskBox = await client.send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.getElementById('dash-cancelled-card').parentElement;
      const r = el.getBoundingClientRect();
      return { x: Math.max(0, r.x - 20), y: Math.max(0, r.y - 50), width: r.width + 40, height: r.height + 80 };
    })()`,
    returnByValue: true
  });
  const clip4 = dashRiskBox.result.value;
  const shot4 = await client.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: clip4.x, y: clip4.y, width: clip4.width, height: clip4.height, scale: 1 }
  });
  fs.writeFileSync(path.join(artifactsDir, 'verified_dashboard_cancelled_and_lowstock_cards.png'), Buffer.from(shot4.data, 'base64'));
  console.log('Saved verified_dashboard_cancelled_and_lowstock_cards.png');

  client.close();
  chromeProcess.kill();
  console.log('All verification screenshots captured successfully!');
}

capture().catch(e => {
  console.error('Capture error:', e);
  process.exit(1);
});
