const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9271;
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = ''; res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function debugRects() {
  const tempProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-debug-rects-'));
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tempProfile}`,
    '--disable-gpu',
    '--window-size=1440,1080'
  ]);

  await sleep(1500);
  const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
  const wsUrl = targets[0].webSocketDebuggerUrl;
  const ws = new WebSocket(wsUrl);

  await new Promise(r => ws.onopen = r);

  let id = 1;
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = id++;
      const handler = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id === msgId) {
          ws.removeEventListener('message', handler);
          resolve(msg.result);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/orders' });
  await sleep(1500);

  const rectOrders = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = document.getElementById('table-sort-trigger-btn');
      return btn ? btn.getBoundingClientRect() : 'NOT FOUND';
    })()`,
    returnByValue: true
  });
  console.log('table-sort-trigger-btn rect:', rectOrders.result.value);

  await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
  await sleep(1500);

  const rectDash = await send('Runtime.evaluate', {
    expression: `(() => {
      const card = document.getElementById('dash-cancelled-card');
      return card ? card.getBoundingClientRect() : 'NOT FOUND';
    })()`,
    returnByValue: true
  });
  console.log('dash-cancelled-card rect:', rectDash.result.value);

  ws.close();
  chromeProcess.kill();
}

debugRects().catch(console.error);

