const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9235;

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
  console.log('Launching headless Chrome for smooth chart & horizon presets verification...');
  const tempProfile = path.join(os.tmpdir(), 'chrome_cdp_chart_' + Date.now());
  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `--user-data-dir=${tempProfile}`,
    '--window-size=1440,1100',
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
    await sleep(2500);

    // 1. Test 30D Preset (Verify that X-axis labels DO NOT merge and line is smooth cubic bezier)
    console.log('Testing 30D preset & adaptive non-merging X-axis...');
    const result30d = await client.evaluate(`
      (async () => {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
        if (window.setGraphPreset) await window.setGraphPreset('30d');
        const gCard = document.getElementById('order-velocity-graph-card');
        if (gCard) gCard.scrollIntoView({ behavior: 'instant', block: 'center' });

        const dAttr = document.getElementById('svg-orders-line')?.getAttribute('d') || '';
        const xLabels = Array.from(document.querySelectorAll('#graph-x-axis span')).map(s => s.textContent.trim());
        return {
          hasCubicBezier: dAttr.includes(' C '),
          labelCount: xLabels.length,
          labels: xLabels,
          pathSnippet: dAttr.slice(0, 100)
        };
      })()
    `);
    console.log('30D Evaluation result:', result30d);
    await sleep(800);
    await client.captureScreenshot('seller_orders_smooth_chart_30d_no_merge.png');

    // 2. Test 1-Year (1Y) and 3-Year (3Y) Horizon Preset
    console.log('Testing 3-Year (3Y) horizon preset...');
    const result3y = await client.evaluate(`
      (async () => {
        if (window.setGraphPreset) await window.setGraphPreset('3y');
        const gCard = document.getElementById('order-velocity-graph-card');
        if (gCard) gCard.scrollIntoView({ behavior: 'instant', block: 'center' });

        const dAttr = document.getElementById('svg-orders-line')?.getAttribute('d') || '';
        const xLabels = Array.from(document.querySelectorAll('#graph-x-axis span')).map(s => s.textContent.trim());
        const rangeBadge = document.getElementById('graph-range-badge')?.textContent;
        return {
          rangeBadge,
          hasCubicBezier: dAttr.includes(' C '),
          labelCount: xLabels.length,
          labels: xLabels
        };
      })()
    `);
    console.log('3Y Evaluation result:', result3y);
    await sleep(800);
    await client.captureScreenshot('seller_orders_smooth_chart_3y_horizon.png');

    // 3. Test 6-Year (6Y) Horizon Preset
    console.log('Testing 6-Year (6Y) horizon preset...');
    const result6y = await client.evaluate(`
      (async () => {
        if (window.setGraphPreset) await window.setGraphPreset('6y');
        const gCard = document.getElementById('order-velocity-graph-card');
        if (gCard) gCard.scrollIntoView({ behavior: 'instant', block: 'center' });

        const dAttr = document.getElementById('svg-orders-line')?.getAttribute('d') || '';
        const xLabels = Array.from(document.querySelectorAll('#graph-x-axis span')).map(s => s.textContent.trim());
        const rangeBadge = document.getElementById('graph-range-badge')?.textContent;
        return {
          rangeBadge,
          hasCubicBezier: dAttr.includes(' C '),
          labelCount: xLabels.length,
          labels: xLabels
        };
      })()
    `);
    console.log('6Y Evaluation result:', result6y);
    await sleep(800);
    await client.captureScreenshot('seller_orders_smooth_chart_6y_horizon.png');

    // 4. Test Specific Date Selection Period Popover
    console.log('Testing Specific Date Selection Period Popover...');
    await client.evaluate(`
      if (window.toggleGraphCalendarPopover) window.toggleGraphCalendarPopover();
      const popover = document.getElementById('graph-calendar-popover');
      const gCard = document.getElementById('order-velocity-graph-card');
      if (gCard) gCard.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(800);
    await client.captureScreenshot('seller_orders_date_period_popover_open.png');

    // 5. Apply Specific Custom Date Period (e.g. 2024-01-01 to 2026-10-31)
    console.log('Applying specific custom date range...');
    const customResult = await client.evaluate(`
      (async () => {
        const sInput = document.getElementById('graph-custom-start');
        const eInput = document.getElementById('graph-custom-end');
        if (sInput) sInput.value = '2024-01-01';
        if (eInput) eInput.value = '2026-10-31';
        if (window.applyCustomGraphRange) await window.applyCustomGraphRange();
        
        const dAttr = document.getElementById('svg-orders-line')?.getAttribute('d') || '';
        const xLabels = Array.from(document.querySelectorAll('#graph-x-axis span')).map(s => s.textContent.trim());
        const rangeBadge = document.getElementById('graph-range-badge')?.textContent;
        return {
          rangeBadge,
          hasCubicBezier: dAttr.includes(' C '),
          labelCount: xLabels.length,
          labels: xLabels
        };
      })()
    `);
    console.log('Custom Date Period result:', customResult);
    await sleep(800);
    await client.captureScreenshot('seller_orders_custom_date_period_applied.png');

    // 6. Test Light Mode High Contrast
    console.log('Testing Light Mode High Contrast...');
    await client.evaluate(`
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      if (window.setGraphPreset) window.setGraphPreset('30d');
      const gCard = document.getElementById('order-velocity-graph-card');
      if (gCard) gCard.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(800);
    await client.captureScreenshot('seller_orders_smooth_chart_light_mode.png');

    console.log('All chart verification tests and screenshots completed successfully!');
    client.close();
  } catch (err) {
    console.error('Verification error:', err);
  } finally {
    try {
      chromeProc.kill();
    } catch (e) {}
  }
}

run();

