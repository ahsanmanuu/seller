const { spawn } = require('child_process');
const port = 9292;
const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--remote-debugging-port=' + port,
  '--headless=new',
  '--no-sandbox',
  '--window-size=1440,900'
]);

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

setTimeout(async () => {
  try {
    let listRes = null;
    for (let i = 0; i < 20; i++) {
      try {
        listRes = await fetch('http://127.0.0.1:' + port + '/json');
        if (listRes.ok) break;
      } catch (e) {
        await sleep(250);
      }
    }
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
            const m = document.getElementById('order-print-preview-modal');
            const d = m ? m.firstElementChild : null;
            window.openPrintPreviewModal(null, 'label');
            return {
              modalExists: !!m,
              modalDisplay: m ? m.style.display : null,
              modalClass: m ? m.className : null,
              dExists: !!d,
              dRect: d ? d.getBoundingClientRect() : null,
              allOrdersLen: typeof allOrdersData !== 'undefined' ? allOrdersData.length : -1
            };
          })()`,
          returnByValue: true
        }
      }));
    };

    ws.onmessage = async (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id === 2) {
        console.log('Raw data:', JSON.stringify(data, null, 2));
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
