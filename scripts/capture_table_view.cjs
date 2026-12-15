const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9230;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  const chrome = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-first-run',
    '--disable-gpu',
    '--window-size=1440,1100',
    'http://localhost:3000/seller/orders'
  ]);

  await sleep(1500);
  const list = await getJson(`http://127.0.0.1:${port}/json/list`);
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);

  ws.onopen = async () => {
    ws.send(JSON.stringify({ id: 1, method: 'Page.enable' }));
    ws.send(JSON.stringify({ id: 2, method: 'Runtime.enable' }));
    await sleep(1000);

    // Scroll to the table section
    ws.send(JSON.stringify({
      id: 3,
      method: 'Runtime.evaluate',
      params: { expression: 'window.scrollTo(0, 780);' }
    }));
    await sleep(800);

    ws.send(JSON.stringify({ id: 4, method: 'Page.captureScreenshot', params: { format: 'png' } }));
  };

  ws.onmessage = (msg) => {
    const res = JSON.parse(msg.data);
    if (res.id === 4) {
      const buffer = Buffer.from(res.result.data, 'base64');
      fs.writeFileSync(path.join(artifactsDir, 'seller_orders_ledger_table_dark.png'), buffer);
      console.log('Saved seller_orders_ledger_table_dark.png');
      chrome.kill();
      process.exit(0);
    }
  };
}

run().catch(console.error);

