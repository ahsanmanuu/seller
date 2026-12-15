const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function debugHeader() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9265',
    '--window-size=1440,1000',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(3500);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9265/json', res => {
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
        const header = document.querySelector('header');
        const allNavs = document.querySelectorAll('nav');
        return {
          hasHeader: !!header,
          headerOuterHtml: header ? header.outerHTML.slice(0, 300) : 'none',
          navCount: allNavs.length,
          navDetails: Array.from(allNavs).map(n => ({
            parentTag: n.parentElement ? n.parentElement.tagName : 'none',
            parentClass: n.parentElement ? n.parentElement.className : '',
            display: window.getComputedStyle(n).display,
            width: n.offsetWidth,
            height: n.offsetHeight,
            links: Array.from(n.querySelectorAll('a')).map(a => a.innerText.trim())
          }))
        };
      })()`,
      returnByValue: true
    });

    console.log('Header debug result:', JSON.stringify(info.result.value, null, 2));
    ws.close();
  } finally {
    chrome.kill();
  }
}

debugHeader().catch(console.error);

