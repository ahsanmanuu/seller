const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ARTIFACT_DIR = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function findChrome() {
  const paths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const p of paths) {
    if (fs.existsSync(p)) return p;
  }
  return 'chrome';
}

async function runCDPVerification() {
  const chromePath = findChrome();
  const remoteDebuggingPort = 9227;
  const userDataDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\scratch\\chrome_seller_v8_' + Date.now();

  console.log('Launching Headless Chrome on port', remoteDebuggingPort);
  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${remoteDebuggingPort}`,
    `--user-data-dir=${userDataDir}`,
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-extensions',
    '--window-size=1600,1050'
  ], { detached: true, stdio: 'ignore' });

  await sleep(1500);

  const targets = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${remoteDebuggingPort}/json/list`, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });

  const pageTarget = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://')) || targets[0];
  console.log('Connecting to target:', pageTarget.url, pageTarget.webSocketDebuggerUrl);

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

  let idCounter = 1;
  const callbacks = new Map();

  function sendCommand(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = idCounter++;
      callbacks.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  ws.addEventListener('message', evt => {
    const msg = JSON.parse(evt.data.toString());
    if (msg.id && callbacks.has(msg.id)) {
      const { resolve, reject } = callbacks.get(msg.id);
      callbacks.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  });

  await new Promise(resolve => ws.addEventListener('open', resolve));

  await sendCommand('Page.enable');
  await sendCommand('Runtime.enable');

  console.log('Navigating to http://localhost:3000/seller ...');
  await sendCommand('Page.navigate', { url: 'http://localhost:3000/seller' });
  await sleep(2500);

  async function capture(filename) {
    const res = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const fullPath = path.join(ARTIFACT_DIR, filename);
    fs.writeFileSync(fullPath, Buffer.from(res.data, 'base64'));
    console.log('✓ Captured:', filename);
  }

  // 1. Initial Dashboard Header with BOTH Seasonal Alert AND Festival Alert Buttons
  console.log('--- 1. Header with Dual Seasonal Alert & Festival Alert Buttons ---');
  await capture('seller_dashboard_v8_dual_seasonal_and_festival_buttons.png');

  // 2. Open Seasonal Alert from Header Button
  console.log('--- 2. Opening Seasonal Climate & Logistics Modal from Header ---');
  await sendCommand('Runtime.evaluate', {
    expression: `window.openSeasonalFestivalModal('seasonal');`
  });
  await sleep(800);
  await capture('seller_dashboard_v8_seasonal_logistics_modal.png');

  // 3. Switch to Festival Tab in the Modal & verify scrollbar
  console.log('--- 3. Switching to Festival Commerce Surge Tab in Modal ---');
  await sendCommand('Runtime.evaluate', {
    expression: `window.switchSeasonalFestivalTab('festival');`
  });
  await sleep(600);
  await capture('seller_dashboard_v8_festival_surge_modal.png');

  // Close Seasonal/Festival modal
  await sendCommand('Runtime.evaluate', {
    expression: `window.closeSeasonalFestivalModal();`
  });
  await sleep(400);

  // 4. Test Footer "Change Style" button -> Opens Typography Studio Modal on Font Style Tab
  console.log('--- 4. Testing Footer "Change Style" -> Opens Typography Studio ---');
  await sendCommand('Runtime.evaluate', {
    expression: `
      window.scrollTo(0, document.body.scrollHeight);
      window.openTypographyStudioModal('font-style');
    `
  });
  await sleep(800);
  await capture('seller_dashboard_v8_typography_studio_from_footer.png');

  // 5. Test Typography Studio Tab 2 (Interface Scaling)
  console.log('--- 5. Testing Typography Studio Scaling Tab ---');
  await sendCommand('Runtime.evaluate', {
    expression: `window.switchTypoTab('size');`
  });
  await sleep(600);
  await capture('seller_dashboard_v8_interface_scaling_studio.png');

  // Select JetBrains Mono & Comfortable scale, then click Apply & Persist
  await sendCommand('Runtime.evaluate', {
    expression: `
      window.selectFontFamily('jetbrains-mono');
      window.selectFontSize('comfortable');
      window.saveTypographyStudioPreferences();
    `
  });
  await sleep(800);

  // 6. Test Merchant Profile Modal with visible custom scrollbars
  console.log('--- 6. Testing Merchant Profile Modal with Visible Scrollbars ---');
  await sendCommand('Runtime.evaluate', {
    expression: `window.openMerchantProfileModal();`
  });
  await sleep(800);
  await capture('seller_dashboard_v8_profile_modal_scrollbars.png');

  // Close modal
  await sendCommand('Runtime.evaluate', {
    expression: `window.closeMerchantProfileModal();`
  });
  await sleep(400);

  ws.close();
  try {
    process.kill(-chromeProc.pid);
  } catch (e) {
    try { chromeProc.kill(); } catch (e2) {}
  }

  console.log('CDP v8 Verification complete!');
}

runCDPVerification().catch(err => {
  console.error('CDP Verification failed:', err);
  process.exit(1);
});

