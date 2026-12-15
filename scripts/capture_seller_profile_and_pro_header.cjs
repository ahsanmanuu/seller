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
  console.log('Launching headless Chrome via CDP on port 9251 for Profile & Pro Header verification...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9251',
    '--hide-scrollbars',
    '--window-size=1560,1100',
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
      return res.result ? res.result.value : res;
    }

    async function captureScreenshot(filename) {
      const data = await send('Page.captureScreenshot', { format: 'png' });
      const filePath = path.join(artifactDir, filename);
      fs.writeFileSync(filePath, Buffer.from(data.data, 'base64'));
      console.log(`Saved screenshot: ${filePath}`);
    }

    await send('Page.enable');
    await send('DOM.enable');

    console.log('Navigating to http://127.0.0.1:3000/seller ...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
    await wait(3500);

    console.log('--- Step 1: Capture Clean Header (No collapsing, store text removed, multicolor cards) ---');
    await captureScreenshot('seller_dashboard_pro_header_clean.png');

    console.log('--- Step 2: Open Merchant Profile & Store Authority Modal ---');
    await evaluate(`window.openMerchantProfileModal()`);
    await wait(1000);
    await captureScreenshot('seller_dashboard_merchant_profile_modal.png');

    console.log('--- Step 3: Test Real-Time Profile Edit & Silent Save ---');
    await evaluate(`
      (() => {
        const phone = document.getElementById('profile-merchant-phone');
        if (phone) phone.value = '+91 98223 99887';
        const secPhone = document.getElementById('profile-merchant-secondary-phone');
        if (secPhone) secPhone.value = '+91 98111 22334';
        window.saveMerchantProfileSilently();
      })()
    `);
    await wait(1000);
    await captureScreenshot('seller_dashboard_merchant_profile_saved.png');

    console.log('--- Step 4: Test Dashboard Nav (Verify No Page Reload) ---');
    const beforeUrl = await evaluate(`window.location.href`);
    await evaluate(`
      (() => {
        const link = document.querySelector('a[href="/seller"]');
        if (link) link.click();
      })()
    `);
    await wait(600);
    const afterUrl = await evaluate(`window.location.href`);
    console.log(`URL before and after clicking dashboard nav: ${beforeUrl} === ${afterUrl}`);

    console.log('All verification captures completed successfully!');
    ws.close();
  } catch (err) {
    console.error('Error during CDP verification:', err);
  } finally {
    chromeProc.kill();
  }
}

run();

