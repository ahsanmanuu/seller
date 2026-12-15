const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');

async function run() {
  const cdpPort = 9335;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--remote-debugging-port=' + cdpPort,
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,1100'
  ]);
  await new Promise(r => setTimeout(r, 1800));

  const raw = await new Promise((res, rej) => http.get('http://127.0.0.1:' + cdpPort + '/json', r => {
    let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
  }));
  const ws = new WebSocket(raw[0].webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);

  let id = 1;
  const send = (m, p = {}) => new Promise((resolve) => {
    const cur = id++;
    const handler = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id === cur) { ws.removeEventListener('message', handler); resolve(msg.result); }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: cur, method: m, params: p }));
  });

  await send('Page.navigate', { url: 'http://127.0.0.1:3000/store/artisancrafts' });
  await new Promise(r => setTimeout(r, 2000));
  await send('Runtime.evaluate', { expression: 'document.getElementById("preview-section-sec_showcase").scrollIntoView({behavior: "instant", block: "center"})' });
  await new Promise(r => setTimeout(r, 1000));

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('C:/Users/MANUU/.gemini/antigravity/brain/97fe9019-4762-4f6f-be46-0a66234e8f87/verified_live_storefront_product_cards.png', Buffer.from(shot.data, 'base64'));
  console.log('Product cards screenshot saved!');
  ws.close();
  chrome.kill();
}
run();

