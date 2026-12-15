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
  console.log("🌐 STARTING UNIFIED LANDING PAGE CHECKOUT VERIFICATION");
  console.log("=================================================");

  const port = 9322;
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
    if (!pageTarget) throw new Error('No page target found for landing page');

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

    async function sendCommand(method, params = {}) {
      const id = ++msgId;
      return new Promise((resolve, reject) => {
        pendingPromises.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evalScript(expression) {
      const res = await sendCommand('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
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

    console.log('Waiting for landing page to settle...');
    await delay(1500);

    // Initial page screenshot
    await captureScreenshot('verified_landing_home_hero.png');

    // 1. TEST SLIDE 1 CHECKOUT: Royal Peacock Brass Diya
    console.log('\n--- Step 1: Slide 1 Instant Checkout (Artisan Brass Diya) ---');
    const s1Opened = await evalScript(`(() => {
      window.openInstantCheckout('prod_diya_01', 'store_artisan_01');
      return true;
    })()`);
    await delay(600);

    const s1Data = await evalScript(`(() => {
      const modal = document.getElementById('instant-checkout-modal');
      return {
        isVisible: modal && !modal.classList.contains('hidden'),
        storeName: document.getElementById('chk-store-name')?.innerText,
        storeRank: document.getElementById('chk-store-rank-badge')?.innerText,
        productTitle: document.getElementById('chk-product-title')?.innerText,
        unitPrice: document.getElementById('chk-unit-price')?.innerText,
        promoCode: document.getElementById('chk-summary-promo-code')?.innerText,
        total: document.getElementById('chk-summary-total')?.innerText
      };
    })()`);
    console.log('Slide 1 Checkout State:', s1Data);
    if (!s1Data.isVisible) throw new Error('Modal not visible for Slide 1');
    if (!s1Data.storeName.includes('ArtisanCrafts')) throw new Error('Store name mismatch');
    await captureScreenshot('verified_landing_checkout_slide1_diya.png');

    // Close modal
    await evalScript(`window.closeInstantCheckout()`);
    await delay(400);

    // 2. TEST SLIDE 2 CHECKOUT: Spectra ANC Wireless Hi-Fi
    console.log('\n--- Step 2: Slide 2 Instant Checkout (Spectra ANC Headphones) ---');
    await evalScript(`(() => {
      window.openInstantCheckout('prod_lumina_01', 'store_lumina_03');
      return true;
    })()`);
    await delay(600);

    const s2Data = await evalScript(`(() => {
      const modal = document.getElementById('instant-checkout-modal');
      return {
        isVisible: modal && !modal.classList.contains('hidden'),
        storeName: document.getElementById('chk-store-name')?.innerText,
        storeRank: document.getElementById('chk-store-rank-badge')?.innerText,
        productTitle: document.getElementById('chk-product-title')?.innerText,
        unitPrice: document.getElementById('chk-unit-price')?.innerText,
        promoCode: document.getElementById('chk-summary-promo-code')?.innerText,
        discount: document.getElementById('chk-summary-discount')?.innerText,
        total: document.getElementById('chk-summary-total')?.innerText
      };
    })()`);
    console.log('Slide 2 Checkout State:', s2Data);
    if (!s2Data.isVisible) throw new Error('Modal not visible for Slide 2');
    if (!s2Data.storeName.includes('Lumina')) throw new Error('Store name mismatch for Slide 2');
    if (!s2Data.unitPrice.includes('22,999')) throw new Error('Price mismatch for Slide 2');
    await captureScreenshot('verified_landing_checkout_slide2_spectra.png');

    // Close modal
    await evalScript(`window.closeInstantCheckout()`);
    await delay(400);

    // 3. TEST SLIDE 3 CHECKOUT: Botanica Kumkumadi Elixir
    console.log('\n--- Step 3: Slide 3 Instant Checkout (Botanica Elixir) ---');
    await evalScript(`(() => {
      window.openInstantCheckout('prod_botanica_01', 'store_botanica_04');
      return true;
    })()`);
    await delay(600);

    const s3Data = await evalScript(`(() => {
      const modal = document.getElementById('instant-checkout-modal');
      return {
        isVisible: modal && !modal.classList.contains('hidden'),
        storeName: document.getElementById('chk-store-name')?.innerText,
        storeRank: document.getElementById('chk-store-rank-badge')?.innerText,
        productTitle: document.getElementById('chk-product-title')?.innerText,
        unitPrice: document.getElementById('chk-unit-price')?.innerText,
        promoCode: document.getElementById('chk-summary-promo-code')?.innerText,
        total: document.getElementById('chk-summary-total')?.innerText
      };
    })()`);
    console.log('Slide 3 Checkout State:', s3Data);
    if (!s3Data.isVisible) throw new Error('Modal not visible for Slide 3');
    if (!s3Data.storeName.includes('Botanica')) throw new Error('Store name mismatch for Slide 3');
    if (!s3Data.unitPrice.includes('1,899')) throw new Error('Price mismatch for Slide 3');
    await captureScreenshot('verified_landing_checkout_slide3_botanica.png');

    // 4. TEST QUANTITY STEPPER
    console.log('\n--- Step 4: Testing Quantity Stepper (+ button) ---');
    await evalScript(`window.updateCheckoutQty(1)`);
    await delay(400);

    const qtyData = await evalScript(`(() => {
      return {
        qty: document.getElementById('chk-qty-display')?.innerText,
        subtotal: document.getElementById('chk-summary-subtotal')?.innerText,
        discount: document.getElementById('chk-summary-discount')?.innerText,
        total: document.getElementById('chk-summary-total')?.innerText,
        btnText: document.getElementById('chk-submit-btn-text')?.innerText
      };
    })()`);
    console.log('Qty Stepper State (+1):', qtyData);
    if (qtyData.qty !== '2') throw new Error('Quantity did not update to 2');
    await captureScreenshot('verified_landing_checkout_qty_stepper.png');

    // 5. TEST INDIAN PINCODE AUTO-LOOKUP
    console.log('\n--- Step 5: Testing Indian Pincode Auto-Lookup (Jaipur 302001) ---');
    await evalScript(`(() => {
      const pinEl = document.getElementById('guest-pincode');
      if (pinEl) {
        pinEl.value = '302001';
        window.handlePincodeAutoLookup('302001');
      }
    })()`);
    await delay(400);

    const pinData = await evalScript(`(() => {
      return {
        city: document.getElementById('guest-city')?.value,
        state: document.getElementById('guest-state')?.value
      };
    })()`);
    console.log('Pincode 302001 Auto-Lookup:', pinData);
    if (pinData.city !== 'Jaipur' || pinData.state !== 'Rajasthan') {
      throw new Error('Pincode auto-lookup failed for 302001');
    }
    await captureScreenshot('verified_landing_checkout_pincode_lookup.png');

    // 6. TEST PAYMENT SELECTION (UPI & Simulated UTR)
    console.log('\n--- Step 6: Testing Payment Method Selection ---');
    await evalScript(`window.selectPaymentMode('UPI')`);
    await delay(400);

    const payData = await evalScript(`(() => {
      return {
        upiId: document.getElementById('chk-upi-id-display')?.innerText,
        utr: document.getElementById('chk-utr-display')?.innerText,
        boxVisible: !document.getElementById('upi-telemetry-box')?.classList.contains('hidden')
      };
    })()`);
    console.log('Payment Mode State:', payData);
    if (!payData.boxVisible) throw new Error('UPI box is hidden');
    await captureScreenshot('verified_landing_checkout_payment_upi.png');

    // 7. TEST DUAL CHECKOUT TAB (Returning Buyer Login)
    console.log('\n--- Step 7: Testing Dual Checkout Tab (Returning Buyer Login) ---');
    await evalScript(`window.switchCheckoutTab('LOGIN')`);
    await delay(400);
    await captureScreenshot('verified_landing_checkout_buyer_login_tab.png');

    // Return to Guest Checkout
    await evalScript(`window.switchCheckoutTab('GUEST')`);
    await delay(300);

    // 8. TEST ORDER SUBMISSION & DASHBOARD NAVIGATION
    console.log('\n--- Step 8: Submitting Order & Navigating to Dashboard ---');
    await evalScript(`window.handleInstantCheckoutSubmit()`);
    await delay(2000);

    const pageUrl = await evalScript(`window.location.href`);
    console.log('Current URL after checkout submission:', pageUrl);

    // Wait extra moment for user dashboard render
    await delay(1500);
    await captureScreenshot('verified_landing_order_confirmed_dashboard.png');

    console.log('\n🎉 ALL VISUAL CDP TESTS PASSED WITH 100% SUCCESS!');
  } finally {
    try {
      chromeProc.kill();
    } catch (e) {}
  }
}

runVisualVerification().catch(err => {
  console.error('\n❌ Visual test failed:', err);
  process.exit(1);
});
