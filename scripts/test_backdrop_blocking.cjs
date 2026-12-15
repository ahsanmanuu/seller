const http = require('http');
const { spawn } = require('child_process');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const cdpPort = 9466;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function test() {
  const cp = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--no-sandbox',
    '--window-size=1440,900',
    'http://127.0.0.1:3000/seller'
  ]);

  try {
    await sleep(2000);
    const list = await fetch(`http://127.0.0.1:${cdpPort}/json/list`).then(r => r.json());
    const pageTarget = list.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://'));
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.id && pending.has(data.id)) {
        const resolve = pending.get(data.id);
        pending.delete(data.id);
        resolve(data.result);
      }
    };

    function sendCmd(method, params = {}) {
      return new Promise((resolve) => {
        const id = msgId++;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCmd('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      return res?.result?.value;
    }

    await new Promise(r => ws.onopen = r);
    await sendCmd('Page.enable');
    await sendCmd('DOM.enable');

    console.log('1. Opening settings overlay...');
    await evaluate(`window.openSellerSettingsOverlay('theme')`);
    await sleep(800);

    console.log('2. Opening visual customizer sidebar...');
    await evaluate(`window.openVisualCustomizerSidebar()`);
    await sleep(800);

    console.log('3. Checking elementAtPoint for #preview-section-sec_header...');
    const hitElement = await evaluate(`
      (function() {
        const header = document.getElementById('preview-section-sec_header');
        if (!header) return { error: 'No header element found' };
        const rect = header.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const topEl = document.elementFromPoint(centerX, centerY);
        return {
          headerFound: true,
          rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
          point: { x: centerX, y: centerY },
          topElementId: topEl ? topEl.id : null,
          topElementTag: topEl ? topEl.tagName : null,
          topElementClass: topEl ? topEl.className : null,
          isHeader: topEl === header || (header.contains(topEl))
        };
      })()
    `);
    console.log('Hit test result:', JSON.stringify(hitElement, null, 2));

    ws.close();
  } finally {
    try { cp.kill(); } catch (e) {}
  }
}

test().catch(console.error);

