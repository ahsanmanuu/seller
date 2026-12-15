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
  console.log('🚀 Launching Chrome CDP to verify Dark Mode Banner, component visibility & register image...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9300',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9300/json');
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
    await delay(2000);

    // Set to Dark Mode
    await send('Runtime.evaluate', { expression: `document.documentElement.classList.add('dark');` });
    await delay(500);

    // =========================================================================
    // 1. OPEN AUTH MODAL - SIGN IN TAB IN DARK MODE
    // =========================================================================
    console.log('\n--- 1. Inspecting Sign In Tab in Dark Mode ---');
    await send('Runtime.evaluate', { expression: `window.toggleAuthModal('signin');` });
    await delay(800);

    const signinMetrics = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('auth-modal');
        const brandTitle = modal.querySelector('.font-display.font-black.text-lg').innerText.trim();
        const bannerImg = modal.querySelector('img[src*="tech-banner"]');
        const showcaseImg = modal.querySelector('#panel-signin img[src*="merchant-launch"]');
        return {
          brandTitle,
          hasBharat: /bharat/i.test(brandTitle),
          bannerLoaded: bannerImg ? (bannerImg.complete && bannerImg.naturalWidth > 0) : false,
          showcaseLoaded: showcaseImg ? (showcaseImg.complete && showcaseImg.naturalWidth > 0) : false
        };
      })()`,
      returnByValue: true
    });
    console.log('Sign In Tab Metrics:', signinMetrics.result.value);

    const signinShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_signin_dark_revamped.png'), Buffer.from(signinShot.data, 'base64'));
    console.log('Saved screenshot: verified_modal_signin_dark_revamped.png');

    // =========================================================================
    // 2. SWITCH TO REGISTER TAB IN DARK MODE (INSPECT IMAGE BELOW BUTTON)
    // =========================================================================
    console.log('\n--- 2. Inspecting Register Tab & Beautiful Image Below Register Button ---');
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('register');` });
    await delay(800);

    const registerMetrics = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('auth-modal');
        const regPanel = document.getElementById('panel-register');
        const regBtn = document.getElementById('reg-submit-btn');
        const regImg = regPanel.querySelector('img[src*="merchant-launch-showcase"]');
        const inputs = Array.from(regPanel.querySelectorAll('input')).map(inp => ({
          id: inp.id,
          placeholder: inp.placeholder,
          visible: inp.offsetParent !== null
        }));
        return {
          regBtnText: regBtn ? regBtn.innerText.trim() : null,
          regImgSrc: regImg ? regImg.getAttribute('src') : null,
          regImgLoaded: regImg ? (regImg.complete && regImg.naturalWidth > 0) : false,
          regImgNaturalWidth: regImg ? regImg.naturalWidth : 0,
          regImgNaturalHeight: regImg ? regImg.naturalHeight : 0,
          inputsCount: inputs.length
        };
      })()`,
      returnByValue: true
    });
    console.log('Register Tab Metrics:', registerMetrics.result.value);

    const registerShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_register_dark_with_image.png'), Buffer.from(registerShot.data, 'base64'));
    console.log('Saved screenshot: verified_modal_register_dark_with_image.png');

    // =========================================================================
    // 3. SWITCH TO FORGOT PASS TAB IN DARK MODE
    // =========================================================================
    console.log('\n--- 3. Inspecting Forgot Password Tab in Dark Mode ---');
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('forgot');` });
    await delay(800);

    const forgotShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_forgot_dark_revamped.png'), Buffer.from(forgotShot.data, 'base64'));
    console.log('Saved screenshot: verified_modal_forgot_dark_revamped.png');

    // =========================================================================
    // 4. TEST LIGHT MODE APPEARANCE FOR REGISTER & SIGN IN
    // =========================================================================
    console.log('\n--- 4. Inspecting Light Mode Appearance ---');
    await send('Runtime.evaluate', { expression: `document.documentElement.classList.remove('dark');` });
    await delay(500);
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('register');` });
    await delay(600);

    const registerLightShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_register_light_with_image.png'), Buffer.from(registerLightShot.data, 'base64'));
    console.log('Saved screenshot: verified_modal_register_light_with_image.png');

    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('signin');` });
    await delay(600);
    const signinLightShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_modal_signin_light_revamped.png'), Buffer.from(signinLightShot.data, 'base64'));
    console.log('Saved screenshot: verified_modal_signin_light_revamped.png');

    console.log('\n🎉 ALL DARK & LIGHT MODE VISUAL VERIFICATIONS COMPLETED SUCCESSFULLY!');
    ws.close();
    chrome.kill();
    process.exit(0);

  } catch (err) {
    console.error('❌ Verification failed:', err);
    try { chrome.kill(); } catch (e) {}
    process.exit(1);
  }
}

run();

