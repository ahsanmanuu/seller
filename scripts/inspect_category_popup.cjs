const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9245',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9245/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise(r => ws.addEventListener('open', r));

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

    // Open live stores modal
    await send('Runtime.evaluate', { expression: `window.openLiveStoresModal()` });
    await wait(800);

    // Open category popup
    await send('Runtime.evaluate', { expression: `window.toggleLiveStoreCategoryPopup(true)` });
    await wait(500);

    const audit = await send('Runtime.evaluate', {
      expression: `(() => {
        const popup = document.getElementById('live-stores-cat-popup-modal');
        if (!popup) return { error: 'Popup not found' };
        
        const popupBox = popup.querySelector('.relative.w-full');
        const pRect = popup.getBoundingClientRect();
        const bRect = popupBox ? popupBox.getBoundingClientRect() : null;
        const cs = window.getComputedStyle(popup);
        
        // Check elements at center of popup
        const centerX = bRect ? bRect.left + bRect.width / 2 : 720;
        const centerY = bRect ? bRect.top + bRect.height / 2 : 500;
        const topEl = document.elementFromPoint(centerX, centerY);

        // Check header, cards, font sizes
        const titleEl = popup.querySelector('h3');
        const descEl = popup.querySelector('p');
        const cardElements = Array.from(popup.querySelectorAll('.grid > div')).map(c => {
          const cr = c.getBoundingClientRect();
          const title = c.querySelector('h4');
          const p = c.querySelector('p');
          const tCs = title ? window.getComputedStyle(title) : null;
          const pCs = p ? window.getComputedStyle(p) : null;
          return {
            title: title ? title.innerText : '',
            titleFontSize: tCs ? tCs.fontSize : '',
            descFontSize: pCs ? pCs.fontSize : '',
            width: cr.width,
            height: cr.height
          };
        });

        // Check parent hierarchy of popup
        let parent = popup.parentElement;
        const parents = [];
        while (parent && parent !== document.body) {
          parents.push({
            tag: parent.tagName,
            id: parent.id,
            cls: parent.className.substring(0, 40),
            zIndex: window.getComputedStyle(parent).zIndex,
            position: window.getComputedStyle(parent).position,
            overflow: window.getComputedStyle(parent).overflow
          });
          parent = parent.parentElement;
        }

        return {
          popupRect: pRect,
          boxRect: bRect,
          zIndex: cs.zIndex,
          position: cs.position,
          topElementAtCenter: topEl ? { tag: topEl.tagName, id: topEl.id, cls: topEl.className.substring(0, 40) } : null,
          parents,
          cardElements
        };
      })()`,
      returnByValue: true
    });

    console.log('Category Popup Inspection Audit:');
    console.log(JSON.stringify(audit.result.value, null, 2));

    ws.close();
    chromeProc.kill();
    process.exit(0);
  } catch (err) {
    console.error(err);
    chromeProc.kill();
    process.exit(1);
  }
}

run();

