const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9222',
  '--hide-scrollbars',
  'http://127.0.0.1:3000/'
]);

function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  await wait(2000);
  const targets = await getJson('http://127.0.0.1:9222/json/list');
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  const wsEndpoint = pageTarget.webSocketDebuggerUrl;

  const ws = new WebSocket(wsEndpoint);

  ws.addEventListener('open', async () => {
    let id = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = id++;
        const handler = (event) => {
          const resp = JSON.parse(event.data);
          if (resp.id === curId) {
            ws.removeEventListener('message', handler);
            resolve(resp);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await wait(1500);

    console.log('--- BEFORE TRANSLATION ---');
    let res = await send('Runtime.evaluate', {
      expression: `
        Array.from(document.querySelectorAll('.material-symbols-outlined')).slice(0, 5).map(el => ({
          outerHTML: el.outerHTML,
          computedFont: window.getComputedStyle(el).fontFamily
        }))
      `,
      returnByValue: true
    });
    console.log(JSON.stringify(res.result?.result?.value, null, 2));

    console.log('--- CALLING setPlatformLanguage("ml") ---');
    await send('Runtime.evaluate', { expression: `window.setPlatformLanguage('ml')` });
    await wait(2500);

    console.log('--- AFTER TRANSLATION ---');
    res = await send('Runtime.evaluate', {
      expression: `
        Array.from(document.querySelectorAll('.material-symbols-outlined')).slice(0, 5).map(el => ({
          outerHTML: el.outerHTML,
          computedFont: window.getComputedStyle(el).fontFamily
        }))
      `,
      returnByValue: true
    });
    console.log(JSON.stringify(res.result?.result?.value, null, 2));

    ws.close();
    chromeProc.kill();
    process.exit(0);
  });
}

run().catch(err => {
  console.error(err);
  chromeProc.kill();
  process.exit(1);
});
