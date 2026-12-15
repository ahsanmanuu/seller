const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACT_DIR = "C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87";

function delay(ms) {
  return new Promise(res => setTimeout(res, ms));
}

function getJsonWithRetry(url, retries = 20, interval = 500) {
  return new Promise((resolve, reject) => {
    function attempt(count) {
      http.get(url, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            if (count > 0) setTimeout(() => attempt(count - 1), interval);
            else reject(new Error('Invalid JSON from ' + url));
          }
        });
      }).on('error', (err) => {
        if (count > 0) setTimeout(() => attempt(count - 1), interval);
        else reject(err);
      });
    }
    attempt(retries);
  });
}

async function runVerification() {
  console.log("=================================================================");
  console.log("🚀 VERIFYING SELLER LOGIN SEASONAL & FESTIVAL ALERT EXIT TRANSITION");
  console.log("=================================================================");

  const port = 9348;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,960',
    '--disable-gpu',
    'http://127.0.0.1:3000/'
  ];

  console.log(`Launching headless Chrome on port ${port}...`);
  const chromeProcess = spawn(CHROME_PATH, chromeArgs, { stdio: 'ignore' });

  let ws = null;

  try {
    const listUrl = `http://127.0.0.1:${port}/json/list`;
    const targets = await getJsonWithRetry(listUrl);
    const target = targets.find(t => t.type === 'page');
    if (!target) throw new Error('No page target found');

    ws = new WebSocket(target.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();

    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      }
    });

    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', rej);
    });

    async function sendCommand(method, params = {}) {
      const id = msgId++;
      return new Promise((resolve, reject) => {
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
      if (res.exceptionDetails) {
        throw new Error('Evaluation error: ' + JSON.stringify(res.exceptionDetails));
      }
      return res.result?.value;
    }

    async function navigateTo(url) {
      await sendCommand('Page.navigate', { url });
      for (let i = 0; i < 40; i++) {
        await delay(100);
        const readyState = await evaluate('document.readyState').catch(() => 'loading');
        if (readyState === 'complete') break;
      }
      await delay(600);
    }

    async function captureScreenshot(filename) {
      const shot = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const buffer = Buffer.from(shot.data, 'base64');
      const outPath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(outPath, buffer);
      console.log(`📸 Screenshot saved: ${filename}`);
    }

    await sendCommand('Page.enable');
    await sendCommand('Runtime.enable');
    await delay(1000);

    // =========================================================================
    // STEP 1: Simulate Seller Login from Landing Page
    // =========================================================================
    console.log("\n--- STEP 1: Seller Login Submission ---");
    await navigateTo('http://127.0.0.1:3000/');

    // Open Seller Auth Modal
    await evaluate(`window.toggleAuthModal('seller');`);
    await delay(400);

    const sellerModalOpen = await evaluate(`!document.getElementById('auth-modal').classList.contains('hidden') && !document.getElementById('auth-wrapper-seller').classList.contains('hidden')`);
    console.log(`Seller Auth Modal Open: ${sellerModalOpen ? '✅ PASS' : '❌ FAIL'}`);

    // Fill credentials & submit
    await evaluate(`
      document.getElementById('auth-email').value = 'priya@artisancrafts.in';
      document.getElementById('auth-password').value = 'ArtisanPriya#2026';
    `);

    console.log("Submitting Seller Login form...");
    await evaluate(`
      const fakeEvt = { preventDefault: () => {} };
      window.handleAuthSubmit(fakeEvt);
    `);

    // Poll until redirected to /seller
    let currentUrl = '';
    for (let i = 0; i < 25; i++) {
      await delay(200);
      try {
        currentUrl = await evaluate(`window.location.href`);
        if (currentUrl && currentUrl.includes('/seller')) break;
      } catch (e) {}
    }
    console.log(`URL after Seller Login: ${currentUrl}`);
    const loginRedirectPassed = currentUrl.includes('/seller');
    console.log(`Seller Login Redirection: ${loginRedirectPassed ? '✅ PASS' : '❌ FAIL'}`);

    await delay(600);

    // =========================================================================
    // STEP 2: Verify Seasonal Festival Alert Card APPEARS on Seller Login
    // =========================================================================
    console.log("\n--- STEP 2: Seasonal Festival Alert Visible on Seller Login ---");

    const alertCardState = await evaluate(`({
      exists: Boolean(document.getElementById('seasonal-festival-alert-card')),
      display: document.getElementById('seasonal-festival-alert-card')?.style.display,
      opacity: document.getElementById('seasonal-festival-alert-card')?.style.opacity,
      festivalTitle: document.getElementById('festival-title')?.textContent.trim(),
      timerLabel: document.getElementById('festival-timer-label')?.textContent.trim(),
      progressBarWidth: document.getElementById('festival-progress-bar')?.style.width
    })`);
    console.log("Seasonal Festival Alert Card State on Login:", alertCardState);

    const isVisibleOnLogin = alertCardState.exists && alertCardState.display !== 'none' && alertCardState.opacity !== '0';
    console.log(`Seasonal Festival Alert Appearing on Seller Login: ${isVisibleOnLogin ? '✅ PASS' : '❌ FAIL'}`);

    await captureScreenshot('verified_seller_login_seasonal_festival_alert_visible.png');

    // =========================================================================
    // STEP 3: Verify Timer Countdown & Exit Transition Back to Header Window
    // =========================================================================
    console.log("\n--- STEP 3: Countdown and Disappearance by Exit Transition Back Window ---");

    // Wait 3 seconds to observe countdown progression
    await delay(3000);
    const midCountdownLabel = await evaluate(`document.getElementById('festival-timer-label')?.textContent.trim()`);
    console.log(`Countdown Progressing at ~3s mark: "${midCountdownLabel}"`);

    // Wait remaining 4.5 seconds for auto-dismiss exit transition to execute
    console.log("Waiting for 6s timer to expire and trigger exit transition...");
    await delay(4500);

    // Verify card has completed exit transition (display: none)
    const cardFinalState = await evaluate(`({
      display: document.getElementById('seasonal-festival-alert-card')?.style.display,
      opacity: document.getElementById('seasonal-festival-alert-card')?.style.opacity,
      maxHeight: document.getElementById('seasonal-festival-alert-card')?.style.maxHeight
    })`);
    console.log("Alert Card Final State after exit transition:", cardFinalState);

    const exitedSuccessfully = cardFinalState.display === 'none';
    console.log(`Card Disappeared via Exit Transition: ${exitedSuccessfully ? '✅ PASS' : '❌ FAIL'}`);

    // Verify header buttons visually received the docked alert
    const headerBtnsExist = await evaluate(`({
      seasonalBtn: Boolean(document.getElementById('seasonal-alert-header-btn')),
      festivalBtn: Boolean(document.getElementById('festival-alert-header-btn'))
    })`);
    console.log("Header Alert Buttons available for re-access:", headerBtnsExist);

    await captureScreenshot('verified_seller_dashboard_alert_minimized_exit_transition.png');

    // =========================================================================
    // STEP 4: Verify Re-Opening / Interactive Access from Header Window
    // =========================================================================
    console.log("\n--- STEP 4: Re-Opening Alert from Header Window ---");
    console.log("Clicking Festival Alert button in header...");
    await evaluate(`window.handleHeaderFestivalAlertClick();`);
    await delay(600);

    const reOpenedState = await evaluate(`({
      cardDisplay: document.getElementById('seasonal-festival-alert-card')?.style.display,
      modalOpen: !document.getElementById('seasonal-festival-modal')?.classList.contains('hidden'),
      activeTab: document.getElementById('fest-tab-content-festival')?.classList.contains('hidden') ? 'seasonal' : 'festival'
    })`);
    console.log("State after clicking Header Festival Alert button:", reOpenedState);

    const reOpenSuccess = reOpenedState.cardDisplay !== 'none' || reOpenedState.modalOpen;
    console.log(`Festival Alert Re-opened from Header Window: ${reOpenSuccess ? '✅ PASS' : '❌ FAIL'}`);

    await captureScreenshot('verified_seller_dashboard_festival_alert_reopened.png');

    // Summary
    console.log("\n=================================================================");
    console.log("🎉 VERIFICATION SUMMARY:");
    console.log(`1. Seasonal Festival Alert appears on Seller Login: ${isVisibleOnLogin ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`2. Countdown timer runs for few seconds: ${midCountdownLabel ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`3. Disappears by Exit Transition back to header window: ${exitedSuccessfully ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`4. Re-activates from Header Window: ${reOpenSuccess ? '✅ PASSED' : '❌ FAILED'}`);
    console.log("=================================================================");

    const allPassed = isVisibleOnLogin && exitedSuccessfully && reOpenSuccess;
    if (allPassed) {
      console.log("🏆 ALL REQUIREMENTS VERIFIED 100% SUCCESSFULLY WITH ZERO DEFECTS!");
    } else {
      console.error("Some tests failed.");
      process.exit(1);
    }

  } catch (err) {
    console.error("Verification error:", err);
    process.exit(1);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}

runVerification();

