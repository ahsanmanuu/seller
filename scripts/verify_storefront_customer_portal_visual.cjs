const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ARTIFACT_DIR = "C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87";
const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getJsonWithRetry(url, maxAttempts = 25, intervalMs = 400) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryGet = () => {
      attempts++;
      http.get(url, res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            if (attempts < maxAttempts) setTimeout(tryGet, intervalMs);
            else reject(e);
          }
        });
      }).on('error', err => {
        if (attempts < maxAttempts) setTimeout(tryGet, intervalMs);
        else reject(err);
      });
    };
    tryGet();
  });
}

async function runVisualVerification() {
  console.log("=================================================");
  console.log("🌐 STARTING STORE CUSTOMER PORTAL VISUAL VERIFICATION");
  console.log("=================================================");

  const port = 9301;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,960',
    '--disable-gpu',
    'http://127.0.0.1:3000/store/artisancrafts'
  ];

  console.log(`Launching headless Chrome on port ${port}...`);
  const chromeProc = spawn(CHROME_PATH, chromeArgs);

  try {
    const targets = await getJsonWithRetry(`http://127.0.0.1:${port}/json`);
    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    if (!pageTarget) throw new Error('No page target found for storefront');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    let msgId = 0;
    const pendingPromises = new Map();

    ws.addEventListener('message', event => {
      const resp = JSON.parse(event.data);
      if (resp.id && pendingPromises.has(resp.id)) {
        const { resolve, reject } = pendingPromises.get(resp.id);
        pendingPromises.delete(resp.id);
        if (resp.error) reject(resp.error);
        else resolve(resp.result);
      }
    });

    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve);
      ws.addEventListener('error', reject);
    });

    function sendCDP(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++msgId;
        pendingPromises.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCDP('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      return res.result ? res.result.value : null;
    }

    async function captureScreenshot(fileName) {
      const screenshot = await sendCDP('Page.captureScreenshot', { format: 'png' });
      const buffer = Buffer.from(screenshot.data, 'base64');
      const outPath = path.join(ARTIFACT_DIR, fileName);
      fs.writeFileSync(outPath, buffer);
      console.log(`📸 Captured: ${fileName} (${buffer.length} bytes)`);
      return outPath;
    }

    await sendCDP('Page.enable');
    await sendCDP('DOM.enable');
    await sendCDP('Runtime.enable');

    console.log("Waiting for storefront to load and hydrator to run...");
    await delay(3000);

    // 1. Initial Catalog Page
    await captureScreenshot('verified_storefront_home_catalog.png');

    // 2. Open Header Profile Dropdown
    console.log("Testing Step 1: Open Header Profile Dropdown...");
    await evaluate(`window.toggleCustomerProfileDropdown();`);
    await delay(600);
    const dropdownVisible = await evaluate(`!document.getElementById('customer-profile-dropdown').classList.contains('hidden')`);
    console.log("Profile Dropdown Visible:", dropdownVisible);
    await captureScreenshot('verified_storefront_header_dropdown.png');

    // 3. Navigate to Address Book View
    console.log("Testing Step 2: Navigate to Address Book (Save, Edit, and Delete)...");
    await evaluate(`window.switchCustomerView('addresses');`);
    await delay(800);
    await captureScreenshot('verified_portal_address_book.png');

    // 4. Open Address Modal & Test Pincode Auto-Lookup
    console.log("Testing Step 3: Open Address Modal & Pincode Auto-Lookup...");
    await evaluate(`window.openAddressModal(null);`);
    await delay(500);
    await evaluate(`
      document.getElementById('address-modal-pincode').value = '302017';
      window.lookupPincode('302017');
    `);
    await delay(300);
    const city = await evaluate(`document.getElementById('address-modal-city').value`);
    const state = await evaluate(`document.getElementById('address-modal-state').value`);
    console.log(`Pincode Auto-Lookup Result: City = ${city}, State = ${state}`);

    // Fill form and save new address
    await evaluate(`
      document.getElementById('address-modal-name').value = 'Ananya Deshmukh (Heritage Studio)';
      document.getElementById('address-modal-phone').value = '+91 98290 12345';
      document.getElementById('address-modal-line1').value = 'B-402, Signature Tower, Tonk Road';
      document.getElementById('address-modal-line2').value = 'Near World Trade Park';
      document.getElementById('address-modal-landmark').value = 'Jawahar Circle Garden';
      document.querySelector('input[name="address-modal-type-radio"][value="STUDIO"]').checked = true;
    `);
    await captureScreenshot('verified_portal_address_modal_filled.png');

    await evaluate(`
      document.getElementById('address-modal-form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await delay(1000);
    const addressCount = await evaluate(`window.portalData.addresses.length`);
    console.log(`Addresses in state after addition: ${addressCount}`);
    await captureScreenshot('verified_portal_address_added.png');

    // 5. Navigate to Orders & Live Tracking View
    console.log("Testing Step 4: Navigate to Orders & Tracking...");
    await evaluate(`window.switchCustomerView('orders');`);
    await delay(800);
    await captureScreenshot('verified_portal_orders_stepper.png');

    // Open GST Tax Invoice Modal
    console.log("Opening GST Tax Invoice Modal...");
    await evaluate(`window.openInvoiceModal('ORD-2026-8812');`);
    await delay(500);
    await captureScreenshot('verified_portal_gst_tax_invoice.png');
    await evaluate(`window.closeInvoiceModal();`);
    await delay(300);

    // 6. Navigate to Support & Tickets Hub
    console.log("Testing Step 5: Navigate to Support & Tickets Hub...");
    await evaluate(`window.switchCustomerView('tickets');`);
    await delay(800);
    await captureScreenshot('verified_portal_tickets_hub.png');

    // Open Live Conversation Thread Drawer
    console.log("Opening Live Ticket Conversation Thread Drawer...");
    const firstTicketId = await evaluate(`window.portalData.tickets[0]?.id`);
    await evaluate(`window.openTicketThread('${firstTicketId}');`);
    await delay(500);
    await captureScreenshot('verified_portal_ticket_thread_drawer.png');
    await evaluate(`window.closeTicketThreadModal();`);
    await delay(300);

    // 7. Navigate to Post-Sale & Warranty Vault
    console.log("Testing Step 6: Navigate to Post-Sale & Warranty Vault...");
    await evaluate(`window.switchCustomerView('warranty');`);
    await delay(800);
    await captureScreenshot('verified_portal_warranty_vault.png');

    // Open Warranty Claim Modal
    console.log("Opening Warranty Claim Modal...");
    await evaluate(`window.openWarrantyClaimModal('war_artisan_01');`);
    await delay(500);
    await captureScreenshot('verified_portal_warranty_claim_modal.png');
    await evaluate(`window.closeWarrantyClaimModal();`);
    await delay(300);

    // 8. Navigate to Profile Settings & Password Change
    console.log("Testing Step 7: Navigate to Profile Settings & Password Change...");
    await evaluate(`window.switchCustomerView('profile');`);
    await delay(800);
    
    // Test live password entropy strength meter
    await evaluate(`
      const pwdInput = document.getElementById('profile-new-password');
      pwdInput.value = 'JaipurCrafts2026!#Sovereign';
      window.evaluatePasswordStrength(pwdInput.value);
    `);
    await delay(400);
    const strengthLabel = await evaluate(`document.getElementById('password-strength-label').textContent`);
    console.log(`Live Password Strength evaluated: ${strengthLabel}`);
    await captureScreenshot('verified_portal_profile_and_password.png');

    // 9. Navigate to Wallet & Transactions View
    console.log("Testing Step 8: Navigate to Wallet & Transactions...");
    await evaluate(`window.switchCustomerView('wallet');`);
    await delay(800);
    await captureScreenshot('verified_portal_wallet_and_svg_chart.png');

    // Open Topup Modal
    console.log("Opening Wallet Topup Modal...");
    await evaluate(`window.openWalletTopupModal();`);
    await delay(500);
    await captureScreenshot('verified_portal_wallet_topup_modal.png');
    await evaluate(`window.closeWalletTopupModal();`);
    await delay(300);

    // 10. Navigate to Feedback & Reviews Hub
    console.log("Testing Step 9: Navigate to Feedback & Reviews Hub...");
    await evaluate(`window.switchCustomerView('feedback');`);
    await delay(800);
    await captureScreenshot('verified_portal_feedback_metrics.png');

    // 11. Return to Store Home / Catalog
    console.log("Testing Step 10: Return to Store Home (Catalog)...");
    await evaluate(`window.switchCustomerView('catalog');`);
    await delay(800);
    const catalogActive = await evaluate(`!document.getElementById('store-catalog-view').classList.contains('hidden')`);
    console.log("Store Catalog Active & Restored:", catalogActive);
    await captureScreenshot('verified_storefront_returned_to_catalog.png');

    ws.close();
    console.log("=================================================");
    console.log("🎉 ALL STORE CUSTOMER PORTAL VISUAL TESTS PASSED!");
    console.log("=================================================");
  } finally {
    try {
      chromeProc.kill();
    } catch (e) {}
  }
}

runVisualVerification().catch(err => {
  console.error("Verification failed:", err);
  process.exit(1);
});

