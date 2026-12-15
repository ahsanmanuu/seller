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
  console.log("🔒 VERIFYING EXISTING SELLER STORE CREATION BLOCKED & LOGIN ALERT");
  console.log("=================================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  // =========================================================================
  // PART 1: REST API VERIFICATION
  // =========================================================================
  console.log("\n--- Part 1: API Route & Validation Verification ---");
  try {
    // 1.1 Check existing email via GET /api/seller/check-exists
    const checkRes1 = await fetch("http://127.0.0.1:3000/api/seller/check-exists?email=priya@artisancrafts.in");
    const checkData1 = await checkRes1.json();
    assert(checkRes1.ok && checkData1.exists === true, "GET /api/seller/check-exists detects existing email priya@artisancrafts.in");
    assert(checkData1.message === "Your credentials already exist! Please try to log in.", "API returns exact message: 'Your credentials already exist! Please try to log in.'");
    assert(checkData1.storeName === "ArtisanCrafts by Priya", `API accurately resolved store '${checkData1.storeName}'`);

    // 1.2 Check existing phone via GET /api/seller/check-exists
    const checkRes2 = await fetch("http://127.0.0.1:3000/api/seller/check-exists?phone=9822399887");
    const checkData2 = await checkRes2.json();
    assert(checkRes2.ok && checkData2.exists === true, "GET /api/seller/check-exists detects existing mobile 9822399887");

    // 1.3 Check non-existing email
    const nonExistentEmail = `new.merchant.${Date.now()}@example.in`;
    const checkRes3 = await fetch(`http://127.0.0.1:3000/api/seller/check-exists?email=${nonExistentEmail}`);
    const checkData3 = await checkRes3.json();
    assert(checkRes3.ok && checkData3.exists === false, `GET /api/seller/check-exists returns false for unused email ${nonExistentEmail}`);

    // Read initial stores count
    const initialStoresRes = await fetch("http://127.0.0.1:3000/api/seller/stores");
    const initialStores = await initialStoresRes.json();
    const initialCount = Array.isArray(initialStores) ? initialStores.length : 0;

    // 1.4 Attempt store creation with existing seller email -> MUST return HTTP 409
    const regRes = await fetch("http://127.0.0.1:3000/api/seller/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeName: "Duplicate Craft Emporium",
        email: "priya@artisancrafts.in",
        mobile: "+91 9999988888",
        password: "secretPassword123",
        confirmPassword: "secretPassword123",
        agreementAccepted: true,
        agreementAcceptedAt: new Date().toISOString()
      })
    });
    const regData = await regRes.json();
    assert(regRes.status === 409, `POST /api/seller/auth/register returned HTTP 409 Conflict (got: ${regRes.status})`);
    assert(regData.alreadyExists === true, "Response payload contains alreadyExists: true");
    assert(regData.error === "Your credentials already exist! Please try to log in.", "Response payload contains exact alert error message");
    assert(regData.code === "SELLER_ALREADY_EXISTS", "Response error code is SELLER_ALREADY_EXISTS");

    // 1.5 Verify that no store was created in DB
    const afterStoresRes = await fetch("http://127.0.0.1:3000/api/seller/stores");
    const afterStores = await afterStoresRes.json();
    const afterCount = Array.isArray(afterStores) ? afterStores.length : 0;
    assert(afterCount === initialCount, `Store count remained unchanged (${initialCount} stores) - duplicate store blocked completely`);

  } catch (err) {
    console.error("API test exception:", err);
    failed++;
  }

  // =========================================================================
  // PART 2: CHROME CDP INTERACTIVE UI WORKFLOW
  // =========================================================================
  console.log("\n--- Part 2: Headless Chrome CDP UI Workflow ---");
  const port = 9355;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,960',
    '--disable-gpu',
    'http://127.0.0.1:3000/'
  ];

  console.log(`Launching Chrome on port ${port}...`);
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
      for (let i = 0; i < 50; i++) {
        await delay(100);
        const readyState = await evaluate('document.readyState').catch(() => 'loading');
        const hasToggle = await evaluate('typeof window.toggleAuthModal === "function"').catch(() => false);
        if (readyState === 'complete' && hasToggle) break;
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

    console.log("Navigating to Landing Page http://127.0.0.1:3000/ ...");
    await navigateTo('http://127.0.0.1:3000/');

    // Open seller registration modal via "Create Store" button
    console.log("Opening Seller Registration modal via window.toggleAuthModal('register')...");
    await evaluate(`window.toggleAuthModal('register')`);
    await delay(600);

    const isRegPanelOpen = await evaluate(`
      (() => {
        const modal = document.getElementById("auth-modal");
        const panel = document.getElementById("panel-register");
        return modal && !modal.classList.contains("hidden") && panel && !panel.classList.contains("hidden");
      })()
    `);
    assert(isRegPanelOpen, "Seller Registration modal ('#panel-register') opened successfully");

    // Populate registration form with existing seller credentials
    console.log("Filling form with existing seller credentials (priya@artisancrafts.in)...");
    await evaluate(`
      (() => {
        const nameInput = document.getElementById("reg-store-name");
        const emailInput = document.getElementById("reg-email");
        const mobileInput = document.getElementById("reg-mobile");
        const passInput = document.getElementById("reg-password");
        const confPassInput = document.getElementById("reg-confirm-password");
        if (nameInput) nameInput.value = "Priya's Duplicate Store";
        if (emailInput) emailInput.value = "priya@artisancrafts.in";
        if (mobileInput) mobileInput.value = "9822399887";
        if (passInput) passInput.value = "SecurePass#123";
        if (confPassInput) confPassInput.value = "SecurePass#123";
        window.validatePasswordMatch();
      })()
    `);

    // Test Proactive Live Check on Blur
    console.log("Triggering live proactive check on email blur...");
    await evaluate(`window.checkSellerExistsLive()`);
    await delay(800);

    const liveAlertInfo = await evaluate(`
      (() => {
        const alert = document.getElementById("reg-feedback-alert");
        if (!alert) return null;
        return {
          visible: !alert.classList.contains("hidden"),
          text: alert.innerText,
          html: alert.innerHTML,
          hasBtn: !!alert.querySelector("button")
        };
      })()
    `);

    assert(liveAlertInfo && liveAlertInfo.visible, "Proactive alert is visible after checking existing credentials");
    assert(
      liveAlertInfo && liveAlertInfo.text.includes("Your credentials already exist! Please try to log in."),
      "Alert explicitly announces: 'Your credentials already exist! Please try to log in.'"
    );
    assert(liveAlertInfo && liveAlertInfo.hasBtn, "Alert contains interactive login redirection button");

    // Capture screenshot of the blocked registration alert
    await captureScreenshot("verified_existing_seller_blocked_alert.png");

    // Now test form submission attempt to ensure it blocks submission and preserves alert
    console.log("Testing form submission attempt with agreement checked...");
    await evaluate(`
      (() => {
        if (typeof window.acceptMerchantAgreement === "function") {
          window.acceptMerchantAgreement();
        }
      })()
    `);
    await delay(300);

    await evaluate(`
      (() => {
        const form = document.getElementById("seller-registration-form");
        if (form) {
          form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
        }
      })()
    `);
    await delay(1000);

    const postSubmitAlert = await evaluate(`
      (() => {
        const alert = document.getElementById("reg-feedback-alert");
        return {
          visible: alert && !alert.classList.contains("hidden"),
          text: alert ? alert.innerText : ""
        };
      })()
    `);
    assert(postSubmitAlert.visible, "Alert remains visible after blocked submission attempt");
    assert(
      postSubmitAlert.text.includes("Your credentials already exist! Please try to log in."),
      "Alert still displays: 'Your credentials already exist! Please try to log in.'"
    );

    // Click the button inside the alert: "Go to Sign In & Enter Seller Cockpit →"
    console.log("Clicking 'Go to Sign In & Enter Seller Cockpit →' button inside alert...");
    await evaluate(`
      (() => {
        const alert = document.getElementById("reg-feedback-alert");
        const btn = alert ? alert.querySelector("button") : null;
        if (btn) btn.click();
      })()
    `);
    await delay(600);

    // Verify seamless transition to Seller Sign In
    const signinStatus = await evaluate(`
      (() => {
        const panelSignin = document.getElementById("panel-signin");
        const panelRegister = document.getElementById("panel-register");
        const emailInput = document.getElementById("auth-email");
        const passInput = document.getElementById("auth-password");
        const tabSeller = document.getElementById("auth-tab-seller");
        return {
          signinVisible: panelSignin && !panelSignin.classList.contains("hidden"),
          registerHidden: panelRegister && panelRegister.classList.contains("hidden"),
          isSellerTabActive: tabSeller && tabSeller.classList.contains("bg-indigo-600"),
          prefilledEmail: emailInput ? emailInput.value : "",
          isPasswordEmpty: passInput ? passInput.value === "" : false,
          isPasswordFocused: document.activeElement === passInput
        };
      })()
    `);

    assert(signinStatus.signinVisible, "Seamlessly switched to Sign In panel ('#panel-signin')");
    assert(signinStatus.registerHidden, "Registration panel ('#panel-register') is now hidden");
    assert(signinStatus.isSellerTabActive, "Seller Cockpit role is active");
    assert(signinStatus.prefilledEmail === "priya@artisancrafts.in", `Email successfully pre-filled into login form (${signinStatus.prefilledEmail})`);
    assert(signinStatus.isPasswordFocused, "Password input field is focused for immediate login");

    // Capture screenshot of the switched Sign In panel with pre-filled email
    await captureScreenshot("verified_switched_to_seller_signin.png");

  } catch (err) {
    console.error("Browser CDP test exception:", err);
    failed++;
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }

  console.log(`\n======================================================`);
  console.log(`🎉 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`======================================================\n`);

  if (failed > 0) process.exit(1);
}

runVerification().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
