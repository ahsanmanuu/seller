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
  console.log("🚀 VERIFYING LANDING PAGE USER SIGN IN VS SELLER SPLIT");
  console.log("=================================================================");

  const port = 9345;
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

    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      return res.result ? res.result.value : null;
    }

    async function captureScreenshot(filename) {
      const result = await send('Page.captureScreenshot', { format: 'png' });
      const buffer = Buffer.from(result.data, 'base64');
      const filepath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(filepath, buffer);
      console.log(`📸 Saved screenshot: ${filepath}`);
      return filepath;
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await delay(2000);

    // TEST 1: Clear session, verify clean initial state
    console.log("\n--- TEST 1: Initial Landing Page State ---");
    await evaluate(`(() => {
      localStorage.removeItem('sellerhub_buyer_session');
      localStorage.removeItem('sellerhub_latest_order_id');
      if (typeof window.initHeaderBuyerSession === 'function') window.initHeaderBuyerSession();
    })()`);
    await delay(300);

    const initialPillHidden = await evaluate(`document.getElementById('header-buyer-pill').classList.contains('hidden')`);
    const initialSigninVisible = await evaluate(`!document.getElementById('header-signin-btn').classList.contains('hidden')`);
    console.log(`   - Header buyer pill hidden: ${initialPillHidden}`);
    console.log(`   - Header sign in button visible: ${initialSigninVisible}`);

    // TEST 2: Click "Sign In" button in Header -> Opens User Login Modal
    console.log("\n--- TEST 2: Clicking Header 'Sign In' Button ---");
    await evaluate(`document.getElementById('header-signin-btn').click()`);
    await delay(600);

    const modalVisible = await evaluate(`!document.getElementById('auth-modal').classList.contains('hidden')`);
    const userWrapperVisible = await evaluate(`!document.getElementById('auth-wrapper-user').classList.contains('hidden')`);
    const sellerWrapperHidden = await evaluate(`document.getElementById('auth-wrapper-seller').classList.contains('hidden')`);
    const userTitle = await evaluate(`document.getElementById('user-auth-main-title').innerText`);
    const sellerCockpitInsideUser = await evaluate(`document.querySelectorAll('#auth-wrapper-user #auth-tab-seller').length`);

    console.log(`   - Auth Modal visible: ${modalVisible}`);
    console.log(`   - User Auth Wrapper visible: ${userWrapperVisible}`);
    console.log(`   - Seller Wrapper hidden: ${sellerWrapperHidden}`);
    console.log(`   - User Modal Title: "${userTitle}"`);
    console.log(`   - Seller Cockpit tabs inside User panel: ${sellerCockpitInsideUser} (should be 0)`);

    if (!modalVisible || !userWrapperVisible || !sellerWrapperHidden) {
      throw new Error("Failed: Sign In button did not open dedicated User Auth Wrapper!");
    }
    if (sellerCockpitInsideUser > 0) {
      throw new Error("Failed: Seller Cockpit tab was found inside User Auth modal!");
    }

    await captureScreenshot('verified_landing_user_signin_modal.png');

    // TEST 3: Switch to "Register User" tab inside User modal
    console.log("\n--- TEST 3: User Registration Tab in Modal ---");
    await evaluate(`window.switchUserAuthTab('register')`);
    await delay(400);

    const userRegPanelVisible = await evaluate(`!document.getElementById('panel-user-register').classList.contains('hidden')`);
    const userSigninPanelHidden = await evaluate(`document.getElementById('panel-user-signin').classList.contains('hidden')`);
    const userRegTitle = await evaluate(`document.getElementById('user-auth-main-title').innerText`);

    console.log(`   - User Register panel visible: ${userRegPanelVisible}`);
    console.log(`   - User Sign In panel hidden: ${userSigninPanelHidden}`);
    console.log(`   - Modal Title in Register mode: "${userRegTitle}"`);

    if (!userRegPanelVisible || !userSigninPanelHidden) {
      throw new Error("Failed to switch to user register tab");
    }

    await captureScreenshot('verified_landing_user_register_modal.png');

    // TEST 4: Switch back to Sign In and Quick-fill Demo Buyer
    console.log("\n--- TEST 4: Quick-fill Demo & User Sign In ---");
    await evaluate(`window.switchUserAuthTab('signin')`);
    await delay(300);
    await evaluate(`window.quickFillBuyerCredentials()`);
    await delay(300);

    const emailVal = await evaluate(`document.getElementById('user-auth-email').value`);
    const passVal = await evaluate(`document.getElementById('user-auth-password').value`);
    console.log(`   - Demo credentials loaded: ${emailVal} / ${passVal}`);

    // Trigger Login
    await evaluate(`window.handleUserAuthLogin()`);
    await delay(1500);

    const savedSessionRaw = await evaluate(`localStorage.getItem('sellerhub_buyer_session')`);
    console.log(`   - Buyer session saved in localStorage: ${!!savedSessionRaw}`);
    if (!savedSessionRaw) {
      throw new Error("Failed: Buyer session was not saved on login!");
    }

    const savedSession = JSON.parse(savedSessionRaw);
    console.log(`   - Authenticated Buyer: ${savedSession.name} (${savedSession.email})`);

    await captureScreenshot('verified_landing_user_authenticated.png');

    // TEST 5: Return to Landing Page, verify Header shows Buyer Account Pill
    console.log("\n--- TEST 5: Verify Header State for Authenticated Buyer ---");
    await evaluate(`window.location.href = 'http://127.0.0.1:3000/'`);
    await delay(2000);

    const buyerPillText = await evaluate(`document.getElementById('header-buyer-name').innerText`);
    const buyerPillVisible = await evaluate(`!document.getElementById('header-buyer-pill').classList.contains('hidden')`);
    const signinBtnHidden = await evaluate(`document.getElementById('header-signin-btn').classList.contains('hidden')`);

    console.log(`   - Header buyer pill visible: ${buyerPillVisible}`);
    console.log(`   - Header buyer name: "${buyerPillText}"`);
    console.log(`   - Header sign in button hidden: ${signinBtnHidden}`);

    if (!buyerPillVisible || !signinBtnHidden) {
      throw new Error("Failed: Header did not reflect authenticated buyer state!");
    }

    // TEST 6: Sign Out Buyer
    console.log("\n--- TEST 6: Buyer Sign Out ---");
    await evaluate(`window.handleHeaderBuyerLogout()`);
    await delay(400);

    const signinVisibleAfterLogout = await evaluate(`!document.getElementById('header-signin-btn').classList.contains('hidden')`);
    console.log(`   - Header sign in button visible after logout: ${signinVisibleAfterLogout}`);
    if (!signinVisibleAfterLogout) {
      throw new Error("Failed: Sign In button was not restored after buyer logout!");
    }

    // TEST 7: Test "Create Store" button opens Seller Portal (Merchant Registration & Seller Login)
    console.log("\n--- TEST 7: Click 'Create Store' CTA -> Opens Merchant Portal ---");
    await evaluate(`document.getElementById('header-cta-btn').click()`);
    await delay(600);

    const sellerWrapperVisibleFromCta = await evaluate(`!document.getElementById('auth-wrapper-seller').classList.contains('hidden')`);
    const userWrapperHiddenFromCta = await evaluate(`document.getElementById('auth-wrapper-user').classList.contains('hidden')`);
    const sellerModalTitle = await evaluate(`document.getElementById('auth-main-title').innerText`);

    console.log(`   - Seller Wrapper visible from Create Store: ${sellerWrapperVisibleFromCta}`);
    console.log(`   - User Wrapper hidden from Create Store: ${userWrapperHiddenFromCta}`);
    console.log(`   - Seller Modal Title: "${sellerModalTitle}"`);

    if (!sellerWrapperVisibleFromCta || !userWrapperHiddenFromCta) {
      throw new Error("Failed: Create Store did not open dedicated Seller Wrapper!");
    }

    // Verify Seller can also switch to Sign In (Seller Cockpit / Master Admin)
    await evaluate(`window.switchAuthModalTab('signin')`);
    await delay(300);

    const sellerCockpitVisible = await evaluate(`!document.getElementById('auth-tab-seller').classList.contains('hidden')`);
    const masterAdminVisible = await evaluate(`!document.getElementById('auth-tab-admin').classList.contains('hidden')`);

    console.log(`   - Seller Cockpit option available in Merchant Portal: ${sellerCockpitVisible}`);
    console.log(`   - Master Admin option available in Merchant Portal: ${masterAdminVisible}`);

    if (!sellerCockpitVisible || !masterAdminVisible) {
      throw new Error("Failed: Seller Cockpit or Master Admin options missing from Merchant Portal!");
    }

    await captureScreenshot('verified_landing_seller_portal_from_create_store.png');

    console.log("\n=================================================================");
    console.log("🎉 ALL VERIFICATION CHECKS PASSED WITH 100% SUCCESS!");
    console.log("=================================================================");

  } catch (err) {
    console.error("❌ Verification failed:", err);
    process.exitCode = 1;
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}

runVerification();
