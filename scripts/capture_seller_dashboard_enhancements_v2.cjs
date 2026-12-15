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
  console.log('Launching headless Chrome via CDP on port 9251 for v2 dashboard verification...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9251',
    '--hide-scrollbars',
    '--window-size=1600,1200',
    'about:blank'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9251/json/list');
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
    await wait(3000);

    // -------------------------------------------------------------
    // STEP 1: Capture Top Header & Telemetry Bar (See you Store, Location, Clock, Signal)
    // -------------------------------------------------------------
    console.log('--- Step 1: Capturing Header & Telemetry Bar ---');
    const snap1 = await send('Page.captureScreenshot', { format: 'png' });
    const file1 = path.join(artifactDir, 'seller_dashboard_telemetry_and_see_your_store.png');
    fs.writeFileSync(file1, Buffer.from(snap1.data, 'base64'));
    console.log('Saved screenshot 1:', file1);

    // -------------------------------------------------------------
    // STEP 2: Scroll to Operational Health & Omnichannel Social Cards
    // -------------------------------------------------------------
    console.log('--- Step 2: Scrolling to Operational & Social Cards ---');
    await send('Runtime.evaluate', {
      expression: `window.scrollBy(0, 360);`
    });
    await wait(1000);

    const snap2 = await send('Page.captureScreenshot', { format: 'png' });
    const file2 = path.join(artifactDir, 'seller_dashboard_operational_and_social_cards.png');
    fs.writeFileSync(file2, Buffer.from(snap2.data, 'base64'));
    console.log('Saved screenshot 2:', file2);

    // -------------------------------------------------------------
    // STEP 3: Open Currency Modal
    // -------------------------------------------------------------
    console.log('--- Step 3: Opening Currency Modal ---');
    await send('Runtime.evaluate', {
      expression: `window.openRegionModal();`
    });
    await wait(800);

    const snap3 = await send('Page.captureScreenshot', { format: 'png' });
    const file3 = path.join(artifactDir, 'seller_dashboard_currency_modal_active.png');
    fs.writeFileSync(file3, Buffer.from(snap3.data, 'base64'));
    console.log('Saved screenshot 3:', file3);

    // -------------------------------------------------------------
    // STEP 4: Switch Currency to USD ($) and capture updated dashboard
    // -------------------------------------------------------------
    console.log('--- Step 4: Applying USD ($) Currency ---');
    await send('Runtime.evaluate', {
      expression: `window.applyRegion('US', '$', 'USD', '🇺🇸', 'United States', 0.012, true);`
    });
    await wait(1000);

    const snap4 = await send('Page.captureScreenshot', { format: 'png' });
    const file4 = path.join(artifactDir, 'seller_dashboard_currency_usd_applied.png');
    fs.writeFileSync(file4, Buffer.from(snap4.data, 'base64'));
    console.log('Saved screenshot 4:', file4);

    console.log('All verification captures completed successfully!');
    ws.close();
  } finally {
    chromeProc.kill('SIGKILL');
  }
}

run()
  .then(() => {
    console.log('Done!');
    process.exit(0);
  })
  .catch(err => {
    console.error('Run error:', err);
    process.exit(1);
  });
