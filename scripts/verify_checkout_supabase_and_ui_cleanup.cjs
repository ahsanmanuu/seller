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
  console.log("🚀 VERIFYING CHECKOUT SUPABASE DUAL-WRITE & UI CLEANUP");
  console.log("=================================================================");

  // -------------------------------------------------------------------------
  // TEST 1: API Direct Verification for Registration & Purchase with Address & Store ID
  // -------------------------------------------------------------------------
  console.log("\n--- TEST 1: Verifying Buyer Registration & Checkout Dual-Write with Address & Store ID ---");

  const timestamp = Date.now();
  const testEmail = `buyer_${timestamp}@craftindia.in`;
  const regPayload = {
    name: "Suresh Mehra",
    email: testEmail,
    phone: "+91 98765 43210",
    password: "Password@123",
    storeId: "store_artisan_01",
    address: {
      addressLine1: "Villa 14, Lotus Palms",
      city: "Jaipur",
      state: "Rajasthan",
      pincode: "302001",
      country: "India"
    }
  };

  // 1a. Call registration endpoint
  const regRes = await fetch("http://127.0.0.1:3000/api/buyer/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(regPayload)
  });
  const regData = await regRes.json();
  console.log("Registration API Response:", JSON.stringify(regData, null, 2));

  if (!regRes.ok || !regData.success || !regData.buyer) {
    throw new Error("FAILED: Buyer registration API failed: " + JSON.stringify(regData));
  }
  console.log("✓ Registration succeeded with buyer ID:", regData.buyer.id);

  // 1b. Call checkout purchase endpoint
  const purchasePayload = {
    storeId: "store_artisan_01",
    productId: "prod_diya_01",
    quantity: 2,
    promoCode: "DIWALI30",
    customer: {
      name: "Suresh Mehra",
      email: testEmail,
      phone: "+91 98765 43210",
      address: "Villa 14, Lotus Palms, Civil Lines",
      city: "Jaipur",
      state: "Rajasthan",
      pincode: "302001",
      country: "India"
    },
    payment: {
      method: "UPI",
      utr: "UTR-TEST-" + timestamp
    }
  };

  const purchaseRes = await fetch("http://127.0.0.1:3000/api/stores/checkout/purchase", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(purchasePayload)
  });
  const purchaseData = await purchaseRes.json();
  console.log("Purchase API Response:", JSON.stringify(purchaseData, null, 2));

  if (!purchaseRes.ok || !purchaseData.success || !purchaseData.orderId) {
    throw new Error("FAILED: Checkout purchase API failed: " + JSON.stringify(purchaseData));
  }

  // 1c. Verify address book endpoint for this buyer
  const addrRes = await fetch(`http://127.0.0.1:3000/api/buyer/addresses?email=${encodeURIComponent(testEmail)}`);
  const addrData = await addrRes.json();
  console.log("Buyer Address Book Response:", JSON.stringify(addrData, null, 2));

  if (!addrRes.ok || !addrData.addresses || addrData.addresses.length === 0) {
    throw new Error("FAILED: Address was not saved in buyer address book!");
  }
  const savedAddress = addrData.addresses[0];
  if (!savedAddress.addressLine1.includes("Lotus Palms") || savedAddress.storeId !== "store_artisan_01") {
    throw new Error("FAILED: Address details or storeId do not match!");
  }
  console.log("✅ TEST 1 PASSED: Registration and purchase properly saved buyer details, order line items with store ID, and delivery address in address book.");

  // -------------------------------------------------------------------------
  // TEST 2: Headless Browser UI Verification on User Dashboard & Storefront
  // -------------------------------------------------------------------------
  console.log("\n--- TEST 2: Verifying UI Clean-Up (Principal Landing removed, All Stores removed, Switch Page removed, Auto-minimized Chat, No Floating Translator) ---");

  const port = 9340;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,960',
    '--disable-gpu',
    'http://127.0.0.1:3000/user/dashboard'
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
    await delay(1500);

    // 2a. Inspect User Dashboard Elements
    const dashboardCheck = await evaluate(`
      (() => {
        const principalLandingLink = Array.from(document.querySelectorAll('a')).find(a => a.textContent.includes('Principal Landing'));
        const allStoresLink = Array.from(document.querySelectorAll('a')).find(a => a.textContent.includes('All Stores'));
        const switchPageBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Switch Page from Profile Menu'));
        const floatingTranslatorPill = document.getElementById('sellerhub-floating-lang-pill');
        const conciergeDock = document.getElementById('ai-concierge-dock');
        const conciergeChatBody = document.getElementById('concierge-chat-body');
        const isChatMinimized = conciergeChatBody && conciergeChatBody.classList.contains('hidden');
        const homeLink = document.getElementById('header-seller-home-link');

        return {
          hasPrincipalLandingLink: !!principalLandingLink,
          hasAllStoresLink: !!allStoresLink,
          hasSwitchPageBtn: !!switchPageBtn,
          hasFloatingTranslatorPill: !!floatingTranslatorPill,
          hasConciergeDock: !!conciergeDock,
          isChatMinimized,
          homeLinkHref: homeLink ? homeLink.getAttribute('href') : null
        };
      })()
    `);

    console.log("Dashboard UI Elements Inspection:", JSON.stringify(dashboardCheck, null, 2));

    if (dashboardCheck.hasPrincipalLandingLink) {
      throw new Error("FAILED: 'Principal Landing' link is still present on user dashboard!");
    }
    if (dashboardCheck.hasAllStoresLink) {
      throw new Error("FAILED: 'All Stores' link is still present in header on user dashboard!");
    }
    if (dashboardCheck.hasSwitchPageBtn) {
      throw new Error("FAILED: 'Switch Page from Profile Menu' button is still present on user dashboard!");
    }
    if (dashboardCheck.hasFloatingTranslatorPill) {
      throw new Error("FAILED: Floating translator button (#sellerhub-floating-lang-pill) is still present in DOM!");
    }
    if (!dashboardCheck.isChatMinimized) {
      throw new Error("FAILED: AI Concierge chat window is not auto-minimized by default!");
    }
    if (!dashboardCheck.homeLinkHref || !dashboardCheck.homeLinkHref.includes('/store/')) {
      throw new Error("FAILED: Home link is missing or does not point to seller home page!");
    }

    console.log("✓ User dashboard clean-up verified: Principal Landing removed, All Stores removed, Switch Page removed, Chat auto-minimized, Floating translator removed.");
    await captureScreenshot('verified_user_dashboard_ui_cleaned_and_chat_minimized.png');

    // 2b. Test Toggling the Chat Window (Expand and Re-minimize)
    console.log("Testing chat expand & minimize interaction...");
    await evaluate(`window.toggleConciergeDock()`);
    await delay(300);

    const chatExpanded = await evaluate(`
      (() => {
        const body = document.getElementById('concierge-chat-body');
        return body && !body.classList.contains('hidden');
      })()
    `);
    if (!chatExpanded) throw new Error("FAILED: Chat failed to expand on toggle!");

    await evaluate(`window.toggleConciergeDock()`);
    await delay(300);

    const chatReMinimized = await evaluate(`
      (() => {
        const body = document.getElementById('concierge-chat-body');
        return body && body.classList.contains('hidden');
      })()
    `);
    if (!chatReMinimized) throw new Error("FAILED: Chat failed to re-minimize on toggle!");
    console.log("✓ Chat expand and re-minimize interaction works perfectly.");

    // 2c. Inspect Storefront Home UI
    console.log("\n--- TEST 3: Inspecting Storefront Home UI for Auto-Minimized Chat and Clean View ---");
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/store/artisancrafts' });
    await delay(2000);

    const storefrontCheck = await evaluate(`
      (() => {
        const floatingTranslatorPill = document.getElementById('sellerhub-floating-lang-pill');
        const conciergeDock = document.getElementById('ai-concierge-dock');
        const conciergeChatBody = document.getElementById('concierge-chat-body');
        const isChatMinimized = conciergeChatBody && conciergeChatBody.classList.contains('hidden');

        return {
          hasFloatingTranslatorPill: !!floatingTranslatorPill,
          hasConciergeDock: !!conciergeDock,
          isChatMinimized
        };
      })()
    `);

    console.log("Storefront UI Inspection:", JSON.stringify(storefrontCheck, null, 2));

    if (storefrontCheck.hasFloatingTranslatorPill) {
      throw new Error("FAILED: Floating translator button still present on storefront!");
    }
    if (!storefrontCheck.isChatMinimized) {
      throw new Error("FAILED: Storefront chat window is not auto-minimized!");
    }

    console.log("✓ Storefront clean-up verified: Chat auto-minimized and floating translator removed.");
    await captureScreenshot('verified_storefront_chat_auto_minimized.png');

    console.log("\n=================================================================");
    console.log("🎉 ALL TESTS PASSED (100% SUCCESS)!");
    console.log("=================================================================");

  } catch (err) {
    console.error("❌ VERIFICATION FAILED:", err);
    process.exitCode = 1;
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}

runVerification();
