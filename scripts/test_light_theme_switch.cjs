const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9233;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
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
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    'http://localhost:3000/seller/orders'
  ]);

  try {
    let list = null;
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      try {
        list = await getJson(`http://127.0.0.1:${port}/json/list`);
        if (list && list.length > 0) break;
      } catch (e) {}
    }
    const pageTarget = list.find(t => t.type === 'page');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);

    let id = 1;
    function evalCode(expr) {
      return new Promise((resolve, reject) => {
        const curId = id++;
        ws.onmessage = (ev) => {
          const msg = JSON.parse(ev.data);
          if (msg.id === curId) resolve(msg.result?.result?.value);
        };
        ws.send(JSON.stringify({ id: curId, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
      });
    }

    await sleep(2000);
    const initialBg = await evalCode(`getComputedStyle(document.body).backgroundColor`);
    console.log('Initial body bg:', initialBg);

    await evalCode(`
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    `);
    await sleep(500);
    const lightBg = await evalCode(`getComputedStyle(document.body).backgroundColor`);
    console.log('Light mode body bg:', lightBg);

    const htmlClasses = await evalCode(`document.documentElement.className`);
    console.log('HTML classes after remove:', htmlClasses);

    ws.close();
  } finally {
    chromeProc.kill();
  }
}

run().catch(console.error);

