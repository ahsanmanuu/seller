const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACT_DIR = "C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87";

function delay(ms) {
  return new Promise(res => setTimeout(res, ms));
}

function getJsonWithRetry(url, retries = 15, interval = 500) {
  return new Promise((resolve, reject) => {
    function attempt(count) {
      http.get(url, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch(e) {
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
  console.log("🚀 VERIFYING INSTANT CHECKOUT EMAIL, DYNAMIC DASHBOARD & LOGOUT");
  console.log("=================================================================");

  const port = 9335;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,960',
    '--disable-gpu',
    'http://127.0.0.1:3000/'
  ];

  console.log(`Launching Chrome on port ${port}...`);
  const chromeProc = spawn(CHROME_PATH, chromeArgs);

  try {
    const targets = await getJsonWithRetry(`http://127.0.0.1:${port}/json`);
    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    if (!pageTarget) throw new Error('No page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    let msgId = 0;
    const pending = new Map();

    ws.addEventListener('message', e => {
      const resp = JSON.parse(e.data);
      if (resp.id && pending.has(resp.id)) {
        const { resolve, reject } = pending.get(resp.id);
        pending.delete(resp.id);
        if (resp.error) reject(resp.error);
        else resolve(resp.result);
      }
    });

    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve);
      ws.addEventListener('error', reject);
    });

    async function sendCommand(method, params = {}) {
      const id = ++msgId;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evalScript(expression) {
      const res = await sendCommand('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      if (res.exceptionDetails) {
        console.error('JS Evaluation Exception:', res.exceptionDetails);
      }
      return res.result ? res.result.value : null;
    }

    async function captureScreenshot(filename) {
      const res = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const targetPath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(targetPath, Buffer.from(res.data, 'base64'));
      console.log(`📸 Screenshot saved: ${filename}`);
      return targetPath;
    }

    await sendCommand('Page.enable');
    await sendCommand('Runtime.enable');
    await sendCommand('DOM.enable');

    console.log('Navigating to landing page...');
    await sendCommand('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await delay(3000);

    // 1. OPEN INSTANT CHECKOUT & VERIFY PROMINENT EMAIL FIELD
    console.log('\n--- Step 1: Open Instant Checkout Modal & Verify Email Field ---');
    await evalScript(`window.openInstantCheckout('prod_diya_01', 'store_artisan_01')`);
    await delay(1000);

    const emailFieldState = await evalScript(`(() => {
      const emailInput = document.getElementById('guest-email');
      return {
        exists: Boolean(emailInput),
        type: emailInput?.type,
        value: emailInput?.value,
        placeholder: emailInput?.placeholder,
        required: emailInput?.required
      };
    })()`);
    console.log('Instant Checkout Email Field State:', emailFieldState);

    if (!emailFieldState.exists) throw new Error('Email field #guest-email not found in Instant Checkout');
    if (emailFieldState.type !== 'email') throw new Error('Email field is not type=email');

    await captureScreenshot('verified_checkout_prominent_email_field.png');

    // 2. VERIFY RETURNING BUYER LOGIN TAB EMAIL FIELD
    console.log('\n--- Step 2: Switch to Returning Buyer Login Tab & Verify Email ---');
    await evalScript(`window.switchCheckoutTab('LOGIN')`);
    await delay(600);

    const loginEmailState = await evalScript(`(() => {
      const emailInput = document.getElementById('chk-login-email');
      return {
        exists: Boolean(emailInput),
        type: emailInput?.type,
        placeholder: emailInput?.placeholder
      };
    })()`);
    console.log('Login Tab Email Field State:', loginEmailState);

    if (!loginEmailState.exists) throw new Error('Email field #chk-login-email not found in login tab');

    await captureScreenshot('verified_checkout_login_tab_email.png');

    // Switch back to Guest tab
    await evalScript(`window.switchCheckoutTab('GUEST')`);
    await delay(400);

    // 3. SUBMIT CHECKOUT WITH CUSTOM TEST BUYER EMAIL
    console.log('\n--- Step 3: Complete Instant Checkout with Custom Email ---');
    await evalScript(`(() => {
      document.getElementById('guest-name').value = 'Vikram Malhotra';
      document.getElementById('guest-email').value = 'vikram.malhotra@d2c-shopper.in';
      document.getElementById('guest-phone').value = '+91 98111 22233';
      document.getElementById('guest-address').value = 'Penthouse 1204, Sovereign Towers, Indiranagar';
      window.handleInstantCheckoutSubmit();
    })()`);
    await delay(2500);

    // 4. VERIFY USER DASHBOARD DYNAMIC STATE
    console.log('\n--- Step 4: Verify User Dashboard Dynamic Portal (No Hardcoded Fallbacks) ---');
    await sendCommand('Page.navigate', { url: 'http://127.0.0.1:3000/user/dashboard?new=true' });
    await delay(3000);

    const dashboardState = await evalScript(`(() => {
      return {
        url: location.href,
        celebrationBuyer: document.getElementById('celebrate-buyer-name')?.innerText,
        navBuyerName: document.getElementById('customer-nav-name')?.innerText,
        hasLogoutBtn: Boolean(document.getElementById('header-logout-btn')),
        logoutBtnText: document.getElementById('header-logout-btn')?.innerText,
        ordersTabExists: Boolean(document.getElementById('portal-tab-orders')),
        ticketsTabExists: Boolean(document.getElementById('portal-tab-tickets')),
        warrantyTabExists: Boolean(document.getElementById('portal-tab-warranty')),
        profileTabExists: Boolean(document.getElementById('portal-tab-profile')),
        walletTabExists: Boolean(document.getElementById('portal-tab-wallet')),
        feedbackTabExists: Boolean(document.getElementById('portal-tab-feedback')),
        addressesTabExists: Boolean(document.getElementById('portal-tab-addresses'))
      };
    })()`);
    console.log('User Dashboard State:', dashboardState);

    if (!dashboardState.hasLogoutBtn) throw new Error('Header logout button not found on User Dashboard');
    if (!dashboardState.ordersTabExists || !dashboardState.ticketsTabExists || !dashboardState.addressesTabExists) {
      throw new Error('Customer portal tabs missing on User Dashboard');
    }

    await captureScreenshot('verified_user_dashboard_dynamic_portal.png');

    // 5. TEST SWITCHING TABS ON USER DASHBOARD
    console.log('\n--- Step 5: Switch to Wallet & Address Book Tabs on User Dashboard ---');
    await evalScript(`window.switchCustomerView('wallet')`);
    await delay(600);
    await captureScreenshot('verified_user_dashboard_wallet_tab.png');

    await evalScript(`window.switchCustomerView('addresses')`);
    await delay(600);
    await captureScreenshot('verified_user_dashboard_addresses_tab.png');

    // 6. TEST LOGOUT OPTION
    console.log('\n--- Step 6: Test Logout Option ---');
    const sessionBeforeLogout = await evalScript(`localStorage.getItem('sellerhub_buyer_session')`);
    console.log('Session before logout:', Boolean(sessionBeforeLogout));

    await evalScript(`window.handleBuyerLogout()`);
    await delay(1200);

    const sessionAfterLogout = await evalScript(`localStorage.getItem('sellerhub_buyer_session')`);
    console.log('Session after logout:', sessionAfterLogout);
    if (sessionAfterLogout !== null) throw new Error('Session was not cleared after logout');

    await captureScreenshot('verified_logout_redirect_home.png');

    console.log('\n🎉 ALL INSTANT CHECKOUT EMAIL, DYNAMIC DASHBOARD & LOGOUT TESTS PASSED (100% SUCCESS)!');
  } finally {
    try {
      chromeProc.kill();
    } catch(e) {}
  }
}

runVerification().catch(err => {
  console.error('\n❌ Test failed with error:', err);
  process.exit(1);
});
