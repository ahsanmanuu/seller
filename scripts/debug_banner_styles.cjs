const { spawn } = require('child_process');
const http = require('http');

async function test() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9299',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  http.get('http://127.0.0.1:9299/json', res => {
    let raw = '';
    res.on('data', c => raw += c);
    res.on('end', () => {
      const targets = JSON.parse(raw);
      const target = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
      if (!target) {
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
        await new Promise(resolve => {
          const loadHandler = (event) => {
            const resp = JSON.parse(event.data);
            if (resp.method === 'Page.loadEventFired') {
              ws.removeEventListener('message', loadHandler);
              resolve();
            }
          };
          ws.addEventListener('message', loadHandler);
          send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
        });
        await new Promise(r => setTimeout(r, 1000));
        await send('Runtime.evaluate', { expression: "window.toggleAuthModal('signin');" });
        await new Promise(r => setTimeout(r, 600));

        const res = await send('Runtime.evaluate', {
          expression: `(() => {
            const modal = document.getElementById('auth-modal');
            const banner = modal ? modal.querySelector('.lg\\\\:col-span-5') : null;
            if (!banner) return { found: false, modalFound: !!modal };
            const style = window.getComputedStyle(banner);
            const rect = banner.getBoundingClientRect();
            const elements = Array.from(banner.querySelectorAll('*')).map(el => {
              const cs = window.getComputedStyle(el);
              return {
                tag: el.tagName,
                id: el.id,
                className: el.className,
                text: el.innerText ? el.innerText.substring(0, 40).replace(/\\n/g, ' ') : '',
                color: cs.color,
                bg: cs.backgroundColor,
                display: cs.display,
                visibility: cs.visibility,
                opacity: cs.opacity,
                w: el.offsetWidth,
                h: el.offsetHeight
              };
            }).filter(x => x.text || x.tag === 'IMG');
            return {
              modalFound: !!modal,
              bannerFound: true,
              display: style.display,
              rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
              elements: elements
            };
          })()`,
          returnByValue: true
        });

        console.log('Banner inspection:', JSON.stringify(res.result.value, null, 2));
        ws.close();
        chrome.kill();
      });
    });
  });
}
test();
