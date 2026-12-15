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

async function runVerification() {
  const chromePath = findChrome();
  const remoteDebuggingPort = 9229;
  const userDataDir = path.join(__dirname, '../temp_cdp_profile_v9');

  console.log('Launching headless Chrome on port', remoteDebuggingPort);
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${remoteDebuggingPort}`,
    `--user-data-dir=${userDataDir}`,
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1600,1050'
  ]);

  await sleep(2500);

  try {
    const listData = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${remoteDebuggingPort}/json`, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => resolve(JSON.parse(body)));
      }).on('error', reject);
    });

    const target = listData.find(t => t.type === 'page') || listData[0];
    console.log('Attaching WebSocket to CDP target:', target.webSocketDebuggerUrl);

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    let msgId = 1;
    const pending = new Map();

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      }
    };

    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = rej;
    });

    function sendCommand(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCommand('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      return res.result ? res.result.value : null;
    }

    async function captureScreenshot(filename) {
      const res = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const buffer = Buffer.from(res.data, 'base64');
      const filepath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(filepath, buffer);
      console.log('Saved screenshot:', filepath);
    }

    await sendCommand('Page.enable');
    await sendCommand('DOM.enable');

    console.log('Navigating to http://localhost:3000/seller ...');
    await sendCommand('Page.navigate', { url: 'http://localhost:3000/seller' });
    await sleep(2000);

    // 1. VERIFY FESTIVE COUNTDOWN AND MINIMIZE BUTTON
    console.log('\n--- 1. Testing Festive Banner Countdown & Minimize ---');
    const timerLabelBefore = await evaluate(`document.getElementById('festival-timer-label') ? document.getElementById('festival-timer-label').textContent : 'NOT_FOUND'`);
    console.log('Initial timer label:', timerLabelBefore);

    // Click Minimize button
    console.log('Clicking window.minimizeFestiveAlert()...');
    const minimizeResult = await evaluate(`
      (function() {
        if (typeof window.minimizeFestiveAlert === 'function') {
          window.minimizeFestiveAlert();
          return { success: true, minimizedInStorage: localStorage.getItem('sellerhub_festive_minimized') };
        }
        return { success: false, error: 'minimizeFestiveAlert is not a function' };
      })()
    `);
    console.log('Minimize execution result:', minimizeResult);
    await sleep(600);

    const isCardHidden = await evaluate(`
      (function() {
        const card = document.getElementById('seasonal-festival-alert-card');
        return {
          display: card ? card.style.display : null,
          hasOpacity0: card ? card.classList.contains('opacity-0') : false
        };
      })()
    `);
    console.log('Festive card visibility after minimize:', isCardHidden);
    await captureScreenshot('seller_dashboard_v9_festive_minimized_active.png');

    // 2. VERIFY FONT FAMILY SWITCHING ACROSS CARDS, PAGES, PANELS, POPUPS
    console.log('\n--- 2. Testing Font Family Switching ---');
    
    // Test Space Grotesk
    await evaluate(`window.selectFontFamily('space-grotesk')`);
    await sleep(500);
    const spaceGroteskComputed = await evaluate(`
      (function() {
        const bodyFont = getComputedStyle(document.body).fontFamily;
        const h1Font = document.querySelector('h1') ? getComputedStyle(document.querySelector('h1')).fontFamily : '';
        const cardValFont = document.getElementById('kpi-today-sales-val') ? getComputedStyle(document.getElementById('kpi-today-sales-val')).fontFamily : '';
        const cardTitleFont = document.querySelector('.bg-gradient-to-br span') ? getComputedStyle(document.querySelector('.bg-gradient-to-br span')).fontFamily : '';
        return { bodyFont, h1Font, cardValFont, cardTitleFont };
      })()
    `);
    console.log('Space Grotesk computed typography:', spaceGroteskComputed);
    await captureScreenshot('seller_dashboard_v9_font_space_grotesk.png');

    // Test JetBrains Mono
    await evaluate(`window.selectFontFamily('jetbrains-mono')`);
    await sleep(500);
    const jetbrainsComputed = await evaluate(`
      (function() {
        const bodyFont = getComputedStyle(document.body).fontFamily;
        const h1Font = document.querySelector('h1') ? getComputedStyle(document.querySelector('h1')).fontFamily : '';
        const cardValFont = document.getElementById('kpi-today-sales-val') ? getComputedStyle(document.getElementById('kpi-today-sales-val')).fontFamily : '';
        return { bodyFont, h1Font, cardValFont };
      })()
    `);
    console.log('JetBrains Mono computed typography:', jetbrainsComputed);
    await captureScreenshot('seller_dashboard_v9_font_jetbrains_mono.png');

    // Test Outfit
    await evaluate(`window.selectFontFamily('outfit')`);
    await sleep(500);
    const outfitComputed = await evaluate(`
      (function() {
        const bodyFont = getComputedStyle(document.body).fontFamily;
        const h1Font = document.querySelector('h1') ? getComputedStyle(document.querySelector('h1')).fontFamily : '';
        const cardValFont = document.getElementById('kpi-today-sales-val') ? getComputedStyle(document.getElementById('kpi-today-sales-val')).fontFamily : '';
        return { bodyFont, h1Font, cardValFont };
      })()
    `);
    console.log('Outfit computed typography:', outfitComputed);
    await captureScreenshot('seller_dashboard_v9_font_outfit.png');

    // 3. VERIFY FONT SIZE & INTERFACE SCALING ACROSS CARDS, PAGES, PANELS, POPUPS
    console.log('\n--- 3. Testing Font Size & Scaling ---');

    // Test Compact mode
    await evaluate(`window.selectFontSize('compact')`);
    await sleep(500);
    const compactComputed = await evaluate(`
      (function() {
        const htmlFontSize = getComputedStyle(document.documentElement).fontSize;
        const bodyFontSize = getComputedStyle(document.body).fontSize;
        const cardValFontSize = document.getElementById('kpi-today-sales-val') ? getComputedStyle(document.getElementById('kpi-today-sales-val')).fontSize : '';
        return { htmlFontSize, bodyFontSize, cardValFontSize };
      })()
    `);
    console.log('Compact scaling computed font sizes:', compactComputed);
    await captureScreenshot('seller_dashboard_v9_scale_compact.png');

    // Test Comfortable mode
    await evaluate(`window.selectFontSize('comfortable')`);
    await sleep(500);
    const comfortableComputed = await evaluate(`
      (function() {
        const htmlFontSize = getComputedStyle(document.documentElement).fontSize;
        const bodyFontSize = getComputedStyle(document.body).fontSize;
        const cardValFontSize = document.getElementById('kpi-today-sales-val') ? getComputedStyle(document.getElementById('kpi-today-sales-val')).fontSize : '';
        return { htmlFontSize, bodyFontSize, cardValFontSize };
      })()
    `);
    console.log('Comfortable scaling computed font sizes:', comfortableComputed);
    await captureScreenshot('seller_dashboard_v9_scale_comfortable.png');

    // 4. VERIFY POPUP MODALS IN COMFORTABLE MODE WITH SCROLLBARS
    console.log('\n--- 4. Testing Popup Window in Comfortable Scaling ---');
    await evaluate(`window.openMerchantProfileModal()`);
    await sleep(600);
    const modalComputed = await evaluate(`
      (function() {
        const modal = document.getElementById('merchant-profile-modal');
        const modalBody = modal ? modal.querySelector('.overflow-y-auto, [class*=\"max-h\"]') : null;
        return {
          isOpen: modal ? !modal.classList.contains('hidden') : false,
          hasScrollbar: modalBody ? (modalBody.scrollHeight > modalBody.clientHeight) : false,
          scrollHeight: modalBody ? modalBody.scrollHeight : 0,
          clientHeight: modalBody ? modalBody.clientHeight : 0,
          computedFont: modal ? getComputedStyle(modal).fontFamily : ''
        };
      })()
    `);
    console.log('Merchant Profile Modal in Comfortable scale:', modalComputed);
    await captureScreenshot('seller_dashboard_v9_profile_modal_comfortable.png');

    // Close modal
    await evaluate(`window.closeMerchantProfileModal()`);
    await sleep(400);

    // 5. TEST RE-EXPANDING FESTIVE ALERT FROM HEADER OR MODAL
    console.log('\n--- 5. Testing Banner Re-expansion ---');
    await evaluate(`window.toggleSeasonalBannerPreference()`);
    await sleep(500);
    const expandedCheck = await evaluate(`
      (function() {
        const card = document.getElementById('seasonal-festival-alert-card');
        return {
          display: card ? card.style.display : null,
          hasOpacity0: card ? card.classList.contains('opacity-0') : false,
          storageMinimized: localStorage.getItem('sellerhub_festive_minimized')
        };
      })()
    `);
    console.log('Banner re-expanded check:', expandedCheck);
    await captureScreenshot('seller_dashboard_v9_banner_re_expanded.png');

    console.log('\nAll CDP verification steps completed successfully!');

    ws.close();
  } finally {
    chromeProc.kill();
  }
}

runVerification().catch(err => {
  console.error('CDP verification error:', err);
  process.exit(1);
});

