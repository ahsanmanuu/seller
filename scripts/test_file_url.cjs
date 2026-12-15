const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9275;
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-file-'));
  const chromeProcess = spawn(chromePath, [
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check'
  ]);

  try {
    let connected = false;
    for (let i = 0; i < 30; i++) {
      await sleep(250);
      try {
        const ver = await getJson('http://localhost:' + port + '/json/version');
        if (ver) { connected = true; break; }
      } catch(e) {}
    }
    const tabs = await getJson('http://localhost:' + port + '/json');
    const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
    const ws = new WebSocket(pageTab.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);

    const logs = [];
    ws.onmessage = e => {
      const msg = JSON.parse(e.data);
      if (msg.method === 'Runtime.consoleAPICalled') logs.push(msg.params.args.map(a => a.value || a.description));
      if (msg.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + JSON.stringify(msg.params.exceptionDetails));
    };

    let id = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = id++;
        const handler = e => {
          const m = JSON.parse(e.data);
          if (m.id === curId) {
            ws.removeEventListener('message', handler);
            resolve(m.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    console.log('Navigating to file:///d:/sellerhub/stitch-designs/registered_stores.html ...');
    await send('Page.navigate', { url: 'file:///d:/sellerhub/stitch-designs/registered_stores.html' });
    await sleep(3000);

    console.log('Console logs on file:// load:', logs);

    const evalRes = await send('Runtime.evaluate', {
      expression: '({ totalCards: document.querySelectorAll("[id^=\'dir-card-\']").length, gridExists: !!document.getElementById("stores-directory-grid") })',
      returnByValue: true
    });
    console.log('Eval on file:// load:', evalRes.result.value);

    ws.close();
  } finally {
    chromeProcess.kill();
  }
})();

