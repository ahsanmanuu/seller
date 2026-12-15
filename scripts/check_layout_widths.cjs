const { spawn } = require('child_process');
const port = 9280;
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
      ws.send(JSON.stringify({ id: 1, method: 'Page.navigate', params: { url: 'http://127.0.0.1:3000/seller/customers' } }));
      await sleep(3000);
      ws.send(JSON.stringify({
        id: 2,
        method: 'Runtime.evaluate',
        params: {
          expression: `(() => {
            const html = document.documentElement;
            const body = document.body;
            const content = document.querySelector('div.ml-64');
            const main = document.querySelector('main');
            return {
              windowWidth: window.innerWidth,
              htmlW: html.getBoundingClientRect().width,
              bodyW: body.getBoundingClientRect().width,
              contentW: content ? content.getBoundingClientRect().width : null,
              contentLeft: content ? content.getBoundingClientRect().left : null,
              mainW: main ? main.getBoundingClientRect().width : null,
              mainLeft: main ? main.getBoundingClientRect().left : null
            };
          })()`,
          returnByValue: true
        }
      }));
    };
    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id === 2) {
        console.log('Layout widths:', JSON.stringify(data.result.result ? data.result.result.value : data, null, 2));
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
