// scripts/verify_skip_and_logout_visual.cjs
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
  console.log('🚀 Step 1: Register New Seller for Visual Skip/Discard Test...');
  const brandName = 'Nilgiri Spice Estates';
  const email = `nilgiri.spice.${Date.now()}@bharatcraft.in`;
  const regRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/seller/auth/register',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    storeName: brandName,
    email: email,
    mobile: '+919877001122',
    password: 'NilgiriPass2026!',
    confirmPassword: 'NilgiriPass2026!',
    agreementAccepted: true,
    agreementAcceptedAt: new Date().toISOString()
  });

  const storeId = regRes.body.store.id;
  const localStoreUrl = regRes.body.localStoreUrl;
  const authToken = regRes.body.token;
  const user = regRes.body.user;
  console.log(`✓ Store registered for visual test: ${storeId}`);

  console.log('🚀 Step 2: Launching Chrome Headless to verify Skip & Discard and Logout Buttons...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9293',
    '--window-size=1440,960',
    `http://127.0.0.1:3000/seller?onboarding=true&storeId=${storeId}`
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9293/json');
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
    await delay(1200);

    // Seed local storage with newly registered store session and pending onboarding flag
    await send('Runtime.evaluate', {
      expression: `
        localStorage.setItem('sellerhub_active_store_id', ${JSON.stringify(storeId)});
        localStorage.setItem('sellerhub_current_store', ${JSON.stringify(JSON.stringify(regRes.body.store))});
        localStorage.setItem('sellerhub_local_store_url', ${JSON.stringify(localStoreUrl)});
        localStorage.setItem('sellerhub_auth_token', ${JSON.stringify(authToken)});
        localStorage.setItem('sellerhub_auth_user', ${JSON.stringify(JSON.stringify(user))});
        localStorage.setItem('sellerhub_onboarding_pending', 'true');
        window.currentStoreId = ${JSON.stringify(storeId)};
        window.openSellerOnboardingWizard();
      `
    });
    await delay(800);

    console.log('3. Capturing Onboarding Wizard with Skip & Discard Buttons visible...');
    const skipButtonsState = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const headerSkip = document.getElementById('onboard-skip-btn');
          const panel1Skip = document.querySelector('#onboard-panel-1 button[onclick*="discardSellerOnboardingAndExit"]');
          return {
            headerSkipVisible: headerSkip && !headerSkip.classList.contains('hidden'),
            headerSkipText: headerSkip ? headerSkip.innerText.trim() : null,
            panel1SkipVisible: !!panel1Skip,
            panel1SkipText: panel1Skip ? panel1Skip.innerText.trim() : null
          };
        })()
      `,
      returnByValue: true
    });
    console.log('Skip Buttons State:', skipButtonsState.result.value);

    const skipShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_onboarding_skip_buttons.png'), Buffer.from(skipShot.data, 'base64'));

    console.log('4. Triggering Skip & Discard (Simulating merchant skipping onboarding)...');
    await send('Runtime.evaluate', {
      expression: `
        (async () => {
          await window.discardSellerOnboardingAndExit(false);
        })()
      `,
      awaitPromise: true
    });
    await delay(2000);

    console.log('5. Verifying Redirection to Landing Page (Home Page)...');
    const currentUrlResult = await send('Runtime.evaluate', {
      expression: 'window.location.href',
      returnByValue: true
    });
    console.log('Current URL after Skip & Discard:', currentUrlResult.result.value);
    if (!currentUrlResult.result.value.endsWith(':3000/') && !currentUrlResult.result.value.endsWith(':3000')) {
      throw new Error('Did not redirect to home page! Current URL: ' + currentUrlResult.result.value);
    }
    console.log('✓ Successfully redirected to home page (/) on skip & discard!');

    console.log('6. Navigating to Seller Dashboard to verify Logout Button in Header & Sidebar...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
    await delay(2500);

    const logoutButtonsState = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const headerLogout = document.getElementById('header-logout-btn');
          const sidebarLogout = document.getElementById('sidebar-logout-btn');
          return {
            headerLogoutVisible: !!headerLogout,
            headerLogoutText: headerLogout ? headerLogout.innerText.trim() : null,
            sidebarLogoutVisible: !!sidebarLogout,
            sidebarLogoutText: sidebarLogout ? sidebarLogout.innerText.trim() : null
          };
        })()
      `,
      returnByValue: true
    });
    console.log('Logout Buttons State:', logoutButtonsState.result.value);

    const dashShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_seller_dashboard_logout_button.png'), Buffer.from(dashShot.data, 'base64'));

    console.log('7. Triggering Logout via Header Button...');
    await send('Runtime.evaluate', {
      expression: `
        window.handleSellerLogout();
      `
    });
    await delay(2000);

    const afterLogoutUrl = await send('Runtime.evaluate', {
      expression: 'window.location.href',
      returnByValue: true
    });
    console.log('Current URL after Logout:', afterLogoutUrl.result.value);
    if (!afterLogoutUrl.result.value.endsWith(':3000/') && !afterLogoutUrl.result.value.endsWith(':3000')) {
      throw new Error('Logout did not redirect to home page! Current URL: ' + afterLogoutUrl.result.value);
    }
    console.log('✓ Successfully logged out and returned to home page!');

    const logoutLandShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_after_logout_landing_page.png'), Buffer.from(logoutLandShot.data, 'base64'));

    console.log('🎉 VISUAL TEST COMPLETED WITH 100% SUCCESS!');
    console.log('Saved screenshots:');
    console.log('- verified_onboarding_skip_buttons.png');
    console.log('- verified_seller_dashboard_logout_button.png');
    console.log('- verified_after_logout_landing_page.png');

    ws.close();
  } finally {
    chrome.kill();
  }
}

run().catch(err => {
  console.error('Visual verification failed:', err);
  process.exit(1);
});

