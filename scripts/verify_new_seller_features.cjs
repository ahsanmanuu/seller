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
  const remoteDebuggingPort = 9225;
  const userDataDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\scratch\\chrome_seller_v7_' + Date.now();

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

  // Get debug targets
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

  // Helper to capture screenshot
  async function capture(filename) {
    const res = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const fullPath = path.join(ARTIFACT_DIR, filename);
    fs.writeFileSync(fullPath, Buffer.from(res.data, 'base64'));
    console.log('✓ Captured:', filename);
  }

  // 1. Initial State: Dark Mode with Festive Alert Card & Header Event Icon
  console.log('--- 1. Initial State (Obsidian Dark with Festive Banner) ---');
  await capture('seller_dashboard_v7_dark_festive_alert.png');

  // 2. Toggle to Crisp Light Mode & Check Festive Card & Multi-Column Footer
  console.log('--- 2. Crisp Light Mode (Testing Festive Card & New Footer) ---');
  await sendCommand('Runtime.evaluate', {
    expression: `
      window.toggleDarkMode();
      window.scrollTo(0, 0);
    `
  });
  await sleep(800);
  await capture('seller_dashboard_v7_light_festive_alert.png');

  // Scroll to footer to inspect new multi-column footer
  await sendCommand('Runtime.evaluate', {
    expression: `window.scrollTo(0, document.body.scrollHeight);`
  });
  await sleep(600);
  await capture('seller_dashboard_v7_light_multicolumn_footer.png');

  // Scroll back to top
  await sendCommand('Runtime.evaluate', {
    expression: `window.scrollTo(0, 0);`
  });
  await sleep(400);

  // 3. Test Merchant Profile Modal (Check that it does not overflow screen & has NO 3 dots)
  console.log('--- 3. Testing Merchant Profile Modal (Screen Boundary & No Dots) ---');
  await sendCommand('Runtime.evaluate', {
    expression: `window.openMerchantProfileModal();`
  });
  await sleep(800);
  await capture('seller_dashboard_v7_profile_modal_light.png');

  // Check bounds of profile modal via JS
  const modalBounds = await sendCommand('Runtime.evaluate', {
    expression: `
      (function() {
        const modal = document.getElementById('merchant-profile-modal');
        const card = modal ? modal.querySelector('.relative.w-full') : null;
        if (!card) return null;
        const rect = card.getBoundingClientRect();
        return {
          windowHeight: window.innerHeight,
          cardHeight: rect.height,
          cardTop: rect.top,
          cardBottom: rect.bottom,
          fitsInWindow: rect.top >= 0 && rect.bottom <= window.innerHeight
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Modal bounds evaluation:', modalBounds.result.value);

  // Close profile modal
  await sendCommand('Runtime.evaluate', {
    expression: `window.closeMerchantProfileModal();`
  });
  await sleep(400);

  // 4. Test Font Family Switcher (Select Space Grotesk)
  console.log('--- 4. Testing Font Family Switcher ---');
  await sendCommand('Runtime.evaluate', {
    expression: `window.selectFontFamily('space-grotesk');`
  });
  await sleep(600);

  // 5. Test Font Size Switcher (Select Comfortable 110%)
  console.log('--- 5. Testing Font Size Switcher (Comfortable Scale) ---');
  await sendCommand('Runtime.evaluate', {
    expression: `window.selectFontSize('comfortable');`
  });
  await sleep(600);
  await capture('seller_dashboard_v7_comfortable_font_scale.png');

  // Check for any horizontal overflow on body/cards
  const overflowCheck = await sendCommand('Runtime.evaluate', {
    expression: `
      (function() {
        const bodyOverflow = document.body.scrollWidth > window.innerWidth;
        const cards = Array.from(document.querySelectorAll('.kpi-card, .seller-card'));
        const overflowingCards = cards.filter(c => c.scrollWidth > c.clientWidth).length;
        return {
          bodyOverflow,
          cardsChecked: cards.length,
          overflowingCards,
          fontFamily: document.documentElement.getAttribute('data-font-family'),
          fontSize: document.documentElement.getAttribute('data-font-size')
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Overflow & Font verification:', overflowCheck.result.value);

  // 6. Test Silent Translation to Hindi with comfortable font size
  console.log('--- 6. Silent Translation to Hindi with Scaled Font ---');
  await sendCommand('Runtime.evaluate', {
    expression: `
      if (window.triggerSilentDomTranslation) {
        window.triggerSilentDomTranslation('hi');
      }
    `
  });
  await sleep(1200);
  await capture('seller_dashboard_v7_hindi_comfortable_scale.png');

  // 7. Test Festive Alert Minimization into Header Event Icon
  console.log('--- 7. Festive Alert Minimization into Header Icon ---');
  await sendCommand('Runtime.evaluate', {
    expression: `window.minimizeFestiveAlert();`
  });
  await sleep(800);
  await capture('seller_dashboard_v7_festive_minimized_to_header.png');

  ws.close();
  try {
    process.kill(-chromeProc.pid);
  } catch (e) {
    try { chromeProc.kill(); } catch (e2) {}
  }

  console.log('CDP Verification complete!');
}

runCDPVerification().catch(err => {
  console.error('CDP Verification failed:', err);
  process.exit(1);
});
