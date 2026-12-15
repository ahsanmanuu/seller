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
  console.log('Launching headless Chrome via CDP on port 9258 for v6 verification...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--disable-extensions',
    '--remote-debugging-port=9258',
    '--hide-scrollbars',
    '--window-size=1600,1200',
    'about:blank'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9258/json/list');
    const pageTarget = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://'));
    if (!pageTarget) throw new Error('No valid page target found');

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

    // -----------------------------------------------------------------
    // TEST 1: Toggle Dark Mode -> Crisp Light Mode
    // -----------------------------------------------------------------
    console.log('--- Step 1: Switching to Light Mode ---');
    await send('Runtime.evaluate', {
      expression: `
        if (document.documentElement.classList.contains('dark')) {
          window.toggleDarkMode();
        }
      `
    });
    await wait(1200);

    const snap1 = await send('Page.captureScreenshot', { format: 'png' });
    const file1 = path.join(artifactDir, 'seller_dashboard_v6_crisp_light_mode.png');
    fs.writeFileSync(file1, Buffer.from(snap1.data, 'base64'));
    console.log('Saved screenshot 1:', file1);

    // -----------------------------------------------------------------
    // TEST 2: Light Mode Scrolled to Fulfillment & Orders Table
    // -----------------------------------------------------------------
    console.log('--- Step 2: Scrolling in Light Mode to Fulfillment & Orders ---');
    await send('Runtime.evaluate', { expression: `window.scrollTo({ top: 460, behavior: 'instant' });` });
    await wait(1000);

    const snap2 = await send('Page.captureScreenshot', { format: 'png' });
    const file2 = path.join(artifactDir, 'seller_dashboard_v6_light_mode_orders_table.png');
    fs.writeFileSync(file2, Buffer.from(snap2.data, 'base64'));
    console.log('Saved screenshot 2:', file2);

    // -----------------------------------------------------------------
    // TEST 3: Toggle back to Obsidian Dark Mode
    // -----------------------------------------------------------------
    console.log('--- Step 3: Switching back to Obsidian Dark Mode ---');
    await send('Runtime.evaluate', {
      expression: `
        window.scrollTo({ top: 0, behavior: 'instant' });
        window.toggleDarkMode();
      `
    });
    await wait(1000);

    const snap3 = await send('Page.captureScreenshot', { format: 'png' });
    const file3 = path.join(artifactDir, 'seller_dashboard_v6_obsidian_dark_mode.png');
    fs.writeFileSync(file3, Buffer.from(snap3.data, 'base64'));
    console.log('Saved screenshot 3:', file3);

    // -----------------------------------------------------------------
    // TEST 4: Trigger Real-Time Silent Translation to Hindi (hi)
    // -----------------------------------------------------------------
    console.log('--- Step 4: Testing Silent Real-Time Translation to Hindi ---');
    await send('Runtime.evaluate', {
      expression: `window.setPlatformLanguage('hi');`,
      awaitPromise: true
    });
    // Give time for initial memory dictionary + silent background API batches to fulfill
    await wait(3500);

    const snap4 = await send('Page.captureScreenshot', { format: 'png' });
    const file4 = path.join(artifactDir, 'seller_dashboard_v6_silent_translation_hindi.png');
    fs.writeFileSync(file4, Buffer.from(snap4.data, 'base64'));
    console.log('Saved screenshot 4:', file4);

    // -----------------------------------------------------------------
    // TEST 5: Switch to Spanish (es) - On every click silent translation
    // -----------------------------------------------------------------
    console.log('--- Step 5: Testing Silent Real-Time Translation to Spanish ---');
    await send('Runtime.evaluate', {
      expression: `window.setPlatformLanguage('es');`,
      awaitPromise: true
    });
    await wait(3500);

    const snap5 = await send('Page.captureScreenshot', { format: 'png' });
    const file5 = path.join(artifactDir, 'seller_dashboard_v6_silent_translation_spanish.png');
    fs.writeFileSync(file5, Buffer.from(snap5.data, 'base64'));
    console.log('Saved screenshot 5:', file5);

    // -----------------------------------------------------------------
    // TEST 6: Restore English (en)
    // -----------------------------------------------------------------
    console.log('--- Step 6: Restoring English ---');
    await send('Runtime.evaluate', {
      expression: `window.setPlatformLanguage('en');`,
      awaitPromise: true
    });
    await wait(1000);

    ws.close();
    console.log('All verification steps completed successfully!');
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

run().catch(err => {
  console.error('Error running verification:', err);
  process.exit(1);
});
