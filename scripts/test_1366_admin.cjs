const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function test1366() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9285',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(3000);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9285/json', res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => resolve(JSON.parse(raw)));
      }).on('error', reject);
    });

    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = msgId++;
        const handler = (event) => {
          const resp = JSON.parse(event.data);
          if (resp.id === curId) {
            ws.removeEventListener('message', handler);
            resolve(resp.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    await send('Page.enable');

    for (const w of [1280, 1366, 1440]) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: 768,
        deviceScaleFactor: 1,
        mobile: false
      });
      await delay(400);

      const check = await send('Runtime.evaluate', {
        expression: `(() => {
          const nav = document.querySelector('header nav');
          const adminBtn = document.querySelector('header nav a[href="/admin"]');
          const capsule = document.querySelector('.master-header-capsule');
          if (!adminBtn || !capsule) return { error: 'Not found' };

          const adminRect = adminBtn.getBoundingClientRect();
          const capsuleRect = capsule.getBoundingClientRect();

          return {
            windowWidth: ${w},
            capsuleRight: capsuleRect.right,
            adminLeft: adminRect.left,
            adminRight: adminRect.right,
            adminWidth: adminRect.width,
            adminVisible: adminRect.width > 0 && adminRect.right <= capsuleRect.right + 5,
            adminDisplay: window.getComputedStyle(adminBtn).display
          };
        })()`,
        returnByValue: true
      });
      console.log(`Width ${w}px:`, check.result.value);
    }

    ws.close();
  } finally {
    chrome.kill();
  }
}

test1366().catch(console.error);

