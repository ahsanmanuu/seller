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
  console.log("🚀 VERIFYING BUYER AUTH (NO GUEST), AUTO ADDRESS & PAYMENT FLOW");
  console.log("=================================================================");

  const port = 9338;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,960',
    '--disable-gpu',
    'http://127.0.0.1:3000/'
  ];

  console.log(`Launching headless Chrome on port ${port}...`);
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

    function sendCmd(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++msgId;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evalScript(expression) {
      const res = await sendCmd('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      if (res.exceptionDetails) {
        throw new Error('Eval failed: ' + JSON.stringify(res.exceptionDetails));
      }
      return res.result ? res.result.value : null;
    }

    async function captureScreenshot(filename) {
      const snap = await sendCmd('Page.captureScreenshot', { format: 'png' });
      const outPath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(outPath, Buffer.from(snap.data, 'base64'));
      console.log(`  📸 Screenshot saved: ${filename}`);
    }

    await sendCmd('Page.enable');
    await sendCmd('Runtime.enable');
    await sendCmd('DOM.enable');

    console.log('Navigating to landing page...');
    await sendCmd('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await delay(3000);

    // -------------------------------------------------------------------------
    // TEST 1: Clear session & Open Instant Checkout as Unauthenticated
    // -------------------------------------------------------------------------
    console.log("\n[Test 1] Verifying Instant Checkout modal with ZERO Guest Checkout...");
    await evalScript(`
      localStorage.removeItem('sellerhub_buyer_session');
      localStorage.removeItem('sellerhub_latest_order_id');
      if (typeof window.renderHeaderBuyerSession === 'function') {
        window.renderHeaderBuyerSession();
      }
      window.openInstantCheckout('prod_diya_01', 'store_artisan_01');
    `);
    await delay(1000);

    const test1Check = await evalScript(`
      (() => {
        const guestTabExists = document.getElementById('tab-btn-guest') !== null;
        const loginTabExists = document.getElementById('tab-btn-login') !== null;
        const regTabExists = document.getElementById('tab-btn-register') !== null;
        const stageAuthVisible = document.getElementById('checkout-stage-auth') && !document.getElementById('checkout-stage-auth').classList.contains('hidden');
        const loginEmailExists = document.getElementById('chk-login-email') !== null;
        const loginPassExists = document.getElementById('chk-login-password') !== null;
        return { guestTabExists, loginTabExists, regTabExists, stageAuthVisible, loginEmailExists, loginPassExists };
      })()
    `);
    console.log("  Test 1 Result:", test1Check);

    if (test1Check.guestTabExists) throw new Error("FAIL: tab-btn-guest must be completely removed!");
    if (!test1Check.loginTabExists || !test1Check.regTabExists) throw new Error("FAIL: Login & Register tabs required!");
    if (!test1Check.stageAuthVisible) throw new Error("FAIL: Stage 1 Auth view must be visible for unauthenticated user!");

    await captureScreenshot('verified_checkout_stage1_login_tab.png');

    // -------------------------------------------------------------------------
    // TEST 2: Switch to Register Tab
    // -------------------------------------------------------------------------
    console.log("\n[Test 2] Switching to Register New Account Tab...");
    await evalScript(`window.switchCheckoutTab('REGISTER');`);
    await delay(600);

    const test2Check = await evalScript(`
      (() => {
        const paneRegVisible = document.getElementById('checkout-pane-register') && !document.getElementById('checkout-pane-register').classList.contains('hidden');
        const paneLoginHidden = document.getElementById('checkout-pane-login')?.classList.contains('hidden');
        const nameInput = document.getElementById('chk-reg-name') !== null;
        const emailInput = document.getElementById('chk-reg-email') !== null;
        const phoneInput = document.getElementById('chk-reg-phone') !== null;
        const passInput = document.getElementById('chk-reg-password') !== null;
        return { paneRegVisible, paneLoginHidden, nameInput, emailInput, phoneInput, passInput };
      })()
    `);
    console.log("  Test 2 Result:", test2Check);
    if (!test2Check.paneRegVisible) throw new Error("FAIL: Register pane must be visible!");

    await captureScreenshot('verified_checkout_stage1_register_tab.png');

    // -------------------------------------------------------------------------
    // TEST 3: Register a Brand New Buyer & Verify Stage 2 Asks for Address
    // -------------------------------------------------------------------------
    console.log("\n[Test 3] Registering brand new buyer & checking Stage 2 asks for address...");
    const uniqueEmail = `rohan.singhal.${Date.now()}@example.com`;
    const regCallResult = await evalScript(`
      (async () => {
        document.getElementById('chk-reg-name').value = 'Rohan Singhal';
        document.getElementById('chk-reg-email').value = '${uniqueEmail}';
        document.getElementById('chk-reg-phone').value = '+91 98450 77889';
        document.getElementById('chk-reg-password').value = 'password123';
        await window.handleBuyerRegisterInCheckout();
        return {
          msg: document.getElementById('chk-reg-msg')?.innerText,
          btnText: document.getElementById('btn-chk-reg-text')?.innerText
        };
      })()
    `);
    console.log("  handleBuyerRegisterInCheckout output:", regCallResult);
    await delay(1500);

    const test3Check = await evalScript(`
      (() => {
        const stageAuthHidden = document.getElementById('checkout-stage-auth')?.classList.contains('hidden');
        const stageDetailsVisible = document.getElementById('checkout-stage-details') && !document.getElementById('checkout-stage-details').classList.contains('hidden');
        const authName = document.getElementById('chk-auth-user-name')?.innerText;
        const savedViewHidden = document.getElementById('saved-address-view')?.classList.contains('hidden');
        const newFormVisible = document.getElementById('new-address-form') && !document.getElementById('new-address-form').classList.contains('hidden');
        const geoBtnExists = document.getElementById('btn-auto-detect-geo') !== null;
        const countrySelect = document.getElementById('buyer-country') !== null;
        const citySelect = document.getElementById('buyer-city-select') !== null;
        const pinSelect = document.getElementById('buyer-pincode-select') !== null;
        const addrInput = document.getElementById('buyer-address') !== null;
        const payUpi = document.getElementById('pay-opt-upi') !== null;

        return {
          stageAuthHidden,
          stageDetailsVisible,
          authName,
          savedViewHidden,
          newFormVisible,
          geoBtnExists,
          countrySelect,
          citySelect,
          pinSelect,
          addrInput,
          payUpi
        };
      })()
    `);
    console.log("  Test 3 Result:", test3Check);
    if (!test3Check.stageDetailsVisible) throw new Error("FAIL: Stage 2 Details must be active!");
    if (!test3Check.newFormVisible) throw new Error("FAIL: New Address Form must be shown when buyer has no address!");

    await captureScreenshot('verified_checkout_stage2_ask_address_new_buyer.png');

    // -------------------------------------------------------------------------
    // TEST 4: Submit Order with Address and Verify Landing on User Dashboard
    // -------------------------------------------------------------------------
    console.log("\n[Test 4] Filling address, placing order & landing on User Dashboard...");
    await evalScript(`
      document.getElementById('buyer-address').value = 'Flat 502, Prestige Shantiniketan, ITPL Road';
      document.getElementById('buyer-city-select').value = 'Bengaluru';
      document.getElementById('buyer-city').value = 'Bengaluru';
      document.getElementById('buyer-pincode-select').value = '560038';
      document.getElementById('buyer-pincode').value = '560038';
      document.getElementById('buyer-save-addr-chk').checked = true;
      window.selectPaymentMode('UPI');
      window.handleInstantCheckoutSubmit();
    `);
    await delay(3000);

    const test4Check = await evalScript(`
      (() => {
        const url = window.location.href;
        const isDashboard = url.includes('/user/dashboard');
        const hasOrderBanner = document.getElementById('new-order-banner') && !document.getElementById('new-order-banner').classList.contains('hidden');
        const logoutBtnExists = document.getElementById('header-logout-btn') !== null;
        return { url, isDashboard, hasOrderBanner, logoutBtnExists };
      })()
    `);
    console.log("  Test 4 Result:", test4Check);
    if (!test4Check.isDashboard) throw new Error("FAIL: Must land on /user/dashboard!");

    await captureScreenshot('verified_checkout_landed_user_dashboard.png');

    // -------------------------------------------------------------------------
    // TEST 5: Open Checkout as Authenticated User with Saved Address (Auto-Population)
    // -------------------------------------------------------------------------
    console.log("\n[Test 5] Opening Instant Checkout as logged-in buyer with saved address...");
    await evalScript(`window.location.href = 'http://127.0.0.1:3000/';`);
    await delay(1500);

    await evalScript(`
      const ananya = {
        id: 'buyer_ananya_01',
        name: 'Ananya Deshmukh',
        email: 'ananya.deshmukh@craftindia.in',
        phone: '+91 98290 12345',
        addresses: [
          {
            id: 'addr_artisan_01',
            recipientName: 'Ananya Deshmukh',
            phone: '+91 98290 12345',
            addressLine1: 'Plot 42, Amer Road, Heritage Colony',
            addressLine2: 'Near Jal Mahal Viewpoint',
            landmark: 'Opp. Amber Fort Heritage Arc',
            city: 'Jaipur',
            state: 'Rajasthan',
            pincode: '302001',
            country: 'India 🇮🇳',
            isDefault: true
          }
        ]
      };
      localStorage.setItem('sellerhub_buyer_session', JSON.stringify(ananya));
      if (typeof window.renderHeaderBuyerSession === 'function') {
        window.renderHeaderBuyerSession();
      }
      window.openInstantCheckout('prod_diya_01', 'store_artisan_01');
    `);
    await delay(1000);

    const test5Check = await evalScript(`
      (() => {
        const stageAuthHidden = document.getElementById('checkout-stage-auth')?.classList.contains('hidden');
        const stageDetailsVisible = document.getElementById('checkout-stage-details') && !document.getElementById('checkout-stage-details').classList.contains('hidden');
        const savedViewVisible = document.getElementById('saved-address-view') && !document.getElementById('saved-address-view').classList.contains('hidden');
        const savedName = document.getElementById('saved-addr-name')?.innerText;
        const savedLine1 = document.getElementById('saved-addr-line1')?.innerText;
        const savedCityPin = document.getElementById('saved-addr-city-state-pin')?.innerText;
        const changeAddrBtn = document.getElementById('btn-toggle-change-addr') !== null;
        const totalAmount = document.getElementById('chk-summary-total')?.innerText;

        return {
          stageAuthHidden,
          stageDetailsVisible,
          savedViewVisible,
          savedName,
          savedLine1,
          savedCityPin,
          changeAddrBtn,
          totalAmount
        };
      })()
    `);
    console.log("  Test 5 Result:", test5Check);
    if (!test5Check.stageDetailsVisible) throw new Error("FAIL: Logged in buyer must land directly on Stage 2!");
    if (!test5Check.savedViewVisible) throw new Error("FAIL: Saved address view must be auto-populated!");
    if (!test5Check.savedName.includes('Ananya Deshmukh')) throw new Error("FAIL: Saved address recipient must be Ananya Deshmukh!");

    await captureScreenshot('verified_checkout_stage2_auto_populated_address.png');

    console.log("\n=================================================================");
    console.log("🎉 ALL TESTS PASSED! ZERO GUEST, LOGIN/REGISTER & AUTO-ADDRESS VERIFIED!");
    console.log("=================================================================\n");

    ws.close();
  } finally {
    chromeProc.kill();
  }
}

runVerification().catch(err => {
  console.error("Test failed with error:", err);
  process.exit(1);
});
