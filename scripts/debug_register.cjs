const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function run() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9295',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(1000);
    const targets = await new Promise((res, rej) => {
      http.get('http://127.0.0.1:9295/json', r => {
        let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
      });
    });
    const pt = targets.find(t => t.type === 'page');
    const ws = new WebSocket(pt.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    ws.addEventListener('message', e => {
      const msg = JSON.parse(e.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        console.log('[BROWSER LOG]:', msg.params.type, msg.params.args.map(a => a.value || a.description));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        console.log('[BROWSER EXCEPTION]:', msg.params.exceptionDetails);
      }
    });

    let id = 1;
    function send(method, params = {}) {
      return new Promise(r => {
        const cur = id++;
        const h = ev => {
          const res = JSON.parse(ev.data);
          if (res.id === cur) { ws.removeEventListener('message', h); r(res.result); }
        };
        ws.addEventListener('message', h);
        ws.send(JSON.stringify({ id: cur, method, params }));
      });
    }

    await send('Runtime.enable');
    await send('Page.enable');
    await delay(500);

    const testRes = await send('Runtime.evaluate', {
      expression: `
        (async () => {
          window.toggleAuthModal('register');
          document.getElementById('reg-store-name').value = 'Test Store';
          document.getElementById('reg-email').value = 'test.${Date.now()}@domain.in';
          document.getElementById('reg-mobile').value = '9876543210';
          document.getElementById('reg-password').value = 'Pass123456';
          document.getElementById('reg-confirm-password').value = 'Pass123456';
          window.acceptMerchantAgreement();
          
          try {
            await window.handleSellerRegister({ preventDefault: () => {} });
            return {
              alert: document.getElementById('reg-feedback-alert')?.innerText,
              storeId: localStorage.getItem('sellerhub_active_store_id'),
              url: localStorage.getItem('sellerhub_local_store_url')
            };
          } catch(err) {
            return { error: err.message, stack: err.stack };
          }
        })()
      `,
      awaitPromise: true,
      returnByValue: true
    });

    console.log('Result:', testRes.result.value);
    await delay(2000);
    ws.close();
  } finally {
    chrome.kill();
  }
}

run();

