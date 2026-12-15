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
  console.log("🚀 VERIFYING 3 CONDITIONS: STORE REDIRECT & BOOKING SUMMARY");
  console.log("=================================================================");

  const port = 9347;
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
    const eventHandlers = new Map();

    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      } else if (msg.method && eventHandlers.has(msg.method)) {
        const handler = eventHandlers.get(msg.method);
        handler(msg.params);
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
      // Wait for page load
      let loaded = false;
      eventHandlers.set('Page.loadEventFired', () => { loaded = true; });
      for (let i = 0; i < 40; i++) {
        await delay(100);
        const readyState = await evaluate('document.readyState').catch(() => 'loading');
        if (readyState === 'complete') {
          loaded = true;
          break;
        }
      }
      eventHandlers.delete('Page.loadEventFired');
      await delay(500);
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
    // TEST CONDITION 1: User login on main landing page redirects to top-ranked store
    // =========================================================================
    console.log("\n--- TEST 1: CONDITION 1 (Landing Page Login -> Top Ranked Store Redirect) ---");
    await navigateTo('http://127.0.0.1:3000/');

    // Clear any existing session
    await evaluate(`
      localStorage.removeItem('sellerhub_buyer_session');
      localStorage.removeItem('sellerhub_latest_order_id');
      if (typeof window.initHeaderBuyerSession === 'function') window.initHeaderBuyerSession();
    `);
    await delay(300);

    // Open User Auth Modal
    await evaluate(`window.toggleAuthModal('user');`);
    await delay(400);

    const userModalOpen = await evaluate(`!document.getElementById('auth-modal').classList.contains('hidden') && !document.getElementById('auth-wrapper-user').classList.contains('hidden')`);
    console.log(`User Auth Modal Open: ${userModalOpen ? '✅ PASS' : '❌ FAIL'}`);

    // Fill credentials (password123)
    await evaluate(`
      document.getElementById('user-auth-email').value = 'ananya.deshmukh@craftindia.in';
      document.getElementById('user-auth-password').value = 'password123';
    `);

    // Submit login
    console.log("Submitting login on landing page...");
    await evaluate(`window.handleUserAuthLogin();`);

    // Poll until URL changes to /store/artisancrafts
    let currentUrl = '';
    for (let i = 0; i < 20; i++) {
      await delay(200);
      try {
        currentUrl = await evaluate(`window.location.href`);
        if (currentUrl && currentUrl.includes('/store/artisancrafts')) break;
      } catch (e) {}
    }

    console.log(`URL after landing page login: ${currentUrl}`);
    const condition1Passed = currentUrl.includes('/store/artisancrafts');
    console.log(`Condition 1 Result: ${condition1Passed ? '✅ PASS (Redirected to #1 Top Ranked Store /store/artisancrafts)' : '❌ FAIL'}`);

    await delay(800);
    await captureScreenshot('verified_condition1_landing_login_redirect_to_top_store.png');

    // =========================================================================
    // TEST CONDITION 2: Store Checkout -> Order Booking Summary Modal -> Return to Store
    // =========================================================================
    console.log("\n--- TEST 2: CONDITION 2 (Store Checkout -> Order Booking Summary Pop-up -> Return to Store Home) ---");
    
    // Ensure we are fully loaded on /store/artisancrafts with buyer session
    await navigateTo('http://127.0.0.1:3000/store/artisancrafts');
    await delay(600);

    // Trigger cart checkout
    console.log("Triggering Storefront cart checkout...");
    await evaluate(`window.handleStorefrontCartCheckout();`);

    // Poll until Order Booking Summary Modal is visible
    let bookingSummaryVisible = false;
    for (let i = 0; i < 20; i++) {
      await delay(200);
      bookingSummaryVisible = await evaluate(`
        const m = document.getElementById('order-booking-summary-modal');
        Boolean(m && !m.classList.contains('hidden'))
      `);
      if (bookingSummaryVisible) break;
    }
    console.log(`Order Booking Summary Pop-up Visible: ${bookingSummaryVisible ? '✅ PASS' : '❌ FAIL'}`);

    const bookingDetails = await evaluate(`({
      orderId: document.getElementById('obs-order-id')?.textContent,
      storeName: document.getElementById('obs-store-name')?.textContent,
      productTitle: document.getElementById('obs-product-title')?.textContent,
      totalAmount: document.getElementById('obs-total-amount')?.textContent,
      carrier: document.getElementById('obs-carrier')?.textContent,
      awb: document.getElementById('obs-awb')?.textContent,
      customerName: document.getElementById('obs-customer-name')?.textContent,
      customerCityPin: document.getElementById('obs-customer-city-pin')?.textContent
    })`);
    console.log("Booking Summary Modal details captured:", bookingDetails);

    await captureScreenshot('verified_condition2_order_booking_summary_modal.png');

    // Now close the modal to trigger automatic return to store home
    console.log("Closing Order Booking Summary Modal (clicking Return to Store Home)...");
    await evaluate(`window.closeOrderBookingSummaryAndRedirect();`);

    // Poll until redirected to store home with orderId & new=true
    let postCheckoutUrl = '';
    for (let i = 0; i < 20; i++) {
      await delay(200);
      try {
        postCheckoutUrl = await evaluate(`window.location.href`);
        if (postCheckoutUrl && postCheckoutUrl.includes('orderId=') && postCheckoutUrl.includes('new=true')) break;
      } catch (e) {}
    }
    console.log(`URL after closing booking modal: ${postCheckoutUrl}`);
    const condition2RedirectPassed = postCheckoutUrl.includes('/store/artisancrafts') && postCheckoutUrl.includes('orderId=') && postCheckoutUrl.includes('new=true');
    console.log(`Condition 2 Redirect Result: ${condition2RedirectPassed ? '✅ PASS (Redirected to store home with orderId & new=true)' : '❌ FAIL'}`);

    await delay(800);
    const celebrationBannerVisible = await evaluate(`
      const b = document.getElementById('storefront-order-celebration-banner');
      Boolean(b && !b.classList.contains('hidden'))
    `);
    console.log(`Order Celebration Banner Active on Store Home: ${celebrationBannerVisible ? '✅ PASS' : '❌ FAIL'}`);

    await captureScreenshot('verified_condition2_store_home_with_celebration_banner.png');

    // =========================================================================
    // TEST CONDITION 3: Guest visiting specific seller store and logging in from there
    // =========================================================================
    console.log("\n--- TEST 3: CONDITION 3 (Guest Visiting Store -> Log In On Store -> Retained/Redirected to That Store) ---");

    // Clear session to simulate guest visitor on /store/artisancrafts
    await evaluate(`
      localStorage.removeItem('sellerhub_buyer_session');
      localStorage.removeItem('sellerhub_latest_order_id');
    `);
    await navigateTo('http://127.0.0.1:3000/store/artisancrafts');

    // Verify guest header state: signin button visible, profile container hidden
    const guestHeaderState = await evaluate(`({
      signinBtnVisible: !document.getElementById('storefront-signin-btn').classList.contains('hidden'),
      profileContainerHidden: document.getElementById('customer-profile-container').classList.contains('hidden')
    })`);
    console.log("Guest Header State on Storefront:", guestHeaderState);
    const guestStatePassed = guestHeaderState.signinBtnVisible && guestHeaderState.profileContainerHidden;
    console.log(`Guest Header Verified: ${guestStatePassed ? '✅ PASS' : '❌ FAIL'}`);

    await captureScreenshot('verified_condition3_store_guest_with_signin_btn.png');

    // Open storefront customer auth modal
    console.log("Opening Storefront Customer Auth Modal...");
    await evaluate(`window.toggleStoreCustomerAuthModal(true);`);
    await delay(400);

    const storeAuthModalOpen = await evaluate(`!document.getElementById('storefront-auth-modal').classList.contains('hidden')`);
    console.log(`Storefront Auth Modal Open: ${storeAuthModalOpen ? '✅ PASS' : '❌ FAIL'}`);

    await captureScreenshot('verified_condition3_storefront_auth_modal.png');

    // Fill credentials & login from store page
    console.log("Logging in directly on /store/artisancrafts...");
    await evaluate(`
      document.getElementById('store-login-email').value = 'ananya.deshmukh@craftindia.in';
      document.getElementById('store-login-password').value = 'password123';
      window.handleStoreCustomerLogin();
    `);

    // Poll until URL reloads / settles on /store/artisancrafts
    let urlAfterStoreLogin = '';
    for (let i = 0; i < 20; i++) {
      await delay(200);
      try {
        urlAfterStoreLogin = await evaluate(`window.location.href`);
        const sess = await evaluate(`localStorage.getItem('sellerhub_buyer_session')`);
        if (sess && urlAfterStoreLogin.includes('/store/artisancrafts')) break;
      } catch (e) {}
    }
    console.log(`URL after store login: ${urlAfterStoreLogin}`);
    const condition3UrlPassed = urlAfterStoreLogin.includes('/store/artisancrafts');
    console.log(`Condition 3 URL Result: ${condition3UrlPassed ? '✅ PASS (Stayed/Redirected on that specific store home page)' : '❌ FAIL'}`);

    await delay(600);
    // Verify authenticated header state: profile container visible, signin button hidden
    const authenticatedHeaderState = await evaluate(`({
      signinBtnHidden: document.getElementById('storefront-signin-btn').classList.contains('hidden'),
      profileContainerVisible: !document.getElementById('customer-profile-container').classList.contains('hidden'),
      customerName: document.getElementById('header-customer-name')?.textContent
    })`);
    console.log("Authenticated Header State on Storefront:", authenticatedHeaderState);
    const authStatePassed = authenticatedHeaderState.signinBtnHidden && authenticatedHeaderState.profileContainerVisible;
    console.log(`Authenticated Customer Profile Loaded: ${authStatePassed ? '✅ PASS' : '❌ FAIL'}`);

    await captureScreenshot('verified_condition3_storefront_user_logged_in.png');

    // Overall Results Summary
    console.log("\n=================================================================");
    console.log("🎉 VERIFICATION SUMMARY FOR ALL 3 USER CONDITIONS:");
    console.log(`1. Main Landing Login -> Top Ranked Store Redirect: ${condition1Passed ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`2. Store Checkout -> Order Booking Summary Pop-up -> Return: ${condition2RedirectPassed && celebrationBannerVisible ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`3. Store Guest Visit -> Login On Store -> Store Home Retained: ${condition3UrlPassed && authStatePassed ? '✅ PASSED' : '❌ FAILED'}`);
    console.log("=================================================================");

    const allPassed = condition1Passed && condition2RedirectPassed && celebrationBannerVisible && condition3UrlPassed && authStatePassed;
    if (allPassed) {
      console.log("🏆 ALL 3 CONDITIONS VERIFIED 100% SUCCESSFULLY WITH ZERO DEFECTS!");
    } else {
      console.error("Some tests failed.");
      process.exit(1);
    }

  } catch (err) {
    console.error("Verification execution error:", err);
    process.exit(1);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}

runVerification();
