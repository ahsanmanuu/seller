const { spawn } = require('child_process');
const http = require('http');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const cdpPort = 9496;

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

async function debugDashboard() {
  const cp = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--no-sandbox',
    'http://127.0.0.1:3000/seller'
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

    async function evaluate(expression) {
      const res = await sendCmd('Runtime.evaluate', { expression, returnByValue: true });
      return res?.result?.value;
    }

    await new Promise(r => ws.onopen = r);
    await new Promise(r => setTimeout(r, 2000));

    const debugInfo = await evaluate(`({
      url: window.location.href,
      notifBtn: !!document.getElementById('seller-notif-btn'),
      customizerBtn: !!document.getElementById('sidebar-visual-customizer-btn'),
      sidebar: !!document.getElementById('seller-parent-sidebar'),
      visualEditorActive: window.isVisualEditorActive,
      customizerSidebarExists: !!document.getElementById('theme-visual-customizer-sidebar')
    })`);
    console.log('DEBUG DASHBOARD:', debugInfo);

    // Try clicking sidebar visual customizer button
    const clickResult = await evaluate(`(() => {
      const btn = document.getElementById('sidebar-visual-customizer-btn');
      if (btn) {
        btn.click();
        return { clicked: true };
      }
      return { clicked: false };
    })()`);
    console.log('CLICK RESULT:', clickResult);

    await new Promise(r => setTimeout(r, 600));

    const customizerState = await evaluate(`({
      visualEditorActive: window.isVisualEditorActive,
      sidebarClass: document.getElementById('theme-visual-customizer-sidebar')?.className
    })`);
    console.log('AFTER CLICK CUSTOMIZER STATE:', customizerState);

  } finally {
    cp.kill();
  }
}

debugDashboard();

