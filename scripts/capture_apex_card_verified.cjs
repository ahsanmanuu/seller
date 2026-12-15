const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9231',
    '--hide-scrollbars',
    '--window-size=1440,1200',
    'http://127.0.0.1:3000/registered-stores'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9231/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise(r => ws.addEventListener('open', r));

    let id = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = id++;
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
    await send('DOM.enable');

    await wait(1000);

    // Scroll to Apex Kinetic card on /registered-stores
    await send('Runtime.evaluate', {
      expression: `(() => {
        const card = document.getElementById('dir-card-store_apex_02');
        if (card) card.scrollIntoView({ behavior: 'instant', block: 'center' });
      })()`
    });

    await wait(800);

    const cardRect = await send('Runtime.evaluate', {
      expression: `(() => {
        const card = document.getElementById('dir-card-store_apex_02');
        if (!card) return null;
        const rect = card.getBoundingClientRect();
        return {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          scale: 1
        };
      })()`,
      returnByValue: true
    });

    console.log('Apex Card Rect (dark):', cardRect.result.value);

    if (cardRect.result.value) {
      const screenshot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: cardRect.result.value
      });
      fs.writeFileSync(path.join(artifactDir, 'registered_stores_apex_kinetic_card.png'), Buffer.from(screenshot.data, 'base64'));
      console.log('Saved registered_stores_apex_kinetic_card.png');
    }

    // Switch to light mode
    await send('Runtime.evaluate', {
      expression: `(() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.setAttribute('data-theme', 'light');
        localStorage.setItem('theme', 'light');
      })()`
    });
    await wait(500);

    const lightCardRect = await send('Runtime.evaluate', {
      expression: `(() => {
        const card = document.getElementById('dir-card-store_apex_02');
        if (!card) return null;
        const rect = card.getBoundingClientRect();
        return {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          scale: 1
        };
      })()`,
      returnByValue: true
    });

    if (lightCardRect.result.value) {
      const screenshot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: lightCardRect.result.value
      });
      fs.writeFileSync(path.join(artifactDir, 'registered_stores_apex_kinetic_card_light.png'), Buffer.from(screenshot.data, 'base64'));
      console.log('Saved registered_stores_apex_kinetic_card_light.png');
    }

    // Now navigate to landing page to capture modal
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await wait(2500);

    await send('Runtime.evaluate', {
      expression: `(() => {
        document.documentElement.classList.add('dark');
        document.documentElement.setAttribute('data-theme', 'dark');
        window.openLiveStoresModal();
      })()`
    });
    await wait(1200);

    const modalCardRect = await send('Runtime.evaluate', {
      expression: `(() => {
        const card = document.getElementById('store-card-store_apex_02');
        if (!card) return null;
        const rect = card.getBoundingClientRect();
        return {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          scale: 1
        };
      })()`,
      returnByValue: true
    });

    console.log('Apex Card in Modal Rect:', modalCardRect.result.value);

    if (modalCardRect.result.value) {
      const screenshot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: modalCardRect.result.value
      });
      fs.writeFileSync(path.join(artifactDir, 'registered_stores_modal_apex_card.png'), Buffer.from(screenshot.data, 'base64'));
      console.log('Saved registered_stores_modal_apex_card.png');
    }

    // Full modal view
    const modalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'registered_stores_modal_full_verified.png'), Buffer.from(modalShot.data, 'base64'));
    console.log('Saved registered_stores_modal_full_verified.png');

    ws.close();
    chromeProc.kill();
    process.exit(0);
  } catch (err) {
    console.error(err);
    chromeProc.kill();
    process.exit(1);
  }
}

run();

