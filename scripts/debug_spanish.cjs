const http = require('http');
const { spawn } = require('child_process');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

async function test() {
  const p = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--disable-extensions',
    '--remote-debugging-port=9257',
    '--window-size=1600,1200',
    'about:blank'
  ]);
  await wait(2500);
  const list = await new Promise((res, rej) => http.get('http://127.0.0.1:9257/json/list', r => {
    let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
  }).on('error', rej));
  const pageTarget = list.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://'));
  if (!pageTarget) throw new Error('No valid page target found!');
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 1;
  const send = (m, params = {}) => new Promise((resolve, reject) => {
    const mid = id++;
    const h = (e) => {
      const res = JSON.parse(e.data);
      if (res.id === mid) {
        ws.removeEventListener('message', h);
        if (res.error) reject(res.error);
        else resolve(res.result);
      }
    };
    ws.addEventListener('message', h);
    ws.send(JSON.stringify({ id: mid, method: m, params }));
  });
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Runtime.enable');
  await send('Console.enable');

  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.method === 'Network.requestWillBeSent') {
      console.log('REQUEST:', msg.params.requestId, msg.params.request.url);
    }
    if (msg.method === 'Network.responseReceived') {
      const url = msg.params.response.url;
      if (url.includes('translator') || url.includes('seller')) {
        console.log('NETWORK RESPONSE:', url, msg.params.response.status);
      }
    }
    if (msg.method === 'Network.loadingFailed') {
      console.log('NETWORK FAILED:', msg.params.requestId, msg.params.errorText);
    }
    if (msg.method === 'Console.messageAdded' || msg.method === 'Runtime.consoleAPICalled') {
      console.log('BROWSER LOG:', JSON.stringify(msg.params));
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.log('BROWSER EXCEPTION:', JSON.stringify(msg.params.exceptionDetails));
    }
  });

  await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
  await wait(3000);

  const evalTest = await send('Runtime.evaluate', {
    expression: `(async () => {
      const scripts = Array.from(document.querySelectorAll('script')).map(s => s.src);
      let loadErr = null;
      try {
        const text = await (await fetch('/static/universal_translator.js')).text();
        const f = new Function(text);
        f();
      } catch (err) {
        loadErr = err.toString() + ' \\n ' + (err.stack || '');
      }
      return {
        scripts,
        loadErr,
        typeofSet: typeof window.setPlatformLanguage,
        typeofGet: typeof window.getCurrentLanguage
      };
    })()`,
    awaitPromise: true,
    returnByValue: true
  });
  console.log('Eval test result:', JSON.stringify(evalTest.result.value, null, 2));

  console.log('Calling setPlatformLanguage(es)...');
  await send('Runtime.evaluate', {
    expression: `window.setPlatformLanguage('es');`,
    awaitPromise: true
  });
  await wait(3000);

  const check = await send('Runtime.evaluate', {
    expression: `({
      lang: window.getCurrentLanguage(),
      htmlLang: document.documentElement.getAttribute('lang'),
      dashboardText: document.querySelector('aside a[href="/seller"] div span:last-child')?.textContent,
      ordersText: document.querySelector('aside a[href="#orders-ledger-section"] div span:last-child')?.textContent,
      bannerTitle: document.querySelector('h2')?.textContent
    })`,
    returnByValue: true
  });
  console.log('Spanish check result:', JSON.stringify(check.result));
  p.kill();
}
test().catch(console.error);
