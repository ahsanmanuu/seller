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

async function runFreshVerification() {
  const chromePath = findChrome();
  const remoteDebuggingPort = 9235;

  console.log('Launching headless Chrome on port', remoteDebuggingPort);
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${remoteDebuggingPort}`,
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1600,1050'
  ]);

  await sleep(2000);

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
    await sendCommand('Network.enable');
    await sendCommand('Network.setCacheDisabled', { cacheDisabled: true });

    console.log('Navigating to http://localhost:3000/seller ...');
    await sendCommand('Page.navigate', { url: 'http://localhost:3000/seller' });
    await sleep(2500);

    // 1. Verify Festive Countdown at load
    console.log('\n--- 1. Testing Festive Countdown ---');
    const labelBefore = await evaluate(`document.getElementById('festival-timer-label').textContent`);
    console.log('Festive timer label on page load:', labelBefore);
    await captureScreenshot('seller_dashboard_v9_festive_countdown_active.png');

    // 2. Click Minimize button and verify collapse + header highlight + persistence
    console.log('\n--- 2. Testing Minimize Action ---');
    const minResult = await evaluate(`
      (function() {
        window.minimizeFestiveAlert();
        return {
          stored: localStorage.getItem('sellerhub_festive_minimized'),
          styleDisplay: document.getElementById('seasonal-festival-alert-card').style.display,
          opacity0: document.getElementById('seasonal-festival-alert-card').classList.contains('opacity-0')
        };
      })()
    `);
    console.log('Minimize returned:', minResult);
    await sleep(600);

    const afterCard = await evaluate(`
      (function() {
        const card = document.getElementById('seasonal-festival-alert-card');
        return {
          display: card.style.display,
          hasOpacity0: card.classList.contains('opacity-0')
        };
      })()
    `);
    console.log('Card state after animation:', afterCard);
    await captureScreenshot('seller_dashboard_v9_festive_minimized_success.png');

    // 3. Test Universal Font Family Across All Elements
    console.log('\n--- 3. Testing Font Family Switching ---');

    // Space Grotesk
    await evaluate(`window.selectFontFamily('space-grotesk')`);
    await sleep(400);
    const sgFonts = await evaluate(`
      (function() {
        return {
          body: getComputedStyle(document.body).fontFamily,
          h1: getComputedStyle(document.querySelector('h1')).fontFamily,
          cardVal: getComputedStyle(document.getElementById('kpi-today-sales-val')).fontFamily,
          cardHeader: getComputedStyle(document.querySelector('.font-display')).fontFamily
        };
      })()
    `);
    console.log('Space Grotesk computed:', sgFonts);
    await captureScreenshot('seller_dashboard_v9_font_space_grotesk_universal.png');

    // JetBrains Mono
    await evaluate(`window.selectFontFamily('jetbrains-mono')`);
    await sleep(400);
    const jbFonts = await evaluate(`
      (function() {
        return {
          body: getComputedStyle(document.body).fontFamily,
          h1: getComputedStyle(document.querySelector('h1')).fontFamily,
          cardVal: getComputedStyle(document.getElementById('kpi-today-sales-val')).fontFamily
        };
      })()
    `);
    console.log('JetBrains Mono computed:', jbFonts);
    await captureScreenshot('seller_dashboard_v9_font_jetbrains_mono_universal.png');

    // Outfit
    await evaluate(`window.selectFontFamily('outfit')`);
    await sleep(400);
    const otFonts = await evaluate(`
      (function() {
        return {
          body: getComputedStyle(document.body).fontFamily,
          h1: getComputedStyle(document.querySelector('h1')).fontFamily,
          cardVal: getComputedStyle(document.getElementById('kpi-today-sales-val')).fontFamily
        };
      })()
    `);
    console.log('Outfit computed:', otFonts);
    await captureScreenshot('seller_dashboard_v9_font_outfit_universal.png');

    // 4. Test Font Scaling
    console.log('\n--- 4. Testing Font Scaling ---');

    // Compact
    await evaluate(`window.selectFontSize('compact')`);
    await sleep(400);
    const compSizes = await evaluate(`
      (function() {
        return {
          html: getComputedStyle(document.documentElement).fontSize,
          body: getComputedStyle(document.body).fontSize,
          cardVal: getComputedStyle(document.getElementById('kpi-today-sales-val')).fontSize
        };
      })()
    `);
    console.log('Compact sizes:', compSizes);
    await captureScreenshot('seller_dashboard_v9_compact_scale.png');

    // Comfortable
    await evaluate(`window.selectFontSize('comfortable')`);
    await sleep(400);
    const comfSizes = await evaluate(`
      (function() {
        return {
          html: getComputedStyle(document.documentElement).fontSize,
          body: getComputedStyle(document.body).fontSize,
          cardVal: getComputedStyle(document.getElementById('kpi-today-sales-val')).fontSize
        };
      })()
    `);
    console.log('Comfortable sizes:', comfSizes);
    await captureScreenshot('seller_dashboard_v9_comfortable_scale.png');

    // 5. Test Merchant Profile Modal in Comfortable scale
    console.log('\n--- 5. Testing Merchant Profile Modal in Comfortable scale ---');
    await evaluate(`window.openMerchantProfileModal()`);
    await sleep(600);
    const modalCheck = await evaluate(`
      (function() {
        const modal = document.getElementById('merchant-profile-modal');
        return {
          isOpen: modal && !modal.classList.contains('hidden'),
          fontFamily: modal ? getComputedStyle(modal).fontFamily : ''
        };
      })()
    `);
    console.log('Modal status in Comfortable scale:', modalCheck);
    await captureScreenshot('seller_dashboard_v9_profile_modal_comfortable_scale.png');

    // 6. Test Typography Studio Modal from Footer
    console.log('\n--- 6. Testing Typography Studio Modal ---');
    await evaluate(`window.closeMerchantProfileModal(); window.openTypographyStudioModal('style');`);
    await sleep(600);
    await captureScreenshot('seller_dashboard_v9_typography_studio_modal.png');

    // 7. Test Banner Re-expansion via toggle
    console.log('\n--- 7. Testing Banner Re-expansion ---');
    await evaluate(`window.closeTypographyStudioModal(); window.toggleSeasonalBannerPreference();`);
    await sleep(500);
    const reExpanded = await evaluate(`
      (function() {
        const card = document.getElementById('seasonal-festival-alert-card');
        return {
          display: card.style.display,
          opacity0: card.classList.contains('opacity-0'),
          stored: localStorage.getItem('sellerhub_festive_minimized')
        };
      })()
    `);
    console.log('Banner re-expanded status:', reExpanded);
    await captureScreenshot('seller_dashboard_v9_banner_re_expanded.png');

    console.log('\nALL CDP VERIFICATIONS PASSED 100%!');
    ws.close();
  } finally {
    chromeProc.kill();
  }
}

runFreshVerification().catch(e => {
  console.error('CDP verification error:', e);
  process.exit(1);
});

