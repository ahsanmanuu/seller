const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9290;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--remote-debugging-port=' + port,
    '--headless=new',
    '--no-sandbox',
    '--window-size=1440,900'
  ]);

  try {
    let listRes = null;
    for (let i = 0; i < 20; i++) {
      try {
        listRes = await fetch('http://127.0.0.1:' + port + '/json');
        if (listRes.ok) break;
      } catch (e) {
        await sleep(250);
      }
    }
    const targets = await listRes.json();
    const pageTarget = targets.find(t => t.type === 'page');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = Math.floor(Math.random() * 1000000);
        function handler(msg) {
          const data = JSON.parse(msg.data);
          if (data.id === id) {
            ws.removeEventListener('message', handler);
            if (data.error) reject(data.error);
            else resolve(data.result);
          }
        }
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await new Promise(r => ws.onopen = r);
    await send('Page.enable');

    console.log('Navigating to orders page...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/orders' });
    await sleep(4000);

    // Open print preview modal for thermal shipping label
    console.log('Opening Thermal Shipping Label Modal...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.openPrintPreviewModal(null, 'label');
      })()`
    });
    await sleep(1000);

    const modalRect = await send('Runtime.evaluate', {
      expression: `(() => {
        const m = document.querySelector('#order-print-preview-modal > div');
        if (!m) return null;
        const r = m.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX),
          y: Math.round(r.top + window.scrollY),
          width: Math.round(r.width),
          height: Math.round(r.height),
          scale: 1
        };
      })()`,
      returnByValue: true
    });

    const clip = modalRect.result ? modalRect.result.value : null;
    console.log('Dialog clip:', clip);
    if (clip) {
      const res1 = await send('Page.captureScreenshot', { format: 'png', clip });
      fs.writeFileSync(path.join(artifactsDir, 'verified_orders_thermal_label_modal.png'), Buffer.from(res1.data, 'base64'));
      console.log('Saved verified_orders_thermal_label_modal.png');

      // Switch to Manifest tab
      await send('Runtime.evaluate', { expression: `window.switchPrintMode('manifest')` });
      await sleep(400);
      const res2 = await send('Page.captureScreenshot', { format: 'png', clip });
      fs.writeFileSync(path.join(artifactsDir, 'verified_orders_carrier_manifest_modal.png'), Buffer.from(res2.data, 'base64'));
      console.log('Saved verified_orders_carrier_manifest_modal.png');

      // Switch to GST Invoice tab
      await send('Runtime.evaluate', { expression: `window.switchPrintMode('invoice')` });
      await sleep(400);
      const res3 = await send('Page.captureScreenshot', { format: 'png', clip });
      fs.writeFileSync(path.join(artifactsDir, 'verified_orders_gst_invoice_modal.png'), Buffer.from(res3.data, 'base64'));
      console.log('Saved verified_orders_gst_invoice_modal.png');
    }

    console.log('Done capturing print modal verification views!');
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

main().catch(console.error);
