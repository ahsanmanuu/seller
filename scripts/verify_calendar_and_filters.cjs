const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9232;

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
  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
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

    // 1. Dark Mode Master Orders Table View (scroll to filter bar & table)
    await client.evaluate(`
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      if (window.switchViewMode) window.switchViewMode('table');
      const fc = document.getElementById('filter-search-input')?.closest('div.space-y-3');
      if (fc) fc.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await sleep(1000);
    await client.captureScreenshot('seller_orders_advanced_filters_table_dark.png');

    // 2. Filter by Region = WEST (scroll to table view showing filtered items)
    await client.evaluate(`
      const sel = document.getElementById('filter-region-select');
      if (sel) {
        sel.value = 'WEST';
        window.handleFilterChange('filter-region', 'WEST');
      }
      const tv = document.getElementById('orders-table-view');
      if (tv) tv.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await sleep(1200);
    await client.captureScreenshot('seller_orders_filter_region_west.png');

    // 3. Multi-Column Sorting by Amount Descending
    await client.evaluate(`
      if (window.toggleHeaderSort) {
        window.toggleHeaderSort('amount');
      }
      const tv = document.getElementById('orders-table-view');
      if (tv) tv.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await sleep(1000);
    await client.captureScreenshot('seller_orders_table_sorted_by_amount_desc.png');

    // 4. Switch to Calendar Timeline View (Dark Mode) - Scroll directly to calendar grid
    await client.evaluate(`
      if (window.clearAllFilters) window.clearAllFilters();
      if (window.switchViewMode) window.switchViewMode('calendar');
      const cal = document.getElementById('orders-calendar-view');
      if (cal) cal.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await sleep(1500);
    await client.captureScreenshot('seller_orders_calendar_view_dark.png');

    // 5. Select Calendar Date (Peak October 31, 2026)
    await client.evaluate(`
      if (window.selectCalendarDate) window.selectCalendarDate('2026-10-31');
      const cal = document.getElementById('orders-calendar-view');
      if (cal) cal.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await sleep(1200);
    await client.captureScreenshot('seller_orders_calendar_date_selected.png');

    // 6. Calendar Timeline View (Light Mode)
    await client.evaluate(`
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      const cal = document.getElementById('orders-calendar-view');
      if (cal) cal.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await sleep(1000);
    await client.captureScreenshot('seller_orders_calendar_light_mode.png');

    // 7. Table View Light Mode
    await client.evaluate(`
      if (window.switchViewMode) window.switchViewMode('table');
      const fc = document.getElementById('filter-search-input')?.closest('div.space-y-3');
      if (fc) fc.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await sleep(1000);
    await client.captureScreenshot('seller_orders_table_light_mode.png');

    // 8. Open Order Quick View Drawer (in Dark mode)
    await client.evaluate(`
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      if (window.openOrderDrawer) {
        window.openOrderDrawer('ord_101');
      }
    `);
    await sleep(1000);
    await client.captureScreenshot('seller_orders_quick_view_drawer.png');

    client.close();
    console.log('All Calendar & Advanced Filters screenshots captured successfully!');
  } finally {
    chromeProc.kill();
  }
}

run().catch(console.error);
