const { spawn } = require('child_process');
const http = require('http');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const cdpPort = 9491;

function getJsonWithRetry(url, retries = 30, interval = 300) {
  return new Promise((resolve, reject) => {
    function attempt(count) {
      http.get(url, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try { resolve(JSON.parse(raw)); }
          catch (e) {
            if (count > 0) setTimeout(() => attempt(count - 1), interval);
            else reject(new Error('Invalid JSON from ' + url));
          }
        });
      }).on('error', (err) => {
        if (count > 0) setTimeout(() => attempt(count - 1), interval);
        else reject(err);
      });
    }
    attempt(retries);
  });
}

async function debugT15() {
  const cp = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--no-sandbox',
    'http://127.0.0.1:3000/store/artisancrafts'
  ]);

  try {
    const list = await getJsonWithRetry(`http://127.0.0.1:${cdpPort}/json/list`);
    const pageTarget = list.find(t => t.type === 'page');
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

    await new Promise(r => ws.onopen = r);
    await sendCmd('Runtime.enable');

    for (let i = 0; i < 30; i++) {
      const res = await sendCmd('Runtime.evaluate', {
        expression: `typeof window.openVisualCustomizerSidebar === 'function'`,
        returnByValue: true
      });
      if (res?.result?.value === true) break;
      await new Promise(r => setTimeout(r, 400));
    }

    const t15 = await sendCmd('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('preview-bar-btn-visual');
        const beforeClick = {
          hasBtn: !!btn,
          activeBefore: window.isVisualEditorActive
        };
        if (btn) btn.click();
        return {
          beforeClick,
          activeAfterImmediate: window.isVisualEditorActive
        };
      })()`,
      returnByValue: true
    });
    console.log('T15 IMMEDIATE:', t15?.result?.value);

    await new Promise(r => setTimeout(r, 600));

    const t15After = await sendCmd('Runtime.evaluate', {
      expression: `({
        active: window.isVisualEditorActive,
        sidebarClass: document.getElementById('theme-visual-customizer-sidebar')?.className
      })`,
      returnByValue: true
    });
    console.log('T15 AFTER 600ms:', t15After?.result?.value);

    // Now try clicking a component
    const clickComp = await sendCmd('Runtime.evaluate', {
      expression: `(() => {
        const sec = document.getElementById('preview-section-sec_announcement');
        if (sec) {
          sec.click();
          return { clicked: true, secExists: true };
        }
        return { clicked: false, secExists: false };
      })()`,
      returnByValue: true
    });
    console.log('CLICK COMPONENT:', clickComp?.result?.value);

    await new Promise(r => setTimeout(r, 600));

    const inspectorState = await sendCmd('Runtime.evaluate', {
      expression: `({
        modalHidden: document.getElementById('visual-inspector-modal')?.classList.contains('hidden'),
        sideInspectorClass: document.getElementById('theme-component-inspector-sidebar')?.className
      })`,
      returnByValue: true
    });
    console.log('INSPECTOR STATE:', inspectorState?.result?.value);

  } finally {
    cp.kill();
  }
}

debugT15();

