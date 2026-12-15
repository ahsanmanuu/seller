const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const brainDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87\\';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9224',
  '--hide-scrollbars',
  'http://127.0.0.1:3000/features'
]);

function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  await wait(2200);
  const targets = await getJson('http://127.0.0.1:9224/json/list');
  const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
  console.log('Selected Target URL:', pageTarget ? pageTarget.url : 'None');
  const wsEndpoint = pageTarget.webSocketDebuggerUrl;

  const ws = new WebSocket(wsEndpoint);

  ws.addEventListener('open', async () => {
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

    async function evaluate(expression) {
      const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res && res.exceptionDetails) {
        console.error('JS Evaluation Error:', res.exceptionDetails.text, res.exceptionDetails.exception);
      }
      return res && res.result ? res.result.value : null;
    }

    await send('Page.enable');
    await send('DOM.enable');
    await send('Runtime.enable');

    console.log('Attaching to /features and setting Light Mode...');
    await wait(1000);

    // Switch to Light Mode
    await evaluate(`
      localStorage.setItem('sellerhub_mode', 'light');
      document.documentElement.classList.remove('dark');
      const icon = document.getElementById('mode-icon');
      if (icon) icon.innerText = 'dark_mode';
    `);

    await wait(800);

    // Inspect computed styles
    const styles = await evaluate(`(() => {
      const body = document.body;
      const h1 = document.querySelector('h1');
      const card = document.querySelector('.theme-card');
      const h3 = card ? card.querySelector('h3') : null;
      const p = card ? card.querySelector('p') : null;
      const ctaH2 = document.querySelector('section h2');
      
      const getColors = (el) => {
        if (!el) return null;
        const cs = window.getComputedStyle(el);
        return {
          color: cs.color,
          backgroundColor: cs.backgroundColor,
          border: cs.border,
          boxShadow: cs.boxShadow
        };
      };

      return {
        isDarkClass: document.documentElement.classList.contains('dark'),
        body: getColors(body),
        h1: getColors(h1),
        card: getColors(card),
        h3: getColors(h3),
        p: getColors(p),
        ctaH2: getColors(ctaH2),
        totalCards: document.querySelectorAll('.theme-card').length
      };
    })()`);

    console.log('Features Page Light Mode Computed Styles:', JSON.stringify(styles, null, 2));

    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1800,
      deviceScaleFactor: 1.5,
      mobile: false
    });

    await wait(600);

    console.log('Capturing features_light_mode.png...');
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(brainDir, 'features_light_mode.png'), Buffer.from(shot.data, 'base64'));
    console.log('features_light_mode.png saved successfully.');

    // Now test themes page in light mode
    console.log('Navigating to /themes...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/themes' });
    await wait(1500);

    await evaluate(`
      localStorage.setItem('sellerhub_mode', 'light');
      document.documentElement.classList.remove('dark');
    `);
    await wait(600);

    const themeStyles = await evaluate(`(() => {
      const card = document.querySelector('#themes-grid .theme-card');
      const h3 = card ? card.querySelector('h3') : null;
      const p = card ? card.querySelector('p') : null;
      const filterBtn = document.querySelector('.theme-filter-btn:not(.active)');

      const getColors = (el) => {
        if (!el) return null;
        const cs = window.getComputedStyle(el);
        return {
          color: cs.color,
          backgroundColor: cs.backgroundColor
        };
      };

      return {
        card: getColors(card),
        h3: getColors(h3),
        p: getColors(p),
        filterBtn: getColors(filterBtn),
        totalCards: document.querySelectorAll('#themes-grid .theme-card').length
      };
    })()`);
    console.log('Themes Page Light Mode Computed Styles:', JSON.stringify(themeStyles, null, 2));

    console.log('Capturing themes_light_mode.png...');
    const shotThemes = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(brainDir, 'themes_light_mode.png'), Buffer.from(shotThemes.data, 'base64'));
    console.log('themes_light_mode.png saved successfully.');

    ws.close();
    chromeProc.kill();
    process.exit(0);
  });
}

run().catch(err => {
  console.error('Test execution failure:', err);
  if (chromeProc) chromeProc.kill();
  process.exit(1);
});

