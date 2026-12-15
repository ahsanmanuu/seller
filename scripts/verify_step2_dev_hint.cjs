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
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9330',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9330/json');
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

    await send('Runtime.evaluate', { expression: `document.documentElement.classList.add('dark');` });
    await send('Runtime.evaluate', { expression: `window.toggleAuthModal('forgot');` });
    await delay(600);

    // Ensure email is set
    await send('Runtime.evaluate', { expression: `document.getElementById('forgot-email').value = 'priya@artisancrafts.in';` });
    // Submit forgot password
    await send('Runtime.evaluate', { expression: `window.handleForgotPasswordSubmit(new Event('submit'));` });
    await delay(2500);

    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_forgot_step2_with_dev_hint.png'), Buffer.from(shot.data, 'base64'));
    console.log('✓ Saved: verified_forgot_step2_with_dev_hint.png');

    ws.close();
  } finally {
    chrome.kill();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
