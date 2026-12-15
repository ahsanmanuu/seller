const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function checkHeaderWidths() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9258',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(3500);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9258/json', res => {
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

    const widths = [1024, 1100, 1200, 1280, 1440];
    const results = [];

    for (const w of widths) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: 800,
        deviceScaleFactor: 1,
        mobile: false
      });
      await delay(400);

      const check = await send('Runtime.evaluate', {
        expression: `(() => {
          const capsule = document.querySelector('.master-header-capsule');
          const nav = document.querySelector('header nav');
          const logo = document.querySelector('header .shrink-0');
          const cluster = document.querySelector('.header-action-cluster');
          const mobileBtn = document.getElementById('mobile-menu-btn');

          return {
            viewportWidth: ${w},
            capsuleWidth: capsule ? capsule.offsetWidth : 0,
            capsuleScrollWidth: capsule ? capsule.scrollWidth : 0,
            hasCapsuleOverflow: capsule ? capsule.scrollWidth > capsule.offsetWidth : false,
            navVisible: nav ? window.getComputedStyle(nav).display !== 'none' : false,
            navWidth: nav ? nav.offsetWidth : 0,
            clusterWidth: cluster ? cluster.offsetWidth : 0,
            mobileBtnVisible: mobileBtn ? window.getComputedStyle(mobileBtn).display !== 'none' : false
          };
        })()`,
        returnByValue: true
      });
      results.push(check.result.value);
    }

    console.log('\n--- HEADER WIDTHS CHECK ---');
    console.log(JSON.stringify(results, null, 2));

    ws.close();
  } finally {
    chrome.kill();
  }
}

checkHeaderWidths().catch(console.error);

