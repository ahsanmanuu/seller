const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9236;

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
  const tempProfile = path.join(os.tmpdir(), 'chrome_cdp_light_debug_' + Date.now());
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
        if (list && list.length > 0) { connected = true; break; }
      } catch (e) {}
    }

    const pageTarget = list.find(t => t.type === 'page');
    const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    console.log('Connected to Chrome CDP!');
    await sleep(2500);

    // Switch to Light Mode and inspect computed styles
    await client.evaluate(`
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('sellerhub_mode', 'light');
      localStorage.setItem('sellerhub_theme', 'light');
    `);
    await sleep(500);

    // Scroll to the table-sort-select area
    await client.evaluate(`
      const sel = document.getElementById('table-sort-select');
      if (sel) sel.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(500);
    await client.captureScreenshot('debug_light_mode_table_sort.png');

    // Get computed styles of selects and buttons
    const styles = await client.evaluate(`
      (() => {
        const sel = document.getElementById('table-sort-select');
        const opt = sel ? sel.querySelector('option') : null;
        const btnToday = document.getElementById('preset-today');
        const btnExport = document.getElementById('btn-export-reports-menu');
        const btnGraphCal = document.getElementById('btn-graph-calendar');
        const fRegion = document.getElementById('filter-region-select');

        function getCs(el) {
          if (!el) return null;
          const s = window.getComputedStyle(el);
          return {
            bg: s.backgroundColor,
            color: s.color,
            border: s.border,
            borderColor: s.borderColor
          };
        }

        return {
          tableSortSelect: getCs(sel),
          tableSortOption: getCs(opt),
          btnToday: getCs(btnToday),
          btnExport: getCs(btnExport),
          btnGraphCal: getCs(btnGraphCal),
          filterRegionSelect: getCs(fRegion)
        };
      })()
    `);
    console.log('Computed styles in Light Mode:', JSON.stringify(styles, null, 2));

    client.close();
  } catch (e) {
    console.error('Error:', e);
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

run();

