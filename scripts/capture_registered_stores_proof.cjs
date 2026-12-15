const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => resolve(JSON.parse(raw)));
    }).on('error', reject);
  });
}

async function captureProof() {
  console.log('Spawning Chrome headless on port 9235...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9235',
    '--hide-scrollbars',
    '--window-size=1440,1200',
    'http://127.0.0.1:3000/registered-stores'
  ]);

  try {
    await delay(2500);

    const targets = await getJson('http://127.0.0.1:9235/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    if (!pageTarget || !pageTarget.webSocketDebuggerUrl) {
      throw new Error('No page WebSocket target found');
    }

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve);
      ws.addEventListener('error', reject);
    });

    console.log('Connected to Chrome DevTools WebSocket.');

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
    await send('Runtime.enable');
    await delay(1500);

    // 1. Capture Header & Cards Top View
    console.log('Capturing verified_registered_stores_header_and_cards.png...');
    const shot1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(artifactDir, 'verified_registered_stores_header_and_cards.png'),
      Buffer.from(shot1.data, 'base64')
    );

    // 2. Expand Telemetry Drawer for ArtisanCrafts (store_artisan_01)
    console.log('Expanding telemetry drawer for store_artisan_01...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.toggleCardTelemetry('store_artisan_01');
        const card = document.getElementById('dir-card-store_artisan_01');
        if (card) card.scrollIntoView({ behavior: 'instant', block: 'center' });
      })()`
    });
    await delay(800);

    console.log('Capturing verified_registered_stores_telemetry_expanded.png...');
    const shot2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(artifactDir, 'verified_registered_stores_telemetry_expanded.png'),
      Buffer.from(shot2.data, 'base64')
    );

    // 3. Scroll to FAQ Accordion and toggle FAQ #1
    console.log('Scrolling to FAQ and toggling FAQ #1...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.toggleFaq(0);
        const faq = document.getElementById('faq');
        if (faq) faq.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(800);

    console.log('Capturing verified_registered_stores_faq.png...');
    const shot3 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(artifactDir, 'verified_registered_stores_faq.png'),
      Buffer.from(shot3.data, 'base64')
    );

    // 4. Scroll to Footer (Trust & Governance)
    console.log('Scrolling to Footer...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const ft = document.querySelector('footer');
        if (ft) ft.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(800);

    console.log('Capturing verified_registered_stores_footer.png...');
    const shot4 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(artifactDir, 'verified_registered_stores_footer.png'),
      Buffer.from(shot4.data, 'base64')
    );

    ws.close();
    console.log('All 4 proof screenshots captured successfully!');
  } finally {
    chrome.kill();
  }
}

captureProof().catch(err => {
  console.error('Capture error:', err);
  process.exit(1);
});
