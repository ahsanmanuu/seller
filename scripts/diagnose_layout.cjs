const { spawn } = require('child_process');
const http = require('http');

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

async function check() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--remote-debugging-port=9229',
    '--headless=new',
    '--no-first-run',
    '--disable-gpu',
    '--window-size=1440,1050',
    'http://localhost:3000/seller/orders'
  ]);

  await sleep(1500);
  const list = await getJson('http://127.0.0.1:9229/json/list');
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);

  ws.onopen = async () => {
    ws.send(JSON.stringify({
      id: 1,
      method: 'Runtime.evaluate',
      params: {
        expression: `
          (() => {
            const typo = document.getElementById('typography-studio-modal');
            const main = document.querySelector('main');
            const aside = document.querySelector('aside');
            const wrapper = document.querySelector('.ml-64');
            return {
              typoDisplay: typo ? window.getComputedStyle(typo).display : 'none',
              mainWidth: main ? main.getBoundingClientRect().width : 0,
              asideWidth: aside ? aside.getBoundingClientRect().width : 0,
              wrapperWidth: wrapper ? wrapper.getBoundingClientRect().width : 0,
              bodyWidth: document.body.getBoundingClientRect().width,
              windowWidth: window.innerWidth
            };
          })()
        `,
        returnByValue: true
      }
    }));
  };

  ws.onmessage = (msg) => {
    const res = JSON.parse(msg.data);
    if (res.id === 1) {
      console.log('Layout diagnostics:', res.result.value);
      chrome.kill();
      process.exit(0);
    }
  };
}

check().catch(e => { console.error(e); process.exit(1); });

