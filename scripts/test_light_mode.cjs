const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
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
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9254',
    '--hide-scrollbars',
    '--window-size=1600,1200',
    'about:blank'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9254/json/list');
    const pageTarget = targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let id = 1;
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const msgId = id++;
        const handler = (evt) => {
          const res = JSON.parse(evt.data);
          if (res.id === msgId) {
            ws.removeEventListener('message', handler);
            if (res.error) reject(res.error);
            else resolve(res.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('DOM.enable');

    console.log('Navigating to http://127.0.0.1:3000/seller ...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
    await wait(2500);

    // Call window.toggleDarkMode()
    console.log('Toggling dark mode...');
    const res = await send('Runtime.evaluate', {
      expression: `
        window.toggleDarkMode();
        ({
          isDark: document.documentElement.classList.contains('dark'),
          hasToggleFunc: typeof window.toggleDarkMode === 'function',
          bodyBg: window.getComputedStyle(document.body).backgroundColor,
          bodyColor: window.getComputedStyle(document.body).color
        })
      `,
      returnByValue: true
    });
    console.log('Toggle evaluation result:', res.result.value);

    await wait(1000);
    const snap = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(artifactDir, 'seller_dashboard_current_light_mode_raw.png');
    fs.writeFileSync(file, Buffer.from(snap.data, 'base64'));
    console.log('Saved screenshot to:', file);

    ws.close();
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

run().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});

