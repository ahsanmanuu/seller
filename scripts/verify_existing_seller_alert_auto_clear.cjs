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
  console.log("🔄 VERIFYING AUTO-CLEAR OF 'CREDENTIALS ALREADY EXIST' ALERT");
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

  const port = 9360;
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

    async function captureScreenshot(filename) {
      const shot = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const buffer = Buffer.from(shot.data, 'base64');
      const outPath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(outPath, buffer);
      console.log(`📸 Screenshot saved: ${filename}`);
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

    await sendCommand('Page.enable');
    await sendCommand('Runtime.enable');

    console.log("Navigating to http://127.0.0.1:3000/ ...");
    await navigateTo('http://127.0.0.1:3000/');

    // Step 1: Open Register New Store modal
    console.log("\n--- STEP 1: Open Register Store Modal ---");
    await evaluate(`window.toggleAuthModal('register')`);
    await delay(500);

    const isRegPanelOpen = await evaluate(`
      (() => {
        const modal = document.getElementById("auth-modal");
        const panel = document.getElementById("panel-register");
        return modal && !modal.classList.contains("hidden") && panel && !panel.classList.contains("hidden");
      })()
    `);
    assert(isRegPanelOpen, "Register modal panel is open");

    // Step 2: Type existing seller email
    console.log("\n--- STEP 2: Type Existing Seller Email (priya@artisancrafts.in) ---");
    await evaluate(`
      (() => {
        const emailInput = document.getElementById("reg-email");
        emailInput.value = "priya@artisancrafts.in";
        window.handleSellerEmailChange("priya@artisancrafts.in");
      })()
    `);
    // Wait for debounced check (350ms + network)
    await delay(700);

    const alertAfterExisting = await evaluate(`
      (() => {
        const alert = document.getElementById("reg-feedback-alert");
        return {
          visible: alert && !alert.classList.contains("hidden"),
          text: alert ? alert.innerText : "",
          html: alert ? alert.innerHTML : ""
        };
      })()
    `);
    assert(alertAfterExisting.visible, "Alert is visible for existing seller email");
    assert(
      alertAfterExisting.text.includes("Your credentials already exist! Please try to log in."),
      "Alert displays: 'Your credentials already exist! Please try to log in.'"
    );
    assert(
      alertAfterExisting.text.includes("ArtisanCrafts by Priya"),
      "Alert specifies existing store 'ArtisanCrafts by Priya'"
    );

    await captureScreenshot("verified_alert_shown_for_existing_seller.png");

    // Step 3: USER REMOVES EMAIL -> MUST BE AUTOMATICALLY GONE!
    console.log("\n--- STEP 3: User Removes Email (Empty / Cleared) -> Must Auto-Clear Alert ---");
    await evaluate(`
      (() => {
        const emailInput = document.getElementById("reg-email");
        emailInput.value = "";
        window.handleSellerEmailChange("");
      })()
    `);
    await delay(200);

    const alertAfterRemove = await evaluate(`
      (() => {
        const alert = document.getElementById("reg-feedback-alert");
        return {
          hidden: !alert || alert.classList.contains("hidden"),
          contentEmpty: !alert || alert.innerHTML.trim() === ""
        };
      })()
    `);
    assert(alertAfterRemove.hidden, "Alert is AUTOMATICALLY HIDDEN when user removes email");
    assert(alertAfterRemove.contentEmpty, "Alert content is completely cleared on email removal");

    await captureScreenshot("verified_alert_auto_cleared_on_email_remove.png");

    // Step 4: USER RETYPES A DIFFERENT / NEW EMAIL -> MUST REMAIN GONE!
    console.log("\n--- STEP 4: User Retypes Another Unused Email -> Must Remain Gone ---");
    const newUnusedEmail = `new.artisan.${Date.now()}@bharatcraft.in`;
    await evaluate(`
      (() => {
        const emailInput = document.getElementById("reg-email");
        emailInput.value = "${newUnusedEmail}";
        window.handleSellerEmailChange("${newUnusedEmail}");
      })()
    `);
    // Wait for debounce and check
    await delay(700);

    const alertAfterNewEmail = await evaluate(`
      (() => {
        const alert = document.getElementById("reg-feedback-alert");
        return {
          hidden: !alert || alert.classList.contains("hidden"),
          content: alert ? alert.innerHTML.trim() : ""
        };
      })()
    `);
    assert(alertAfterNewEmail.hidden, `Alert REMAINS AUTOMATICALLY GONE when typing unused email (${newUnusedEmail})`);
    assert(alertAfterNewEmail.content === "", "Alert container remains clean and empty");

    await captureScreenshot("verified_alert_remains_gone_for_new_email.png");

    // Step 5: User retypes an existing email again -> Alert reappears
    console.log("\n--- STEP 5: User Retypes Existing Email Again -> Alert Appears ---");
    await evaluate(`
      (() => {
        const emailInput = document.getElementById("reg-email");
        emailInput.value = "priya@artisancrafts.in";
        window.handleSellerEmailChange("priya@artisancrafts.in");
      })()
    `);
    await delay(700);

    const alertReappeared = await evaluate(`
      (() => {
        const alert = document.getElementById("reg-feedback-alert");
        return alert && !alert.classList.contains("hidden") && alert.innerText.includes("Your credentials already exist!");
      })()
    `);
    assert(alertReappeared, "Alert accurately reappears when existing email is typed back in");

    // Step 6: User starts modifying/backspacing -> Alert immediately disappears on first edit
    console.log("\n--- STEP 6: User Starts Modifying/Backspacing -> Alert Immediately Disappears ---");
    await evaluate(`
      (() => {
        const emailInput = document.getElementById("reg-email");
        emailInput.value = "priya@artisancrafts.";
        window.handleSellerEmailChange("priya@artisancrafts.");
      })()
    `);
    await delay(100);

    const alertImmediatelyGone = await evaluate(`
      (() => {
        const alert = document.getElementById("reg-feedback-alert");
        return alert && alert.classList.contains("hidden");
      })()
    `);
    assert(alertImmediatelyGone, "Alert immediately disappears on keystroke modification/backspacing");

  } catch (err) {
    console.error("Test execution exception:", err);
    failed++;
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }

  console.log(`\n======================================================`);
  console.log(`🎉 AUTO-CLEAR VERIFICATION: ${passed} PASSED, ${failed} FAILED`);
  console.log(`======================================================\n`);

  if (failed > 0) process.exit(1);
}

runVerification().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});

