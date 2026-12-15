const { spawn } = require('child_process');

async function test() {
  const cp = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9455',
    '--no-sandbox',
    'http://127.0.0.1:3000/store/artisancrafts'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  const list = await fetch('http://127.0.0.1:9455/json/list').then(r => r.json());
  console.log('Targets:', list.map(t => ({ url: t.url, type: t.type })));
  const pageTarget = list.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://'));
  
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  ws.onopen = () => {
    ws.send(JSON.stringify({
      id: 1,
      method: 'Runtime.evaluate',
      params: {
        expression: 'JSON.stringify({ bodyLength: document.body ? document.body.innerHTML.length : 0, readyState: document.readyState, scriptCount: document.querySelectorAll("script").length, scripts: Array.from(document.querySelectorAll("script")).map(s => s.src || "inline: " + s.innerHTML.slice(0, 30)) })',
        returnByValue: true
      }
    }));
  };

  ws.onmessage = (e) => {
    const data = JSON.parse(e.data);
    console.log('Result payload:', JSON.stringify(data.result));
    cp.kill();
    process.exit(0);
  };
}

test().catch(err => {
  console.error(err);
  process.exit(1);
});
