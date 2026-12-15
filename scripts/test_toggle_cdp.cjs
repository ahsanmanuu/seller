const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function testToggle() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9250',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(3500);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9250/json', res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => resolve(JSON.parse(raw)));
      }).on('error', reject);
    });

    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = msgId++;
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

    await send('Runtime.enable');
    await delay(1000);

    const res = await send('Runtime.evaluate', {
      expression: `(() => {
        const initial = document.getElementById('price-pro-display').innerText;
        window.toggleBillingCycle();
        const afterToggle1 = document.getElementById('price-pro-display').innerText;
        window.toggleBillingCycle();
        const afterToggle2 = document.getElementById('price-pro-display').innerText;

        // Also test FAQ #0 toggle
        const faqBefore = document.getElementById('faq-ans-0').className;
        window.toggleFaq(0);
        const faqAfter1 = document.getElementById('faq-ans-0').className;
        window.toggleFaq(0);
        const faqAfter2 = document.getElementById('faq-ans-0').className;

        return { initial, afterToggle1, afterToggle2, faqBefore, faqAfter1, faqAfter2 };
      })()`,
      returnByValue: true
    });

    console.log('Test result:', res.result.value);
    ws.close();
  } finally {
    chrome.kill();
  }
}

testToggle().catch(console.error);

