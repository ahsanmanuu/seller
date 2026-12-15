const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ARTIFACT_DIR = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function findChrome() {
  const paths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const p of paths) {
    if (fs.existsSync(p)) return p;
  }
  return 'chrome';
}

async function debugLightMode() {
  const chromePath = findChrome();
  const remoteDebuggingPort = 9243;

  const chromeProc = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${remoteDebuggingPort}`,
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1600,1100'
  ]);

  await sleep(2000);

  try {
    const listData = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${remoteDebuggingPort}/json`, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => resolve(JSON.parse(body)));
      }).on('error', reject);
    });

    const target = listData.find(t => t.type === 'page') || listData[0];
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    let msgId = 1;
    const pending = new Map();

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      }
    };

    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = rej;
    });

    function sendCommand(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCommand('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      return res.result ? res.result.value : null;
    }

    async function captureScreenshot(filename) {
      const res = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const buffer = Buffer.from(res.data, 'base64');
      const filepath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(filepath, buffer);
      console.log('Saved screenshot:', filepath);
    }

    await sendCommand('Page.enable');
    await sendCommand('Page.navigate', { url: 'http://localhost:3000/seller' });
    await sleep(2500);

    // Switch to Light Mode
    await evaluate(`
      document.documentElement.classList.remove('dark');
      localStorage.setItem('sellerhub_mode', 'light');
    `);
    await sleep(800);

    // Capture screenshot of light mode
    await captureScreenshot('seller_dashboard_v10_light_mode_current.png');

    // Also check what styles exist on header and cards in light mode
    const elementsReport = await evaluate(`
      (function() {
        const header = document.querySelector('header');
        const searchBar = document.querySelector('header input') || document.querySelector('input[placeholder*=\"Search\"]');
        const kpiCard = document.querySelector('.bg-gradient-to-br');
        const cardVal = document.getElementById('kpi-today-sales-val');
        const signalCard = document.querySelector('#network-signal-card') || document.querySelector('[class*=\"SIGNAL\"]') || document.querySelector('header .bg-[#0c101d]');

        return {
          headerBg: header ? getComputedStyle(header).backgroundColor : '',
          headerColor: header ? getComputedStyle(header).color : '',
          searchBg: searchBar ? getComputedStyle(searchBar).backgroundColor : '',
          searchColor: searchBar ? getComputedStyle(searchBar).color : '',
          cardValColor: cardVal ? getComputedStyle(cardVal).color : '',
          kpiCardBg: kpiCard ? getComputedStyle(kpiCard).backgroundColor : '',
          bodyBg: getComputedStyle(document.body).backgroundColor
        };
      })()
    `);
    console.log('Elements report in light mode:', elementsReport);

    ws.close();
  } finally {
    chromeProc.kill();
  }
}

debugLightMode().catch(e => {
  console.error(e);
  process.exit(1);
});

