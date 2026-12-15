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
    '--remote-debugging-port=9227',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9227/json/list');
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

    // Open modal
    await send('Runtime.evaluate', { expression: `window.openLiveStoresModal()` });
    await wait(1000);

    const report = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('live-stores-modal');
        if (!modal) return { error: 'modal not found' };
        const grid = document.getElementById('live-stores-card-grid');
        const card = document.getElementById('store-card-store_apex_02');
        if (!card) return { error: 'store_apex_02 card not found in modal' };
        
        const cardRect = card.getBoundingClientRect();
        const gridRect = grid.getBoundingClientRect();
        const overflows = [];
        
        card.querySelectorAll('*').forEach(el => {
          if (el.scrollWidth > el.clientWidth + 0.5) {
            overflows.push({
              tag: el.tagName,
              cls: el.className,
              text: el.innerText ? el.innerText.substring(0, 30) : '',
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              diff: el.scrollWidth - el.clientWidth
            });
          }
        });
        
        return {
          cardWidth: cardRect.width,
          cardHeight: cardRect.height,
          gridWidth: gridRect.width,
          gridHeight: gridRect.height,
          cardScrollHeight: card.scrollHeight,
          overflows
        };
      })()`,
      returnByValue: true
    });

    console.log('Modal inspection report:', JSON.stringify(report.result.value, null, 2));

    ws.close();
    chromeProc.kill();
  } catch (e) {
    console.error(e);
    chromeProc.kill();
  }
}

run();

