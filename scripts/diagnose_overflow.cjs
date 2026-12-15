const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9226',
  '--hide-scrollbars',
  '--window-size=1440,1100',
  'http://127.0.0.1:3000/registered-stores'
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
  try {
    await wait(2000);
    const targets = await getJson('http://127.0.0.1:9226/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No target page found');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    ws.addEventListener('open', async () => {
      let id = 1;
      function send(method, params = {}) {
        return new Promise(resolve => {
          const curId = id++;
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

      async function evaluate(expression) {
        const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        return res && res.result ? res.result.value : (res ? res.value : null);
      }

      await send('Page.enable');
      await send('DOM.enable');

      await wait(1500);

      const overflowReport = await evaluate(`(() => {
        const docWidth = document.documentElement.clientWidth;
        const overflowing = [];
        document.querySelectorAll('*').forEach(el => {
          const rect = el.getBoundingClientRect();
          if (rect.right > docWidth + 1) {
            overflowing.push({
              tag: el.tagName,
              id: el.id,
              className: el.className,
              rectRight: rect.right,
              docWidth
            });
          }
          if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'auto' && getComputedStyle(el).overflowX !== 'scroll') {
            overflowing.push({
              tag: el.tagName,
              id: el.id,
              className: el.className,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              type: 'internal_overflow_x'
            });
          }
        });

        // Also check cards specifically
        const cards = Array.from(document.querySelectorAll('[id^="dir-card-"]'));
        const cardIssues = cards.map(c => {
          const topBar = c.querySelector('.visit-store-btn-top')?.parentElement;
          const liveBadge = topBar?.querySelector('.notranslate');
          const topBtn = c.querySelector('.visit-store-btn-top');
          const topBarRect = topBar?.getBoundingClientRect();
          const liveBadgeRect = liveBadge?.getBoundingClientRect();
          const topBtnRect = topBtn?.getBoundingClientRect();
          
          let collided = false;
          if (liveBadgeRect && topBtnRect) {
            collided = liveBadgeRect.right > topBtnRect.left;
          }

          return {
            id: c.id,
            cardWidth: c.offsetWidth,
            collided,
            liveBadgeRight: liveBadgeRect?.right,
            topBtnLeft: topBtnRect?.left,
            cScrollHeight: c.scrollHeight,
            cClientHeight: c.clientHeight
          };
        });

        return {
          docWidth,
          overflowingCount: overflowing.length,
          overflowing: overflowing.slice(0, 10),
          cardIssues: cardIssues.slice(0, 3)
        };
      })()`);

      console.log('Overflow Report:', JSON.stringify(overflowReport, null, 2));

      ws.close();
      chromeProc.kill();
      process.exit(0);
    });
  } catch (err) {
    console.error('Detection failed:', err);
    chromeProc.kill();
    process.exit(1);
  }
}

run();

