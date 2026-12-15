const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const brainDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87\\';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9225',
  '--hide-scrollbars',
  '--window-size=1440,1100',
  'http://127.0.0.1:3000/registered-stores'
]);

function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  try {
    await wait(2000);
    const targets = await getJson('http://127.0.0.1:9225/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No target page found');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    ws.addEventListener('open', async () => {
      let id = 1;
      function send(method, params = {}) {
        return new Promise(resolve => {
          const curId = id++;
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

      async function evaluate(expression) {
        const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        return res && res.result ? res.result.value : (res ? res.value : null);
      }

      await send('Page.enable');
      await send('DOM.enable');

      await wait(1500);

      // Get clip rectangle of the first card
      const rect = await evaluate(`(() => {
        const card = document.querySelector('[id^="dir-card-"]');
        if (!card) return null;
        const r = card.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      })()`);

      if (rect) {
        const clipScreenshot = await send('Page.captureScreenshot', {
          format: 'png',
          clip: {
            x: rect.x - 10,
            y: rect.y - 10,
            width: rect.width + 20,
            height: rect.height + 20,
            scale: 1
          }
        });
        fs.writeFileSync(path.join(brainDir, 'registered_stores_card_closeup.png'), Buffer.from(clipScreenshot.data, 'base64'));
        console.log('Saved registered_stores_card_closeup.png');
      }

      ws.close();
      chromeProc.kill();
      process.exit(0);
    });
  } catch (err) {
    console.error('Closeup failed:', err);
    chromeProc.kill();
    process.exit(1);
  }
}

run();

