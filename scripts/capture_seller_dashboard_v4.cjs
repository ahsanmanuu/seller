const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  console.log('Launching headless Chrome via CDP on port 9252 for v4 dashboard verification...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9252',
    '--hide-scrollbars',
    '--window-size=1600,1200',
    'about:blank'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9252/json/list');
    const pageTarget = targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let id = 1;
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const msgId = id++;
        const handler = (evt) => {
          const res = JSON.parse(evt.data);
          if (res.id === msgId) {
            ws.removeEventListener('message', handler);
            if (res.error) reject(res.error);
            else resolve(res.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('DOM.enable');

    console.log('Navigating to http://127.0.0.1:3000/seller ...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller' });
    await wait(3000);

    // -------------------------------------------------------------
    // SNAPSHOT 1: Clean Header & Aligned Telemetry Bar
    // -------------------------------------------------------------
    console.log('--- Step 1: Capturing Clean Header & Aligned Telemetry Bar ---');
    const snap1 = await send('Page.captureScreenshot', { format: 'png' });
    const file1 = path.join(artifactDir, 'seller_dashboard_v4_clean_header_and_telemetry.png');
    fs.writeFileSync(file1, Buffer.from(snap1.data, 'base64'));
    console.log('Saved screenshot 1:', file1);

    // -------------------------------------------------------------
    // SNAPSHOT 2: Post-Purchase Fulfillment & Operational Health Cards
    // -------------------------------------------------------------
    console.log('--- Step 2: Scrolling to Fulfillment & Operational Health Cards ---');
    await send('Runtime.evaluate', {
      expression: `window.scrollTo({ top: 320, behavior: 'instant' });`
    });
    await wait(1000);

    const snap2 = await send('Page.captureScreenshot', { format: 'png' });
    const file2 = path.join(artifactDir, 'seller_dashboard_v4_fulfillment_and_operational_cards.png');
    fs.writeFileSync(file2, Buffer.from(snap2.data, 'base64'));
    console.log('Saved screenshot 2:', file2);

    // -------------------------------------------------------------
    // SNAPSHOT 3: Omnichannel Social Inboxes & Orders Table with State Filter
    // -------------------------------------------------------------
    console.log('--- Step 3: Scrolling to Orders Table & Testing State Filter ---');
    // Test selecting "Maharashtra" in the state filter dropdown
    await send('Runtime.evaluate', {
      expression: `
        window.scrollTo({ top: 920, behavior: 'instant' });
        const filterSelect = document.getElementById('orders-state-filter');
        if (filterSelect) {
          filterSelect.value = 'Maharashtra';
          window.filterOrdersByState('Maharashtra');
        }
      `
    });
    await wait(1200);

    const snap3 = await send('Page.captureScreenshot', { format: 'png' });
    const file3 = path.join(artifactDir, 'seller_dashboard_v4_orders_table_filtered_maharashtra.png');
    fs.writeFileSync(file3, Buffer.from(snap3.data, 'base64'));
    console.log('Saved screenshot 3:', file3);

    // -------------------------------------------------------------
    // SNAPSHOT 4: Reset filter to All & Trigger Bulk GST Export Toast
    // -------------------------------------------------------------
    console.log('--- Step 4: Testing Bulk GST Export Button ---');
    await send('Runtime.evaluate', {
      expression: `
        const filterSelect = document.getElementById('orders-state-filter');
        if (filterSelect) {
          filterSelect.value = 'ALL';
          window.filterOrdersByState('ALL');
        }
        const exportBtn = document.getElementById('btn-bulk-gst-export');
        if (exportBtn) {
          exportBtn.click();
        }
      `
    });
    await wait(1200);

    const snap4 = await send('Page.captureScreenshot', { format: 'png' });
    const file4 = path.join(artifactDir, 'seller_dashboard_v4_orders_bulk_gst_export_toast.png');
    fs.writeFileSync(file4, Buffer.from(snap4.data, 'base64'));
    console.log('Saved screenshot 4:', file4);

    ws.close();
    console.log('All 4 verification screenshots captured successfully!');
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

run().catch(err => {
  console.error('CDP Capture Error:', err);
  process.exit(1);
});
