const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9256;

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

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-coords-'));
  const chromeProcess = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    '--headless=new',
    '--hide-scrollbars',
    '--window-size=1600,1200',
    '--disable-gpu'
  ]);

  try {
    for (let i = 0; i < 40; i++) {
      try {
        const v = await getJson(`http://localhost:${port}/json/version`);
        if (v) break;
      } catch (e) { await sleep(250); }
    }
    const tabs = await getJson(`http://localhost:${port}/json`);
    const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
    const ws = new WebSocket(pageTab.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    let id = 1;
    const send = (m, p = {}) => new Promise((resolve, reject) => {
      const mid = id++;
      const handler = event => {
        const resp = JSON.parse(event.data);
        if (resp.id === mid) {
          ws.removeEventListener('message', handler);
          if (resp.error) reject(resp.error);
          else resolve(resp.result);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id: mid, method: m, params: p }));
    });

    await send('Page.enable');
    await send('DOM.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: 'http://localhost:3000/seller/orders' });
    await sleep(2500);

    const info = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('table-sort-trigger-btn');
        const r = btn ? btn.getBoundingClientRect() : null;
        return {
          scrollX: window.scrollX,
          scrollY: window.scrollY,
          rect: r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null
        };
      })()`,
      returnByValue: true
    });
    console.log('INFO BEFORE SCROLL:', info.result.value);

    // Scroll element into view
    const scrolledInfo = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('table-sort-trigger-btn');
        btn.scrollIntoView({ block: 'center' });
        const r = btn.getBoundingClientRect();
        return {
          scrollX: window.scrollX,
          scrollY: window.scrollY,
          rect: { left: r.left, top: r.top, width: r.width, height: r.height }
        };
      })()`,
      returnByValue: true
    });
    console.log('INFO AFTER SCROLL:', scrolledInfo.result.value);

    ws.close();
  } finally {
    try { chromeProcess.kill('SIGTERM'); } catch (e) {}
  }
}
main().catch(console.error);

