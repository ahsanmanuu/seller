const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function getJsonWithRetry(url, maxAttempts = 20) {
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
  console.log('🚀 Launching Chrome CDP to inspect Centered Right Panel & Redesigned Backgrounds...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9320',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9320/json');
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
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await delay(1500);

    // =========================================================================
    // TEST 1: LIGHT MODE - SIGN IN TAB (CENTERED)
    // =========================================================================
    console.log('\n--- 1. Capturing Light Mode: Sign In Tab (Centered) ---');
    await send('Runtime.evaluate', { expression: `document.documentElement.classList.remove('dark');` });
    await send('Runtime.evaluate', { expression: `window.toggleAuthModal('signin');` });
    await delay(600);

    const shot1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_signin_light_centered.png'), Buffer.from(shot1.data, 'base64'));
    console.log('✓ Saved: verified_modal_signin_light_centered.png');

    // =========================================================================
    // TEST 2: LIGHT MODE - REGISTER TAB (CENTERED)
    // =========================================================================
    console.log('\n--- 2. Capturing Light Mode: Register Tab (Centered) ---');
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('register');` });
    await delay(600);

    const shot2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_register_light_centered.png'), Buffer.from(shot2.data, 'base64'));
    console.log('✓ Saved: verified_modal_register_light_centered.png');

    // =========================================================================
    // TEST 3: DARK MODE - SIGN IN TAB (CENTERED, NON-BLACK SLEEK SLATE)
    // =========================================================================
    console.log('\n--- 3. Capturing Dark Mode: Sign In Tab (Centered) ---');
    await send('Runtime.evaluate', { expression: `document.documentElement.classList.add('dark');` });
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('signin');` });
    await delay(600);

    const shot3 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_signin_dark_centered.png'), Buffer.from(shot3.data, 'base64'));
    console.log('✓ Saved: verified_modal_signin_dark_centered.png');

    // =========================================================================
    // TEST 4: DARK MODE - REGISTER TAB (CENTERED)
    // =========================================================================
    console.log('\n--- 4. Capturing Dark Mode: Register Tab (Centered) ---');
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('register');` });
    await delay(600);

    const shot4 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_register_dark_centered.png'), Buffer.from(shot4.data, 'base64'));
    console.log('✓ Saved: verified_modal_register_dark_centered.png');

    // =========================================================================
    // TEST 5: DARK MODE - FORGOT PASSWORD STEP 1 & 2 (CENTERED)
    // =========================================================================
    console.log('\n--- 5. Capturing Dark Mode: Forgot Password Tab (Centered) ---');
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('forgot');` });
    await delay(600);

    const shot5 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_forgot_dark_centered.png'), Buffer.from(shot5.data, 'base64'));
    console.log('✓ Saved: verified_modal_forgot_dark_centered.png');

    // Metrics & Centering Inspection
    const layoutMetrics = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('auth-modal');
        const rightPane = modal.querySelector('.md\\:col-span-7');
        const formWrapper = rightPane.querySelector('.max-w-md');
        const imagesOnRight = rightPane.querySelectorAll('img').length;
        const computedStyle = window.getComputedStyle(rightPane);
        return {
          imagesOnRight,
          rightBgColor: computedStyle.backgroundColor,
          justifyContent: computedStyle.justifyContent,
          alignItems: computedStyle.alignItems,
          wrapperWidth: formWrapper ? formWrapper.offsetWidth : 0
        };
      })()`,
      returnByValue: true
    });
    console.log('\nLayout Metrics:', layoutMetrics.result.value);

    ws.close();
  } finally {
    chrome.kill();
  }

  console.log('\n✨ ALL SCREENSHOTS & LAYOUT EVALUATIONS COMPLETED!');
}

run().catch(err => {
  console.error('Test failed with error:', err);
  process.exit(1);
});

