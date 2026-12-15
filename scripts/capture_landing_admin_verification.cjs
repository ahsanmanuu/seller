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
  console.log('Launching headless Chrome via CDP on port 9248...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9248',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'about:blank'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9248/json/list');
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

    console.log('Navigating to http://127.0.0.1:3000/ ...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await wait(3000);

    console.log('--- Step 1: Verify Landing Page Header Navigation ---');
    const navItems = await evaluate(`
      (() => {
        const nav = document.querySelector('header nav');
        if (!nav) return [];
        return Array.from(nav.children).map(c => ({
          tag: c.tagName,
          text: c.innerText.trim(),
          href: c.getAttribute('href') || '',
          onclick: c.getAttribute('onclick') || ''
        }));
      })()
    `);
    console.log('Nav items in header:', JSON.stringify(navItems, null, 2));

    const hasStoreRanking = navItems.some(item => item.text.includes('Store Ranking') || item.href.includes('store-ranking'));
    const hasSellerPortal = navItems.some(item => item.text.includes('Seller Portal') || item.href === '/seller');
    const adminItem = navItems.find(item => item.text.includes('Admin'));

    console.log(`Store Ranking absent: ${!hasStoreRanking} (expected true)`);
    console.log(`Seller Portal absent: ${!hasSellerPortal} (expected true)`);
    console.log(`Admin button present: ${!!adminItem} (expected true)`);

    await wait(500);
    await captureScreenshot('landing_page_header_cleaned.png');

    console.log('--- Step 2: Verify "Start Free Trial" Flow (Opens Auth Modal) ---');
    await evaluate(`
      (() => {
        const btn = document.getElementById('header-cta-btn');
        if (btn) btn.click();
        else window.toggleAuthModal('seller');
      })()
    `);
    await wait(800);
    const authModalVisible = await evaluate(`
      (() => {
        const modal = document.getElementById('auth-modal');
        return modal && !modal.classList.contains('hidden');
      })()
    `);
    console.log(`Auth modal visible after Start Free Trial click: ${authModalVisible}`);
    await captureScreenshot('landing_page_start_free_trial_modal.png');

    console.log('--- Step 3: Verify "Admin" Link Flow (Opens Admin Login Panel) ---');
    // Close auth modal
    await evaluate(`
      (() => {
        window.closeAuthModal();
      })()
    `);
    await wait(400);

    // Open Admin Login modal
    await evaluate(`
      (() => {
        window.openAdminLoginModal();
      })()
    `);
    await wait(800);

    const adminModalVisible = await evaluate(`
      (() => {
        const modal = document.getElementById('admin-login-modal');
        return modal && !modal.classList.contains('hidden');
      })()
    `);
    console.log(`Admin Login modal visible: ${adminModalVisible}`);
    await captureScreenshot('landing_page_admin_login_panel.png');

    console.log('--- Step 4: Quick-fill Master Credentials & Submit Admin Login ---');
    await evaluate(`
      (() => {
        window.quickFillAdminCredentials();
      })()
    `);
    await wait(400);

    // Click submit
    await evaluate(`
      (() => {
        const btn = document.getElementById('admin-login-submit-btn');
        if (btn) btn.click();
        else window.handleAdminLoginSubmit();
      })()
    `);
    console.log('Admin login submitted, awaiting navigation to /admin...');
    await wait(2500);

    const currentUrl = await evaluate(`window.location.href`);
    console.log(`Current URL after Admin Login: ${currentUrl}`);

    await captureScreenshot('landing_page_admin_authenticated_redirect.png');

    console.log('CDP verification run completed successfully!');
    ws.close();
  } catch (err) {
    console.error('Error during CDP verification:', err);
  } finally {
    chromeProc.kill();
  }
}

run();
