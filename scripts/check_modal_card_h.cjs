const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
    '--remote-debugging-port=9226',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9226/json/list');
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

    await send('Runtime.evaluate', { expression: `window.openLiveStoresModal()` });
    await wait(500);

    // Apply auto-rows-max to the grid
    await send('Runtime.evaluate', {
      expression: `(() => {
        const grid = document.getElementById('live-stores-card-grid');
        grid.style.gridAutoRows = 'max-content';
      })()`
    });
    await wait(500);

    const report = await send('Runtime.evaluate', {
      expression: `(() => {
        const card = document.getElementById('store-card-store_apex_02');
        const cs = window.getComputedStyle(card);
        const children = Array.from(card.children).map(c => ({
          tag: c.tagName,
          cls: c.className.substring(0, 30),
          h: c.getBoundingClientRect().height,
          sh: c.scrollHeight
        }));
        const r = card.getBoundingClientRect();
        return {
          styleHeight: card.style.height,
          styleMinHeight: card.style.minHeight,
          styleMaxHeight: card.style.maxHeight,
          computedHeight: cs.height,
          computedMinHeight: cs.minHeight,
          computedMaxHeight: cs.maxHeight,
          cardRect: { width: r.width, height: r.height, top: r.top, bottom: r.bottom },
          children
        };
      })()`,
      returnByValue: true
    });

    console.log('Card styles:', JSON.stringify(report.result.value, null, 2));

    ws.close();
    chromeProc.kill();
  } catch (e) {
    console.error(e);
    chromeProc.kill();
  }
}

run();
