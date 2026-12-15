const { spawn } = require('child_process');
const port = 9284;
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
      await sleep(2000);
      ws.send(JSON.stringify({
        id: 2,
        method: 'Runtime.evaluate',
        params: {
          expression: `(() => {
            const el = document.querySelector('div.ml-64');
            const cs = window.getComputedStyle(el);
            return {
              orders_display: cs.display,
              orders_flexGrow: cs.flexGrow,
              orders_width: cs.width,
              orders_maxWidth: cs.maxWidth,
              orders_minWidth: cs.minWidth,
              orders_marginLeft: cs.marginLeft
            };
          })()`,
          returnByValue: true
        }
      }));
    };

    ws.onmessage = async (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id === 2) {
        console.log('Orders computed:', JSON.stringify(data.result.result ? data.result.result.value : data, null, 2));
        ws.send(JSON.stringify({ id: 3, method: 'Page.navigate', params: { url: 'http://127.0.0.1:3000/seller/customers' } }));
        await sleep(2000);
        ws.send(JSON.stringify({
          id: 4,
          method: 'Runtime.evaluate',
          params: {
            expression: `(() => {
              const el = document.querySelector('div.ml-64');
              const cs = window.getComputedStyle(el);
              return {
                cust_display: cs.display,
                cust_flexGrow: cs.flexGrow,
                cust_width: cs.width,
                cust_maxWidth: cs.maxWidth,
                cust_minWidth: cs.minWidth,
                cust_marginLeft: cs.marginLeft
              };
            })()`,
            returnByValue: true
          }
        }));
      } else if (data.id === 4) {
        console.log('Customers computed:', JSON.stringify(data.result.result ? data.result.result.value : data, null, 2));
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

