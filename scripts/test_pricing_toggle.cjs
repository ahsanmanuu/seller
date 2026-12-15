const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function testToggle() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9248',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(2000);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9248/json', res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => resolve(JSON.parse(raw)));
      }).on('error', reject);
    });

    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = msgId++;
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

    await send('Runtime.enable');
    await delay(1000);

    const res = await send('Runtime.evaluate', {
      expression: `(() => {
        const before = document.getElementById('price-pro-display').innerText;
        window.toggleBillingCycle();
        const after1 = document.getElementById('price-pro-display').innerText;
        window.toggleBillingCycle();
        const after2 = document.getElementById('price-pro-display').innerText;
        return { before, after1, after2 };
      })()`,
      returnByValue: true
    });

    console.log('Toggle test result:', res.result.value);
    ws.close();
  } finally {
    chrome.kill();
  }
}

testToggle().catch(console.error);

