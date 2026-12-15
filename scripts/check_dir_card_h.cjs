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
    '--remote-debugging-port=9225',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/registered-stores'
  ]);

  try {
    await wait(3500);
    const targets = await getJson('http://127.0.0.1:9225/json/list');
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

    const report = await send('Runtime.evaluate', {
      expression: `(() => {
        const card = document.getElementById('dir-card-store_apex_02');
        if (!card) return { error: 'dir-card-store_apex_02 not found' };
        const cs = window.getComputedStyle(card);
        const children = Array.from(card.children).map(c => ({
          tag: c.tagName,
          cls: c.className.substring(0, 30),
          h: c.getBoundingClientRect().height,
          sh: c.scrollHeight
        }));
        
        // Also check inside child 1 (body)
        const body = card.children[1];
        const bodyChildren = body ? Array.from(body.children).map(c => ({
          tag: c.tagName,
          cls: c.className.substring(0, 30),
          h: c.getBoundingClientRect().height,
          sh: c.scrollHeight
        })) : [];

        // Check scorecard panel
        const panel = card.querySelector('.rounded-2xl.p-4');
        const panelRect = panel ? panel.getBoundingClientRect() : null;

        // Check the 4 metric cards inside the matrix
        const matrix = card.querySelector('.grid.grid-cols-2');
        const matrixRect = matrix ? matrix.getBoundingClientRect() : null;
        const matrixChildren = matrix ? Array.from(matrix.children).map(tile => {
          const tr = tile.getBoundingClientRect();
          return {
            text: (tile.innerText || '').replace(/\\n/g, ' '),
            w: tr.width,
            h: tr.height,
            sw: tile.scrollWidth,
            cw: tile.clientWidth,
            sh: tile.scrollHeight,
            ch: tile.clientHeight,
            overflowX: tile.scrollWidth > tile.clientWidth,
            overflowY: tile.scrollHeight > tile.clientHeight
          };
        }) : [];

        return {
          cardRect: card.getBoundingClientRect(),
          computedHeight: cs.height,
          children,
          bodyChildren,
          panelRect,
          matrixRect,
          matrixChildren
        };
      })()`,
      returnByValue: true
    });

    console.log('Registered page card analysis:', JSON.stringify(report.result.value, null, 2));

    ws.close();
    chromeProc.kill();
  } catch (e) {
    console.error(e);
    chromeProc.kill();
  }
}

run();

