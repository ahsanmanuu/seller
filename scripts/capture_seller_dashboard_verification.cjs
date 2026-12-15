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
  console.log('Launching headless Chrome via CDP on port 9250 for Seller Dashboard verification...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9250',
    '--hide-scrollbars',
    '--window-size=1560,1100',
    'about:blank'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9250/json/list');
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

    console.log('--- Step 1: Capture Seller Dashboard Overview (Pro Header & Sidebar) ---');
    await captureScreenshot('seller_dashboard_pro_overview.png');

    console.log('--- Step 2: Open Store Switcher Dropdown ---');
    await evaluate(`window.toggleStoreSwitcherDropdown()`);
    await wait(800);
    await captureScreenshot('seller_dashboard_store_switcher.png');
    await evaluate(`document.getElementById('store-switcher-dropdown').classList.add('hidden')`);
    await wait(400);

    console.log('--- Step 3: Trigger Omnibar Command Search ---');
    await evaluate(`
      (() => {
        const input = document.getElementById('omnibar-input');
        if (input) {
          input.value = 'diya';
          window.handleOmnibarSearch('diya');
        }
      })()
    `);
    await wait(800);
    await captureScreenshot('seller_dashboard_omnibar_search.png');
    await evaluate(`document.getElementById('omnibar-dropdown').classList.add('hidden')`);
    await wait(400);

    console.log('--- Step 4: Open Live Notifications Popover ---');
    await evaluate(`window.toggleNotificationsPopover()`);
    await wait(800);
    await captureScreenshot('seller_dashboard_notifications_popover.png');
    await evaluate(`document.getElementById('seller-notifications-popover').classList.add('hidden')`);
    await wait(400);

    console.log('--- Step 5: Open Typography & Scale Studio Quick Panel ---');
    await evaluate(`window.openTypographyQuickPanel()`);
    await wait(800);
    await captureScreenshot('seller_dashboard_typography_panel.png');

    console.log('--- Step 6: Test Font Swapping & Display Scale ---');
    await evaluate(`
      (() => {
        window.setStoreHeadlineFont('Playfair Display');
        window.setStoreFontScale('15px', 'Balanced');
      })()
    `);
    await wait(800);
    await captureScreenshot('seller_dashboard_typography_playfair_15px.png');

    // Close panel
    await evaluate(`window.closeTypographyQuickPanel()`);
    await wait(500);

    console.log('--- Step 7: Capture Updated Dashboard with Applied Typography ---');
    await captureScreenshot('seller_dashboard_applied_typography.png');

    console.log('All verification captures completed successfully!');
    ws.close();
  } catch (err) {
    console.error('Error during CDP verification:', err);
  } finally {
    chromeProc.kill();
  }
}

run();
