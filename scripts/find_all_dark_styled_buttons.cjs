const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9237;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(new Error('Parse error: ' + data.slice(0, 100))); }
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

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  const tempProfile = path.join(os.tmpdir(), 'chrome_cdp_buttons_' + Date.now());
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
    await sleep(2000);

    // Switch to Light Mode
    await client.evaluate(`
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    `);
    await sleep(500);

    // Find all buttons that have dark backgrounds in light mode
    const badButtons = await client.evaluate(`
      (() => {
        const buttons = Array.from(document.querySelectorAll('button, a[role="button"], select'));
        const issues = [];
        buttons.forEach(b => {
          const s = window.getComputedStyle(b);
          const bg = s.backgroundColor;
          const color = s.color;

          // Parse RGB
          const bgMatch = bg.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
          if (bgMatch) {
            const r = parseInt(bgMatch[1], 10);
            const g = parseInt(bgMatch[2], 10);
            const bl = parseInt(bgMatch[3], 10);
            const luminance = 0.299 * r + 0.587 * g + 0.114 * bl;

            // If background is very dark (luminance < 60) and it's not an intentional primary CTA
            const text = (b.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40);
            const id = b.id || b.getAttribute('class') || '';
            
            // Check if text color has low contrast with bg
            const colorMatch = color.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
            let textLum = 255;
            if (colorMatch) {
              textLum = 0.299 * parseInt(colorMatch[1]) + 0.587 * parseInt(colorMatch[2]) + 0.114 * parseInt(colorMatch[3]);
            }
            const contrastDiff = Math.abs(luminance - textLum);

            if (luminance < 60 && !b.classList.contains('bg-emerald-500') && !b.classList.contains('bg-indigo-600') && !b.classList.contains('bg-primary')) {
              issues.push({ text, id: b.id, bg, color, luminance, textLum, contrastDiff, outerHTML: b.outerHTML.slice(0, 150) });
            } else if (contrastDiff < 80) {
              issues.push({ text, id: b.id, bg, color, luminance, textLum, contrastDiff, reason: 'Low Contrast', outerHTML: b.outerHTML.slice(0, 150) });
            }
          }
        });
        return issues;
      })()
    `);

    console.log('Dark/Low Contrast Buttons in Light Mode on /seller/orders:');
    console.log(JSON.stringify(badButtons, null, 2));

    client.close();
  } catch (e) {
    console.error('Error:', e);
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

run();

