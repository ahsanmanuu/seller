const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function run() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9299',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  await delay(2000);

  try {
    const targets = await new Promise((res, rej) => {
      http.get('http://127.0.0.1:9299/json', r => {
        let raw = '';
        r.on('data', c => raw += c);
        r.on('end', () => res(JSON.parse(raw)));
      }).on('error', rej);
    });

    const page = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    const ws = new WebSocket(page.webSocketDebuggerUrl);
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

    // 1. Landing Page in Dark Mode
    await send('Runtime.evaluate', { expression: `document.documentElement.classList.add('dark');` });
    await delay(500);
    const heroShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'debug_landing_hero_dark.png'), Buffer.from(heroShot.data, 'base64'));

    // 2. Open Auth Modal (Sign In) in Dark Mode
    await send('Runtime.evaluate', { expression: `window.toggleAuthModal('signin');` });
    await delay(600);
    const signinShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'debug_modal_signin_dark.png'), Buffer.from(signinShot.data, 'base64'));

    // 3. Switch to Register in Dark Mode
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('register');` });
    await delay(600);
    const registerShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'debug_modal_register_dark.png'), Buffer.from(registerShot.data, 'base64'));

    console.log('✅ Dark mode debug screenshots captured successfully!');
    ws.close();
    chrome.kill();
    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    try { chrome.kill(); } catch (e) {}
    process.exit(1);
  }
}

run();

