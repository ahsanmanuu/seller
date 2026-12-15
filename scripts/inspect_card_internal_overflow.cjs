const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9228',
  '--hide-scrollbars',
  '--window-size=1440,1100',
  'http://127.0.0.1:3000/registered-stores'
]);

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  try {
    await wait(3500);
    const targets = await getJson('http://127.0.0.1:9228/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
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

      // Wait until cards are rendered
      for (let i = 0; i < 20; i++) {
        const check = await send('Runtime.evaluate', {
          expression: `Boolean(document.getElementById('stores-directory-grid') && document.getElementById('stores-directory-grid').children.length > 0)`
        });
        if (check.result && check.result.value) break;
        await wait(500);
      }

      const elements = await send('Runtime.evaluate', {
        expression: `(() => {
          const grid = document.getElementById('stores-directory-grid');
          if (!grid) return { error: 'grid not found' };
          const cards = Array.from(grid.children);
          if (cards.length < 2) return { error: 'cards not loaded yet', count: cards.length };
          
          const card = cards[1]; // Apex Kinetic
          const cardRect = card.getBoundingClientRect();
          const childrenDetails = [];
          
          card.querySelectorAll('*').forEach(el => {
            const r = el.getBoundingClientRect();
            const cs = window.getComputedStyle(el);
            
            const hasScrollOverflowX = el.scrollWidth > el.clientWidth + 0.5;
            const hasScrollOverflowY = el.scrollHeight > el.clientHeight + 0.5;
            const parent = el.parentElement;
            const pr = parent ? parent.getBoundingClientRect() : null;
            const exceedsParentRight = pr ? r.right > pr.right + 0.5 : false;
            const exceedsParentBottom = pr ? r.bottom > pr.bottom + 0.5 : false;
            
            childrenDetails.push({
              tag: el.tagName,
              id: el.id,
              cls: el.className,
              text: el.innerText ? el.innerText.substring(0, 30).replace(/\\n/g, ' ') : '',
              width: r.width,
              height: r.height,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              scrollHeight: el.scrollHeight,
              clientHeight: el.clientHeight,
              hasScrollOverflowX,
              hasScrollOverflowY,
              exceedsParentRight,
              exceedsParentBottom,
              overflow: cs.overflow,
              textOverflow: cs.textOverflow,
              whiteSpace: cs.whiteSpace
            });
          });
          
          return {
            cardId: card.id,
            cardWidth: cardRect.width,
            cardHeight: cardRect.height,
            allChildren: childrenDetails.filter(c => c.hasScrollOverflowX || c.hasScrollOverflowY || c.exceedsParentRight || c.exceedsParentBottom || c.text.includes('Quality') || c.text.includes('Delivery') || c.text.includes('Value') || c.text.includes('Support'))
          };
        })()`,
        returnByValue: true
      });

      console.log('Inspection Result:', JSON.stringify(elements.result.value, null, 2));

      ws.close();
      chromeProc.kill();
      process.exit(0);
    });
  } catch (e) {
    console.error(e);
    chromeProc.kill();
    process.exit(1);
  }
}

run();

