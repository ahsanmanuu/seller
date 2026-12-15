const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9238;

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
  close() { if (this.ws) this.ws.close(); }
}

async function run() {
  const tempProfile = path.join(os.tmpdir(), 'chrome_cdp_verify_light_' + Date.now());
  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `--user-data-dir=${tempProfile}`,
    '--window-size=1440,1080',
    'http://localhost:3000/seller'
  ]);

  try {
    let list = null;
    for (let i = 0; i < 20; i++) {
      await sleep(400);
      try {
        list = await getJson(`http://127.0.0.1:${port}/json/list`);
        if (list && list.length > 0) break;
      } catch (e) {}
    }
    const pageTarget = list.find(t => t.type === 'page');
    const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    console.log('--- 1. Set Light Mode on /seller ---');
    await sleep(2000);
    await client.evaluate(`
      window.toggleDarkMode();
      // Ensure light mode is active
      if (document.documentElement.classList.contains('dark')) {
        window.toggleDarkMode();
      }
    `);
    await sleep(800);
    await client.captureScreenshot('verified_seller_dashboard_light_mode.png');

    // Verify localStorage theme keys
    const keys = await client.evaluate(`({
      sellerhub_mode: localStorage.getItem('sellerhub_mode'),
      sellerhub_theme: localStorage.getItem('sellerhub_theme'),
      theme: localStorage.getItem('theme'),
      isLight: document.documentElement.classList.contains('light'),
      isDark: document.documentElement.classList.contains('dark')
    })`);
    console.log('Saved theme keys on dashboard:', keys);

    console.log('--- 2. Navigate to /seller/orders and verify theme persistence & header reflection ---');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/orders' });
    await sleep(2500);

    const ordersThemeState = await client.evaluate(`({
      isLight: document.documentElement.classList.contains('light'),
      isDark: document.documentElement.classList.contains('dark'),
      hasMasterHeader: !!document.querySelector('.master-header-capsule'),
      visitStoreBtnText: document.getElementById('header-visit-store-btn') ? document.getElementById('header-visit-store-btn').innerText.trim() : null,
      hasSeasonalBtn: !!document.getElementById('seasonal-alert-header-btn'),
      hasFestivalBtn: !!document.getElementById('festival-alert-header-btn'),
      hasLangBtn: !!document.getElementById('lang-btn'),
      hasModeToggle: !!document.getElementById('mode-toggle-btn'),
      modeIconText: document.getElementById('mode-icon') ? document.getElementById('mode-icon').innerText.trim() : null
    })`);
    console.log('Orders page theme and header state:', ordersThemeState);

    await client.captureScreenshot('verified_seller_orders_light_mode_header.png');

    console.log('--- 3. Inspect Table Sort Select & Dropdown Visibility ---');
    // Scroll to the table-sort-select element
    await client.evaluate(`
      const sel = document.getElementById('table-sort-select');
      if (sel) {
        sel.scrollIntoView({ behavior: 'instant', block: 'center' });
        sel.focus();
      }
    `);
    await sleep(500);
    await client.captureScreenshot('verified_seller_orders_table_sort_select.png');

    const selectStyles = await client.evaluate(`
      (() => {
        const sel = document.getElementById('table-sort-select');
        const opt = sel ? sel.querySelector('option[value="customer_asc"]') : null;
        const sSel = window.getComputedStyle(sel);
        const sOpt = opt ? window.getComputedStyle(opt) : null;
        return {
          selectBg: sSel.backgroundColor,
          selectColor: sSel.color,
          selectBorder: sSel.border,
          optionBg: sOpt ? sOpt.backgroundColor : null,
          optionColor: sOpt ? sOpt.color : null,
          optionText: opt ? opt.innerText : null
        };
      })()
    `);
    console.log('Computed styles of table sort select in light mode:', selectStyles);

    console.log('--- 4. Open Export Dropdown Menu in Light Mode ---');
    await client.evaluate(`
      window.toggleExportDropdown();
    `);
    await sleep(400);
    await client.captureScreenshot('verified_seller_orders_export_menu_light_mode.png');

    console.log('--- 5. Navigate to /seller/typography and verify theme & buttons ---');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/typography' });
    await sleep(2500);
    await client.captureScreenshot('verified_seller_typography_light_mode.png');

    console.log('--- 6. Navigate to /seller/themes and verify theme & filter pills ---');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/themes' });
    await sleep(2500);
    await client.captureScreenshot('verified_seller_themes_light_mode.png');

    console.log('Verification finished successfully!');
    client.close();
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

run();

