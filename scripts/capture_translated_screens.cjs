const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const brainDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87\\';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9222',
  '--hide-scrollbars',
  'http://127.0.0.1:3000/'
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
  await wait(2000);
  const targets = await getJson('http://127.0.0.1:9222/json/list');
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  const wsEndpoint = pageTarget.webSocketDebuggerUrl;

  const ws = new WebSocket(wsEndpoint);

  ws.addEventListener('open', async () => {
    let id = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = id++;
        const handler = (event) => {
          const resp = JSON.parse(event.data);
          if (resp.id === curId) {
            ws.removeEventListener('message', handler);
            resolve(resp);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    const testRuns = [
      {
        lang: 'ml',
        name: 'landing_malayalam_desktop.png',
        url: 'http://127.0.0.1:3000/',
        width: 1440,
        height: 1080,
        mobile: false
      },
      {
        lang: 'ml',
        name: 'landing_malayalam_live_stores.png',
        url: 'http://127.0.0.1:3000/',
        width: 1440,
        height: 1080,
        mobile: false,
        openModal: 'window.openLiveStoresModal()'
      },
      {
        lang: 'fr',
        name: 'landing_french_desktop.png',
        url: 'http://127.0.0.1:3000/',
        width: 1440,
        height: 1080,
        mobile: false
      },
      {
        lang: 'ml',
        name: 'landing_malayalam_mobile.png',
        url: 'http://127.0.0.1:3000/',
        width: 390,
        height: 844,
        scale: 2,
        mobile: true
      }
    ];

    for (const t of testRuns) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: t.width,
        height: t.height,
        deviceScaleFactor: t.scale || 1,
        mobile: t.mobile
      });

      await send('Page.navigate', { url: t.url });
      await wait(1500);

      // Trigger language translation
      await send('Runtime.evaluate', {
        expression: `window.setPlatformLanguage('${t.lang}')`
      });
      await wait(1800); // Wait for DOM translations and batch API

      if (t.openModal) {
        await send('Runtime.evaluate', { expression: t.openModal });
        await wait(600);
      }

      const shot = await send('Page.captureScreenshot', { format: 'png' });
      if (shot.result && shot.result.data) {
        fs.writeFileSync(brainDir + t.name, Buffer.from(shot.result.data, 'base64'));
        console.log(`Saved ${t.name}`);
      }
    }

    ws.close();
    chromeProc.kill();
    process.exit(0);
  });
}

run().catch(err => {
  console.error(err);
  chromeProc.kill();
  process.exit(1);
});
