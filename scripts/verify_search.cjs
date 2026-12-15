const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function testSearch(port, url, openScript, inputId, gridId) {
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=${port}`,
    '--hide-scrollbars',
    '--window-size=1440,1100',
    url
  ]);

  try {
    await wait(2500);
    const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise(r => ws.addEventListener('open', r));

    let id = 1;
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const curId = id++;
        const timeout = setTimeout(() => {
          ws.removeEventListener('message', handler);
          reject(new Error(`Timeout calling ${method}`));
        }, 10000);
        const handler = (event) => {
          const resp = JSON.parse(event.data);
          if (resp.id === curId) {
            clearTimeout(timeout);
            ws.removeEventListener('message', handler);
            resolve(resp.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    await send('Runtime.evaluate', { expression: openScript });
    await wait(800);

    // Type "heritage" into the search box
    const searchRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const input = document.getElementById('${inputId}');
        input.value = 'heritage';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const grid = document.getElementById('${gridId}');
        const cards = Array.from(grid.querySelectorAll('.grid > div, :scope > div'));
        return {
          inputValue: input.value,
          visibleCardCount: cards.length,
          cardTitles: cards.map(c => c.querySelector('h4') ? c.querySelector('h4').innerText.trim() : '')
        };
      })()`,
      returnByValue: true
    });

    console.log(`Search test result for ${url}:`, JSON.stringify(searchRes.result.value, null, 2));
    ws.close();
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

async function main() {
  await testSearch(9251, 'http://127.0.0.1:3000/', `window.openLiveStoresModal(); setTimeout(() => window.toggleLiveStoreCategoryPopup(true), 400);`, 'modal-popup-cat-search-input', 'modal-popup-categories-grid');
  await wait(1000);
  await testSearch(9252, 'http://127.0.0.1:3000/registered-stores', `window.toggleCategoryPopup(true);`, 'popup-category-search-input', 'popup-categories-grid');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

