const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9237;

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
  close() { if (this.ws) this.ws.close(); }
}

async function inspectPage(url) {
  const tempProfile = path.join(os.tmpdir(), 'chrome_cdp_audit_' + Date.now());
  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `--user-data-dir=${tempProfile}`,
    '--window-size=1440,900',
    url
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

    await sleep(1500);

    // Switch to light mode
    await client.evaluate(`
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('sellerhub_mode', 'light');
      localStorage.setItem('sellerhub_theme', 'light');
      localStorage.setItem('theme', 'light');
      if (window.refreshThemeUI) window.refreshThemeUI();
    `);
    await sleep(800);

    const issues = await client.evaluate(`
      (() => {
        const results = [];
        const buttons = document.querySelectorAll('button, a[role="button"], select');
        buttons.forEach(b => {
          const s = window.getComputedStyle(b);
          const bg = s.backgroundColor;
          const color = s.color;
          const text = (b.innerText || b.value || '').trim().replace(/\\s+/g, ' ').slice(0, 40);
          const id = b.id || b.getAttribute('class') || b.tagName;

          // Parse RGB
          const matchBg = bg.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d\\.]+))?/);
          const matchCol = color.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);

          if (matchBg && matchCol) {
            const r1 = Number(matchBg[1]), g1 = Number(matchBg[2]), b1 = Number(matchBg[3]);
            const a1 = matchBg[4] !== undefined ? Number(matchBg[4]) : 1;
            const r2 = Number(matchCol[1]), g2 = Number(matchCol[2]), b2 = Number(matchCol[3]);

            if (a1 > 0.1) {
              const lumBg = (r1 * 0.299 + g1 * 0.587 + b1 * 0.114);
              const lumCol = (r2 * 0.299 + g2 * 0.587 + b2 * 0.114);
              
              // Dark background in light mode
              if (lumBg < 90) {
                // If text is also dark, contrast is terrible (< 60 difference)
                const contrast = Math.abs(lumBg - lumCol);
                results.push({
                  type: 'DARK_BG_IN_LIGHT',
                  id,
                  text,
                  bg,
                  color,
                  lumBg: Math.round(lumBg),
                  lumCol: Math.round(lumCol),
                  contrast: Math.round(contrast)
                });
              } else if (Math.abs(lumBg - lumCol) < 50) {
                // Low contrast
                results.push({
                  type: 'LOW_CONTRAST',
                  id,
                  text,
                  bg,
                  color,
                  contrast: Math.round(Math.abs(lumBg - lumCol))
                });
              }
            }
          }
        });
        return results;
      })()
    `);

    console.log(`\n--- Issues on ${url} in Light Mode (Total: ${issues.length}) ---`);
    issues.forEach(iss => {
      console.log(`[${iss.type}] "${iss.text}" (id: ${iss.id}) -> bg: ${iss.bg}, color: ${iss.color}, contrast: ${iss.contrast}`);
    });

    client.close();
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

async function main() {
  await inspectPage('http://localhost:3000/seller');
  await inspectPage('http://localhost:3000/seller/orders');
  await inspectPage('http://localhost:3000/seller/typography');
  await inspectPage('http://localhost:3000/seller/themes');
}

main();

