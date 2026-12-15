const { spawn } = require('child_process');
const http = require('http');
const port = 9270;
const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--remote-debugging-port=' + port,
  '--headless=new',
  '--no-sandbox',
  '--window-size=1440,900'
]);

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

setTimeout(async () => {
  try {
    const listRes = await fetch('http://127.0.0.1:' + port + '/json');
    const targets = await listRes.json();
    const pageTarget = targets.find(t => t.type === 'page');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    ws.onopen = async () => {
      ws.send(JSON.stringify({ id: 1, method: 'Page.navigate', params: { url: 'http://127.0.0.1:3000/seller/customers' } }));
      await sleep(2000);
      ws.send(JSON.stringify({
        id: 2,
        method: 'Runtime.evaluate',
        params: {
          expression: `(() => {
            const b = document.getElementById("customer-sort-trigger-btn");
            const p = document.getElementById("customer-filter-toolbar");
            const r = b ? b.getBoundingClientRect() : null;
            const pr = p ? p.getBoundingClientRect() : null;
            return {
              btn: r ? { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom } : null,
              toolbar: pr ? { left: pr.left, top: pr.top, width: pr.width, height: pr.height } : null,
              innerWidth: window.innerWidth,
              scrollX: window.scrollX,
              scrollY: window.scrollY
            };
          })()`,
          returnByValue: true
        }
      }));
    };
    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id === 2) {
        console.log('DOM Evaluation:', JSON.stringify(data.result.result ? data.result.result.value : data, null, 2));
        chromeProc.kill();
        process.exit(0);
      }
    };
  } catch(e) {
    console.error(e);
    chromeProc.kill();
    process.exit(1);
  }
}, 1000);
