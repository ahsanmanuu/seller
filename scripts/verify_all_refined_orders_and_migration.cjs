const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9233;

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
  console.log('Launching headless Chrome for comprehensive seller orders & migration verification...');
  const tempProfile = path.join(require('os').tmpdir(), 'chrome_cdp_profile_' + Date.now());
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

    // 1. Dark Mode Master Orders Table & Filters Cockpit
    console.log('Verifying dark mode orders table & aligned filters...');
    await client.evaluate(`
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      const fc = document.getElementById('filter-search-input')?.closest('div.space-y-3');
      if (fc) fc.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await sleep(600);
    await client.captureScreenshot('seller_orders_refined_filters_dark.png');

    // 2. Open Sleek Redesigned Calendar Popover
    console.log('Testing sleek redesigned calendar popover...');
    await client.evaluate(`
      if (window.toggleCalendarPopover) window.toggleCalendarPopover();
      const popover = document.getElementById('orders-calendar-popover');
      if (popover) popover.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(600);
    await client.captureScreenshot('seller_orders_compact_calendar_popover.png');

    // Close calendar popover
    await client.evaluate(`
      const popover = document.getElementById('orders-calendar-popover');
      if (popover && !popover.classList.contains('hidden')) popover.classList.add('hidden');
    `);
    await sleep(300);

    // 3. Open Export & Download Dropdown Menu
    console.log('Testing Export & Download dropdown menu...');
    await client.evaluate(`
      if (window.toggleExportDropdown) window.toggleExportDropdown();
      const expBtn = document.getElementById('export-dropdown-btn');
      if (expBtn) expBtn.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(600);
    await client.captureScreenshot('seller_orders_export_menu_open.png');

    // Close export dropdown
    await client.evaluate(`
      const expMenu = document.getElementById('export-dropdown-menu');
      if (expMenu && !expMenu.classList.contains('hidden')) expMenu.classList.add('hidden');
    `);
    await sleep(300);

    // 4. Test Graph Card: Mini-Calendar & Sort Controls
    console.log('Testing order velocity graph mini-calendar & presets...');
    await client.evaluate(`
      if (window.setGraphPreset) window.setGraphPreset('14d');
      if (window.toggleGraphCalendarPopover) window.toggleGraphCalendarPopover();
      const gCard = document.getElementById('order-velocity-graph-card');
      if (gCard) gCard.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(600);
    await client.captureScreenshot('seller_orders_graph_mini_calendar_and_sort.png');

    // Close graph calendar
    await client.evaluate(`
      const gPop = document.getElementById('graph-mini-calendar-popover');
      if (gPop && !gPop.classList.contains('hidden')) gPop.classList.add('hidden');
    `);
    await sleep(300);

    // 5. Test Light Mode High Contrast Parity
    console.log('Testing light mode high contrast on seller orders...');
    await client.evaluate(`
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      window.scrollTo(0, 0);
    `);
    await sleep(600);
    await client.captureScreenshot('seller_orders_refined_light_mode.png');

    // 6. Test Migration Page 1: /seller/typography
    console.log('Testing migration to /seller/typography (checking master header & footer)...');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/typography' });
    await sleep(2500);
    await client.evaluate(`
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      window.scrollTo(0, 0);
    `);
    await sleep(600);
    await client.captureScreenshot('seller_migration_typography_master_header.png');

    // Scroll to footer on typography
    await client.evaluate(`
      const footer = document.querySelector('footer.seller-cockpit-footer');
      if (footer) footer.scrollIntoView({ behavior: 'instant', block: 'end' });
    `);
    await sleep(600);
    await client.captureScreenshot('seller_migration_typography_master_footer.png');

    // 7. Test Migration Page 2: /seller/themes
    console.log('Testing migration to /seller/themes (checking master header & footer)...');
    await client.send('Page.navigate', { url: 'http://localhost:3000/seller/themes' });
    await sleep(2500);
    await client.evaluate(`
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      window.scrollTo(0, 0);
    `);
    await sleep(600);
    await client.captureScreenshot('seller_migration_themes_master_header.png');

    // Scroll to footer on themes
    await client.evaluate(`
      const footer = document.querySelector('footer.seller-cockpit-footer');
      if (footer) footer.scrollIntoView({ behavior: 'instant', block: 'end' });
    `);
    await sleep(600);
    await client.captureScreenshot('seller_migration_themes_master_footer.png');

    console.log('All verification screenshots captured successfully!');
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
