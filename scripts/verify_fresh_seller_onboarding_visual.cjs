// scripts/verify_fresh_seller_onboarding_visual.cjs
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function request(options, data) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(typeof data === 'string' ? data : JSON.stringify(data));
    req.end();
  });
}

function getJsonWithRetry(url, maxAttempts = 25) {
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
            if (attempts < maxAttempts) setTimeout(tryGet, 400);
            else reject(e);
          }
        });
      }).on('error', err => {
        if (attempts < maxAttempts) setTimeout(tryGet, 400);
        else reject(err);
      });
    };
    tryGet();
  });
}

async function run() {
  console.log('🚀 Step 1: Registering Brand-New Seller via API...');
  const brandName = 'Vedic Aura Organics';
  const email = `vedic.aura.${Date.now()}@bharatcraft.in`;
  const regRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/seller/auth/register',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    storeName: brandName,
    email: email,
    mobile: '+919811223344',
    password: 'VedicPass2026!',
    confirmPassword: 'VedicPass2026!',
    agreementAccepted: true,
    agreementAcceptedAt: new Date().toISOString()
  });

  if (!regRes.body || !regRes.body.success) {
    throw new Error('API Registration failed: ' + JSON.stringify(regRes.body));
  }

  const newStore = regRes.body.store;
  const storeId = newStore.id;
  const localStoreUrl = regRes.body.localStoreUrl;
  const authToken = regRes.body.token;
  const user = regRes.body.user;

  console.log(`✓ Store registered: ${storeId}`);
  console.log(`✓ Random Generated Local URL: ${localStoreUrl}`);

  console.log('🚀 Step 2: Launching Chrome Headless to verify Onboarding Cockpit & Zero-State Dashboard...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9294',
    '--window-size=1440,960',
    `http://127.0.0.1:3000/seller?onboarding=true&storeId=${storeId}`
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9294/json');
    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    if (!pageTarget) throw new Error('No page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = msgId++;
        const handler = (event) => {
          const resp = JSON.parse(event.data);
          if (resp.id === curId) {
            ws.removeEventListener('message', handler);
            resolve(resp.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await delay(1500);

    // Seed local storage with newly registered store session
    await send('Runtime.evaluate', {
      expression: `
        localStorage.setItem('sellerhub_active_store_id', ${JSON.stringify(storeId)});
        localStorage.setItem('sellerhub_current_store', ${JSON.stringify(JSON.stringify(newStore))});
        localStorage.setItem('sellerhub_local_store_url', ${JSON.stringify(localStoreUrl)});
        localStorage.setItem('sellerhub_auth_token', ${JSON.stringify(authToken)});
        localStorage.setItem('sellerhub_auth_user', ${JSON.stringify(JSON.stringify(user))});
        localStorage.setItem('sellerhub_onboarding_pending', 'true');
        window.currentStoreId = ${JSON.stringify(storeId)};
        window.openSellerOnboardingWizard();
      `
    });
    await delay(1000);

    console.log('3. Capturing Step 1 (Brand Profile & Local URL)...');
    const step1Shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_fresh_onboarding_step1_brand_url.png'), Buffer.from(step1Shot.data, 'base64'));

    console.log('4. Navigating to Step 4 (Dummy Payment Simulation)...');
    await send('Runtime.evaluate', {
      expression: `
        window.goToOnboardStep(4);
      `
    });
    await delay(600);

    console.log('5. Triggering Dummy Payment Mandate Simulation (₹1.00)...');
    await send('Runtime.evaluate', {
      expression: `
        window.simulatePennyDropPayment();
      `
    });
    await delay(2200);

    console.log('Capturing Step 4 (Dummy Payment Mandate Verified)...');
    const step4Shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_fresh_onboarding_step4_dummy_payment.png'), Buffer.from(step4Shot.data, 'base64'));

    console.log('6. Navigating to Step 5 (Clean Blank Canvas Catalog Mode)...');
    await send('Runtime.evaluate', {
      expression: `
        window.goToOnboardStep(5);
        window.selectCatalogOption('clean_blank');
      `
    });
    await delay(600);

    console.log('7. Navigating to Step 6 and Launching Fresh Store Dashboard...');
    await send('Runtime.evaluate', {
      expression: `
        window.goToOnboardStep(6);
      `
    });
    await delay(600);

    await send('Runtime.evaluate', {
      expression: `
        (async () => {
          await window.completeSellerOnboarding();
        })()
      `,
      awaitPromise: true
    });
    await delay(2500);

    console.log('8. Inspecting Fresh Store Dashboard Zero-State & Launchpad...');
    const dashState = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const launchpad = document.getElementById('fresh-store-launchpad');
          const todaySales = document.getElementById('kpi-today-sales-val')?.innerText || '';
          const activeOrders = document.querySelectorAll('.grid.grid-cols-1.sm\\\\:grid-cols-2.xl\\\\:grid-cols-4 > div')[1]?.querySelector('.font-display')?.innerText || '';
          const urlLink = document.getElementById('fresh-store-url-link')?.innerText || '';
          const welcomeTitle = document.getElementById('fresh-store-welcome-title')?.innerText || '';
          return {
            launchpadVisible: launchpad && !launchpad.classList.contains('hidden'),
            todaySales,
            activeOrders,
            welcomeTitle,
            urlLink
          };
        })()
      `,
      returnByValue: true
    });
    console.log('Fresh Dashboard State:', JSON.stringify(dashState.result.value, null, 2));

    const dashShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_fresh_seller_dashboard_zero_state.png'), Buffer.from(dashShot.data, 'base64'));

    console.log('9. Opening In-Dashboard Store Configuration Drawer / Modal...');
    await send('Runtime.evaluate', {
      expression: `
        window.openStoreConfigModal();
        document.getElementById('edit-store-name').value = 'Vedic Aura Herbal Wellness';
      `
    });
    await delay(1200);

    const modalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_fresh_seller_edit_store_modal.png'), Buffer.from(modalShot.data, 'base64'));

    console.log('🎉 VISUAL SCREENSHOT VERIFICATION COMPLETE!');
    console.log('Screenshots saved to:');
    console.log(`- ${path.join(artifactDir, 'verified_fresh_onboarding_step1_brand_url.png')}`);
    console.log(`- ${path.join(artifactDir, 'verified_fresh_onboarding_step4_dummy_payment.png')}`);
    console.log(`- ${path.join(artifactDir, 'verified_fresh_seller_dashboard_zero_state.png')}`);
    console.log(`- ${path.join(artifactDir, 'verified_fresh_seller_edit_store_modal.png')}`);

    ws.close();
  } finally {
    chrome.kill();
  }
}

run().catch(err => {
  console.error('Visual verification failed:', err);
  process.exit(1);
});
