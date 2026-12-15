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
    '--remote-debugging-port=9235',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/registered-stores'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9235/json/list');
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

    // Inspect view directory page controls section
    const dirControls = await send('Runtime.evaluate', {
      expression: `(() => {
        const sec = document.querySelector('section.max-w-7xl.mx-auto');
        if (!sec) return { error: 'section not found' };
        const rect = sec.getBoundingClientRect();
        const trendingContainer = document.getElementById('trending-tabs-container');
        const pills = document.getElementById('dynamic-category-pills');
        const search = document.getElementById('store-search-input');
        return {
          rect,
          trendingScrollWidth: trendingContainer ? trendingContainer.scrollWidth : null,
          trendingClientWidth: trendingContainer ? trendingContainer.clientWidth : null,
          trendingHasScroll: trendingContainer ? trendingContainer.scrollWidth > trendingContainer.clientWidth : null,
          pillsChildrenCount: pills ? pills.children.length : 0,
          pillsScrollWidth: pills ? pills.scrollWidth : null,
          pillsClientWidth: pills ? pills.clientWidth : null,
          pillsHtml: pills ? pills.innerHTML.trim().substring(0, 300) : ''
        };
      })()`,
      returnByValue: true
    });

    console.log('Directory Page Controls:', JSON.stringify(dirControls.result.value, null, 2));

    // Capture controls screenshot
    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 0, y: 150, width: 1440, height: 400, scale: 1 }
    });
    fs.writeFileSync(path.join(artifactDir, 'debug_dir_controls.png'), Buffer.from(shot.data, 'base64'));

    // Now navigate to landing page and open modal
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await wait(2500);

    await send('Runtime.evaluate', { expression: `window.openLiveStoresModal()` });
    await wait(1000);

    const modalControls = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('live-stores-modal');
        if (!modal) return { error: 'modal not found' };
        const pillContainer = modal.querySelector('.flex.items-center.gap-2.border-b');
        return {
          pillContainerHtml: pillContainer ? pillContainer.innerHTML.trim() : null,
          hasSearch: !!modal.querySelector('input[type="text"]'),
          hasCategoryPopupBtn: !!modal.querySelector('#btn-open-category-popup'),
          hasTrendingTabs: !!modal.querySelector('#trending-tabs-container')
        };
      })()`,
      returnByValue: true
    });

    console.log('Modal Controls:', JSON.stringify(modalControls.result.value, null, 2));

    const modalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'debug_modal_controls.png'), Buffer.from(modalShot.data, 'base64'));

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

