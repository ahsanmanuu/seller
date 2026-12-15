const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function captureResponsive() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9255',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(3500);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9255/json', res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => resolve(JSON.parse(raw)));
      }).on('error', reject);
    });

    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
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
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true
    });
    await delay(800);

    // 1. Mobile Hero
    const shotMobileHero = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_mobile_390_hero.png'), Buffer.from(shotMobileHero.data, 'base64'));

    // 2. Open Mobile Menu Drawer
    await send('Runtime.evaluate', {
      expression: `(() => { if (window.toggleMobileNav) window.toggleMobileNav(); })()`
    });
    await delay(500);
    const shotMobileDrawer = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_mobile_390_drawer.png'), Buffer.from(shotMobileDrawer.data, 'base64'));

    // Close Mobile Menu Drawer
    await send('Runtime.evaluate', {
      expression: `(() => { if (window.toggleMobileNav) window.toggleMobileNav(); })()`
    });
    await delay(300);

    // 3. Mobile Calculator
    await send('Runtime.evaluate', {
      expression: `(() => { document.getElementById('calculator')?.scrollIntoView({ behavior: 'instant', block: 'start' }); })()`
    });
    await delay(500);
    const shotMobileCalc = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_mobile_390_calculator.png'), Buffer.from(shotMobileCalc.data, 'base64'));

    // 4. Tablet 1024x768 Header Check
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1024,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false
    });
    await send('Runtime.evaluate', {
      expression: `(() => { window.scrollTo({ top: 0, behavior: 'instant' }); })()`
    });
    await delay(500);
    const shot1024Header = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_1024_header.png'), Buffer.from(shot1024Header.data, 'base64'));

    console.log('Responsive captures complete!');
    ws.close();
  } finally {
    chrome.kill();
  }
}

captureResponsive().catch(console.error);

