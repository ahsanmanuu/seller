const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function checkNavDisplay() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9262',
    '--window-size=1440,1000',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(3500);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9262/json', res => {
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

    const info = await send('Runtime.evaluate', {
      expression: `(() => {
        const nav = document.querySelector('header nav');
        if (!nav) return { error: 'No nav found' };
        const cs = window.getComputedStyle(nav);
        return {
          tagName: nav.tagName,
          className: nav.className,
          display: cs.display,
          width: nav.offsetWidth,
          height: nav.offsetHeight,
          windowWidth: window.innerWidth,
          capsuleWidth: document.querySelector('.master-header-capsule')?.offsetWidth
        };
      })()`,
      returnByValue: true
    });

    console.log('Nav display info:', info.result.value);
    ws.close();
  } finally {
    chrome.kill();
  }
}

checkNavDisplay().catch(console.error);

