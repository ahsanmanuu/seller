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
    '--remote-debugging-port=9246',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/registered-stores'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9246/json/list');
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

    // Open category popup on registered_stores.html
    await send('Runtime.evaluate', { expression: `window.toggleCategoryPopup(true)` });
    await wait(500);

    const audit = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('category-popup-modal');
        if (!modal) return { error: 'category-popup-modal not found' };
        const cs = window.getComputedStyle(modal);
        const grid = document.getElementById('popup-categories-grid');
        const cards = grid ? Array.from(grid.children).map(c => {
          const title = c.querySelector('h4');
          const p = c.querySelector('p');
          const tCs = title ? window.getComputedStyle(title) : null;
          const pCs = p ? window.getComputedStyle(p) : null;
          return {
            title: title ? title.innerText : '',
            titleFontSize: tCs ? tCs.fontSize : '',
            descFontSize: pCs ? pCs.fontSize : '',
            htmlSnippet: c.outerHTML.substring(0, 150)
          };
        }) : [];

        return {
          zIndex: cs.zIndex,
          position: cs.position,
          cardsCount: cards.length,
          cards
        };
      })()`,
      returnByValue: true
    });

    console.log('Registered Stores Page Popup Audit:');
    console.log(JSON.stringify(audit.result.value, null, 2));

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

