const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9229',
  '--hide-scrollbars',
  '--window-size=1440,1200',
  'http://127.0.0.1:3000/registered-stores'
]);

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
  try {
    await wait(2000);
    const targets = await getJson('http://127.0.0.1:9229/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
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

      await send('Page.enable');
      await send('DOM.enable');

      await wait(1500);

      // Scroll card into view
      await send('Runtime.evaluate', {
        expression: `(() => {
          const card = document.getElementById('dir-card-store_artisan_01');
          if (card) card.scrollIntoView({ behavior: 'instant', block: 'center' });
        })()`
      });

      await wait(800);

      const cardRect = await send('Runtime.evaluate', {
        expression: `(() => {
          const card = document.getElementById('dir-card-store_artisan_01');
          if (!card) return null;
          const rect = card.getBoundingClientRect();
          return {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            scale: 1
          };
        })()`,
        returnByValue: true
      });

      console.log('Card Rect:', cardRect.result.value);

      if (cardRect.result.value) {
        const screenshot = await send('Page.captureScreenshot', {
          format: 'png',
          clip: cardRect.result.value
        });
        fs.writeFileSync(path.join(artifactDir, 'registered_stores_card_closeup.png'), Buffer.from(screenshot.data, 'base64'));
        console.log('Saved card closeup to artifact directory.');
      }

      // Also capture full directory view with upper controls
      await send('Runtime.evaluate', {
        expression: `window.scrollTo(0, 300);`
      });
      await wait(500);

      const dirScreenshot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(artifactDir, 'registered_stores_directory.png'), Buffer.from(dirScreenshot.data, 'base64'));
      console.log('Saved directory view to artifact directory.');

      ws.close();
      chromeProc.kill();
      process.exit(0);
    });
  } catch (err) {
    console.error(err);
    chromeProc.kill();
    process.exit(1);
  }
}

run();

