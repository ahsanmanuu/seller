const { spawn } = require('child_process');
const http = require('http');

async function check() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9297',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  http.get('http://127.0.0.1:9297/json', res => {
    let raw = '';
    res.on('data', c => raw += c);
    res.on('end', async () => {
      const targets = JSON.parse(raw);
      const target = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
      if (!target) {
        console.log('No page target found');
        chrome.kill();
        return;
      }
      const ws = new WebSocket(target.webSocketDebuggerUrl);
      ws.addEventListener('open', async () => {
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

        await send('Page.enable');
        await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
        await new Promise(r => setTimeout(r, 2000));

        const res = await send('Runtime.evaluate', {
          expression: `(() => {
            const a = document.getElementById('header-admin-btn');
            const s = document.getElementById('header-signin-btn');
            const c = document.getElementById('header-cta-btn');
            const navAdmin = document.querySelector('header nav a[href="/admin"]');
            return {
              url: window.location.href,
              clusterAdmin: { found: !!a, text: a ? a.innerText.trim() : null, rect: a ? a.getBoundingClientRect() : null },
              navAdmin: { found: !!navAdmin, text: navAdmin ? navAdmin.innerText.trim() : null, rect: navAdmin ? navAdmin.getBoundingClientRect() : null },
              signIn: { found: !!s, text: s ? s.innerText.trim() : null, rect: s ? s.getBoundingClientRect() : null },
              cta: { found: !!c, text: c ? c.innerText.trim() : null, rect: c ? c.getBoundingClientRect() : null }
            };
          })()`,
          returnByValue: true
        });

        console.log('Result:', JSON.stringify(res.result.value, null, 2));
        ws.close();
        chrome.kill();
      });
    });
  });
}
check();
