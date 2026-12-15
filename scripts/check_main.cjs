const { spawn } = require('child_process');
const port = 9276;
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
      ws.send(JSON.stringify({ id: 1, method: 'Page.navigate', params: { url: 'http://127.0.0.1:3000/seller/orders' } }));
      await sleep(3000);
      ws.send(JSON.stringify({
        id: 2,
        method: 'Runtime.evaluate',
        params: {
          expression: `(() => {
            const b = document.getElementById("table-sort-trigger-btn");
            const r = b ? b.getBoundingClientRect() : null;
            return {
              w: r ? Math.round(r.width) : null,
              h: r ? Math.round(r.height) : null,
              left: r ? Math.round(r.left) : null,
              top: r ? Math.round(r.top) : null
            };
          })()`,
          returnByValue: true
        }
      }));
    };
    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id === 2) {
        console.log('Main children:', JSON.stringify(data.result.result ? data.result.result.value : data, null, 2));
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
