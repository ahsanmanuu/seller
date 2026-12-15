const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9295;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--remote-debugging-port=' + port,
    '--headless=new',
    '--no-sandbox',
    '--window-size=1440,960'
  ]);

  try {
    let listRes = null;
    for (let i = 0; i < 30; i++) {
      try {
        listRes = await fetch('http://127.0.0.1:' + port + '/json');
        if (listRes.ok) break;
      } catch (e) {
        await sleep(200);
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
    await send('DOM.enable');

    // 1. ORDERS PAGE: Top Metrics (including Cancelled Card) and Cancel Modal
    console.log('Navigating to orders page...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/orders' });
    await sleep(3500);

    // Capture Cancelled Orders Metric Card
    console.log('Capturing verified_orders_cancelled_metric_card.png...');
    const shot1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactsDir, 'verified_orders_cancelled_metric_card.png'), Buffer.from(shot1.data, 'base64'));

    // Open Cancel Order Modal
    console.log('Opening Cancel Order Modal...');
    await send('Runtime.evaluate', { expression: `window.openCancelOrderModal('ord_102');` });
    await sleep(800);

    const shot2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactsDir, 'verified_orders_cancel_modal_flow.png'), Buffer.from(shot2.data, 'base64'));

    await send('Runtime.evaluate', { expression: `window.closeCancelOrderModal();` });
    await sleep(400);

    // Scroll to orders table toolbar to capture Sort pill
    console.log('Scrolling to table sort toolbar...');
    await send('Runtime.evaluate', {
      expression: `document.getElementById('table-sort-dropdown-container').scrollIntoView({ behavior: 'instant', block: 'center' });`
    });
    await sleep(500);

    const shotSort = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactsDir, 'verified_orders_table_sort_pill_clean.png'), Buffer.from(shotSort.data, 'base64'));

    // 2. CATALOG PAGE: Low Stock & Replenishment Radar Card
    console.log('Navigating to catalog page...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/catalog' });
    await sleep(3500);

    // Scroll to radar card
    await send('Runtime.evaluate', {
      expression: `document.getElementById('low-stock-radar-card').scrollIntoView({ behavior: 'instant', block: 'start' });`
    });
    await sleep(600);

    const shot3 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactsDir, 'verified_catalog_low_stock_radar_card.png'), Buffer.from(shot3.data, 'base64'));

    // 3. DASHBOARD PAGE: Cancelled Orders & Low Stock Cards
    console.log('Navigating to dashboard page...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
    await sleep(3500);

    // Scroll to Section 3.5
    await send('Runtime.evaluate', {
      expression: `document.getElementById('dash-cancelled-card').scrollIntoView({ behavior: 'instant', block: 'center' });`
    });
    await sleep(600);

    const shot4 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactsDir, 'verified_dashboard_cancelled_and_lowstock_cards.png'), Buffer.from(shot4.data, 'base64'));

    ws.close();
    chromeProc.kill();
    console.log('All high-res verification screenshots captured!');
  } catch (err) {
    console.error('Error in main capture:', err);
    chromeProc.kill();
    process.exit(1);
  }
}

main();

