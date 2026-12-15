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

    console.log('Navigating to catalog page...');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller/catalog' });
    await sleep(2500);

    // 1. Open 1-Click URL Scraper Import Modal and trigger simulated preview
    console.log('Opening 1-Click URL Scraper modal...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.openUrlImportModal();
        const urlInput = document.getElementById('scrape-url-input');
        if (urlInput) urlInput.value = 'https://www.etsy.com/listing/handcrafted-brass-urli-diya-bowl';
        window.triggerUrlScrape();
      })()`
    });
    await sleep(1500);

    const scraperClip = await send('Runtime.evaluate', {
      expression: `(() => {
        const m = document.querySelector('#url-import-modal > div');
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
    const clip1 = scraperClip.result ? scraperClip.result.value : null;
    if (clip1 && clip1.width > 0) {
      const res = await send('Page.captureScreenshot', { format: 'png', clip: clip1 });
      fs.writeFileSync(path.join(artifactsDir, 'verified_catalog_url_scraper_editable_review.png'), Buffer.from(res.data, 'base64'));
      console.log('Saved verified_catalog_url_scraper_editable_review.png');
    }

    // Close Scraper Modal
    await send('Runtime.evaluate', { expression: `window.closeUrlImportModal()` });
    await sleep(300);

    // 2. Open Add Product Modal
    console.log('Opening Add Product modal...');
    await send('Runtime.evaluate', { expression: `window.openAddProductModal()` });
    await sleep(500);

    const addClip = await send('Runtime.evaluate', {
      expression: `(() => {
        const m = document.querySelector('#add-product-modal > div');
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
    const clip2 = addClip.result ? addClip.result.value : null;
    if (clip2 && clip2.width > 0) {
      const res = await send('Page.captureScreenshot', { format: 'png', clip: clip2 });
      fs.writeFileSync(path.join(artifactsDir, 'verified_catalog_add_product_modal.png'), Buffer.from(res.data, 'base64'));
      console.log('Saved verified_catalog_add_product_modal.png');
    }

    console.log('Done capturing catalog modal proofs!');
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

main().catch(console.error);

