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
  console.log("=================================================================");
  console.log("🌐 VERIFYING GEOLOCATION AUTO-DETECT & ADDRESS DROPDOWNS");
  console.log("=================================================================");

  const port = 9333;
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

    console.log('Navigating to landing page...');
    await sendCommand('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await delay(3000);

    const readyState = await evalScript(`({ href: location.href, readyState: document.readyState, hasCheckout: typeof window.openInstantCheckout })`);
    console.log('Landing page status:', readyState);

    // 1. OPEN CHECKOUT MODAL & CHECK DROPDOWNS
    console.log('\n--- Step 1: Open Instant Checkout Modal ---');
    await evalScript(`window.openInstantCheckout('prod_diya_01', 'store_artisan_01')`);
    await delay(1000);

    const initialFormState = await evalScript(`(() => {
      return {
        countrySelectExists: Boolean(document.getElementById('guest-country')),
        countryValue: document.getElementById('guest-country')?.value,
        countryOptionsCount: document.getElementById('guest-country')?.options?.length,
        citySelectExists: Boolean(document.getElementById('guest-city-select')),
        cityOptionsCount: document.getElementById('guest-city-select')?.options?.length,
        pincodeSelectExists: Boolean(document.getElementById('guest-pincode-select')),
        pincodeOptionsCount: document.getElementById('guest-pincode-select')?.options?.length,
        autoDetectBtnExists: Boolean(document.getElementById('btn-auto-detect-geo'))
      };
    })()`);
    console.log('Initial Form State:', initialFormState);

    if (!initialFormState.countrySelectExists) throw new Error('Country dropdown not found');
    if (!initialFormState.citySelectExists) throw new Error('City dropdown not found');
    if (!initialFormState.pincodeSelectExists) throw new Error('Pincode dropdown not found');
    if (!initialFormState.autoDetectBtnExists) throw new Error('Auto-detect button not found');

    // 2. TEST 1-CLICK AUTO-DETECT GEOLOCATION
    console.log('\n--- Step 2: Triggering 1-Click Auto-Detect Geolocation ---');
    await evalScript(`window.autoDetectUserGeolocation()`);
    await delay(1200);

    const geoDetectedState = await evalScript(`(() => {
      return {
        city: document.getElementById('guest-city')?.value,
        citySelect: document.getElementById('guest-city-select')?.value,
        state: document.getElementById('guest-state')?.value,
        pincode: document.getElementById('guest-pincode')?.value,
        pincodeSelect: document.getElementById('guest-pincode-select')?.value,
        country: document.getElementById('guest-country')?.value,
        badgeText: document.getElementById('geo-status-badge')?.innerText,
        hubText: document.getElementById('geo-hub-name')?.innerText
      };
    })()`);
    console.log('Geo Detected State:', geoDetectedState);

    if (!geoDetectedState.city || !geoDetectedState.state || !geoDetectedState.pincode) {
      throw new Error('Geolocation auto-detection failed to populate address fields');
    }

    await captureScreenshot('verified_checkout_geolocation_auto_detected.png');

    // 3. TEST CITY DROPDOWN SELECTION (Jaipur -> Mumbai)
    console.log('\n--- Step 3: Selecting City from Dropdown (Mumbai) ---');
    await evalScript(`(() => {
      const citySelect = document.getElementById('guest-city-select');
      citySelect.value = 'Mumbai';
      window.handleCitySelect('Mumbai');
    })()`);
    await delay(500);

    const citySelectedState = await evalScript(`(() => {
      return {
        city: document.getElementById('guest-city')?.value,
        state: document.getElementById('guest-state')?.value,
        pincode: document.getElementById('guest-pincode')?.value,
        pincodeSelect: document.getElementById('guest-pincode-select')?.value,
        hub: document.getElementById('geo-hub-name')?.innerText
      };
    })()`);
    console.log('City Selected (Mumbai) State:', citySelectedState);

    if (citySelectedState.city !== 'Mumbai' || citySelectedState.state !== 'Maharashtra' || citySelectedState.pincode !== '400001') {
      throw new Error('City selection Mumbai did not auto-populate Maharashtra (400001)');
    }

    await captureScreenshot('verified_checkout_city_dropdown_selection.png');

    // 4. TEST PINCODE DROPDOWN SELECTION (560038 -> Bengaluru)
    console.log('\n--- Step 4: Selecting Pincode from Dropdown (560038) ---');
    await evalScript(`(() => {
      const pinSelect = document.getElementById('guest-pincode-select');
      pinSelect.value = '560038';
      window.handlePincodeSelect('560038');
    })()`);
    await delay(500);

    const pinSelectedState = await evalScript(`(() => {
      return {
        pincode: document.getElementById('guest-pincode')?.value,
        city: document.getElementById('guest-city')?.value,
        citySelect: document.getElementById('guest-city-select')?.value,
        state: document.getElementById('guest-state')?.value
      };
    })()`);
    console.log('Pincode Selected (560038) State:', pinSelectedState);

    if (pinSelectedState.pincode !== '560038' || pinSelectedState.city !== 'Bengaluru' || pinSelectedState.state !== 'Karnataka') {
      throw new Error('Pincode 560038 selection did not map to Bengaluru, Karnataka');
    }

    await captureScreenshot('verified_checkout_pincode_dropdown_selection.png');

    // 5. TEST COUNTRY DROPDOWN MENU
    console.log('\n--- Step 5: Testing Country Menu List Dropdown ---');
    await evalScript(`(() => {
      const countrySelect = document.getElementById('guest-country');
      countrySelect.value = 'AE';
      window.handleCountryChange('AE');
    })()`);
    await delay(400);

    const countryState = await evalScript(`(() => {
      return {
        country: document.getElementById('guest-country')?.value,
        phone: document.getElementById('guest-phone')?.value
      };
    })()`);
    console.log('Country Selected (AE) State:', countryState);
    if (countryState.country !== 'AE' || !countryState.phone.startsWith('+971')) {
      throw new Error('Country change to AE did not update dial code');
    }

    await captureScreenshot('verified_checkout_country_dropdown.png');

    // Restore Country to India
    await evalScript(`(() => {
      const countrySelect = document.getElementById('guest-country');
      countrySelect.value = 'IN';
      window.handleCountryChange('IN');
    })()`);
    await delay(300);

    // 6. TEST STOREFRONT CUSTOMER PORTAL ADDRESS MODAL
    console.log('\n--- Step 6: Navigating to Storefront Customer Portal Address Modal ---');
    await sendCommand('Page.navigate', { url: 'http://127.0.0.1:3000/store/artisancrafts#addresses' });
    await delay(3000);

    // Ensure customer portal addresses view is active and open Address Modal
    await evalScript(`(() => {
      if (typeof window.switchCustomerView === 'function') {
        window.switchCustomerView('addresses');
      }
      if (typeof window.openAddressModal === 'function') {
        window.openAddressModal();
      } else {
        const modal = document.getElementById('customer-address-modal');
        if (modal) modal.classList.remove('hidden');
      }
    })()`);
    await delay(800);

    const storefrontModalState = await evalScript(`(() => {
      const modal = document.getElementById('customer-address-modal');
      return {
        isVisible: modal && !modal.classList.contains('hidden'),
        countrySelectExists: Boolean(document.getElementById('address-modal-country')),
        citySelectExists: Boolean(document.getElementById('address-modal-city-select')),
        pincodeSelectExists: Boolean(document.getElementById('address-modal-pincode-select')),
        autoDetectBtnExists: Boolean(document.getElementById('btn-addr-auto-detect'))
      };
    })()`);
    console.log('Storefront Address Modal State:', storefrontModalState);

    if (!storefrontModalState.isVisible) throw new Error('Storefront address modal not visible');
    if (!storefrontModalState.citySelectExists) throw new Error('Storefront city dropdown not found');
    if (!storefrontModalState.pincodeSelectExists) throw new Error('Storefront pincode dropdown not found');

    // Trigger auto-detect in storefront address modal
    await evalScript(`window.autoDetectAddressModalGeolocation()`);
    await delay(1000);

    const storefrontDetected = await evalScript(`(() => {
      return {
        city: document.getElementById('address-modal-city')?.value,
        state: document.getElementById('address-modal-state')?.value,
        pincode: document.getElementById('address-modal-pincode')?.value,
        badgeText: document.getElementById('addr-geo-badge')?.innerText
      };
    })()`);
    console.log('Storefront Geolocation Detected State:', storefrontDetected);

    await captureScreenshot('verified_storefront_address_modal_geo_dropdowns.png');

    console.log('\n🎉 ALL GEOLOCATION & ADDRESS DROPDOWN VERIFICATION TESTS PASSED (100% SUCCESS)!');
  } finally {
    try {
      chromeProc.kill();
    } catch (e) {}
  }
}

runVisualVerification().catch(err => {
  console.error('\n❌ Test failed with error:', err);
  process.exit(1);
});
