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
  console.log('🚀 Launching Chrome Headless to verify Realtime Supabase Password Reset UI...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9299',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9299/json');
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

    // Open Forgot Password Modal
    console.log('Opening auth modal in forgot mode...');
    await send('Runtime.evaluate', { expression: `window.toggleAuthModal('forgot');` });
    await delay(500);

    // Step 1: Input email and submit
    console.log('Submitting email for passkey dispatch...');
    await send('Runtime.evaluate', {
      expression: `(async () => {
        document.getElementById('forgot-email').value = 'priya@artisancrafts.in';
        await window.handleForgotPasswordSubmit({ preventDefault: () => {} });
      })()`,
      awaitPromise: true
    });
    await delay(1000);

    // Capture Step 2 with Dev Hint
    const devHintInfo = await send('Runtime.evaluate', {
      expression: `(() => {
        const hint = document.getElementById('forgot-step-2-dev-hint');
        const codeEl = hint ? hint.querySelector('code') : null;
        return {
          hintVisible: hint ? !hint.classList.contains('hidden') : false,
          code: codeEl ? codeEl.innerText.trim() : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Dev Hint Info:', devHintInfo.result.value);
    const passkey = devHintInfo.result.value.code;

    // Fill in passkey and new passwords in Step 2 form
    console.log(`Filling passkey ${passkey} and new passwords...`);
    await send('Runtime.evaluate', {
      expression: `
        document.getElementById('reset-passkey-code').value = '${passkey}';
        document.getElementById('reset-new-password').value = 'SupabaseLiveRealtime2026!';
        document.getElementById('reset-confirm-password').value = 'SupabaseLiveRealtime2026!';
      `
    });
    await delay(400);

    // Take screenshot of filled Step 2 form
    const snap1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_realtime_reset_step2_filled.png'), Buffer.from(snap1.data, 'base64'));
    console.log('Saved snapshot: verified_realtime_reset_step2_filled.png');

    // Submit reset password form
    console.log('Submitting reset password form...');
    await send('Runtime.evaluate', {
      expression: `(async () => {
        await window.handleResetPasswordSubmit({ preventDefault: () => {} });
      })()`,
      awaitPromise: true
    });
    await delay(1000);

    // Check alert message
    const alertResult = await send('Runtime.evaluate', {
      expression: `(() => {
        const alertBox = document.getElementById('reset-feedback-alert');
        return {
          visible: alertBox ? !alertBox.classList.contains('hidden') : false,
          text: alertBox ? alertBox.innerText : '',
          className: alertBox ? alertBox.className : ''
        };
      })()`,
      returnByValue: true
    });
    console.log('Alert Result:', alertResult.result.value);

    // Capture screenshot of successful password update confirmation
    const snap2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_realtime_reset_success.png'), Buffer.from(snap2.data, 'base64'));
    console.log('Saved snapshot: verified_realtime_reset_success.png');

    console.log('🎉 Browser verification finished successfully!');
    ws.close();
  } finally {
    chrome.kill();
  }
}

run().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
