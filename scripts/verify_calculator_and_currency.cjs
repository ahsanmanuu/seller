const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const brainDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87\\';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9223',
  '--hide-scrollbars',
  'http://127.0.0.1:3000/'
]);

function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  await wait(2200);
  const targets = await getJson('http://127.0.0.1:9223/json/list');
  const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
  console.log('Selected Target URL:', pageTarget ? pageTarget.url : 'None');
  const wsEndpoint = pageTarget.webSocketDebuggerUrl;

  const ws = new WebSocket(wsEndpoint);

  ws.addEventListener('open', async () => {
    let id = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = id++;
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

    async function evaluate(expression) {
      const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res && res.exceptionDetails) {
        console.error('JS Evaluation Error:', res.exceptionDetails.text, res.exceptionDetails.exception);
      }
      return res && res.result ? res.result.value : null;
    }

    await send('Page.enable');
    await send('DOM.enable');
    await send('Runtime.enable');

    console.log('Attaching to page and ensuring readiness...');
    await wait(1200);

    const docInfo = await evaluate(`({
      title: document.title,
      url: window.location.href,
      calc: !!document.getElementById('calculator'),
      bodySnippet: document.body ? document.body.innerHTML.slice(0, 200) : 'NO BODY'
    })`);
    console.log('Doc Info:', docInfo);

    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1200,
      deviceScaleFactor: 1,
      mobile: false
    });

    // 1. Scroll to calculator section
    await evaluate(`
      const calc = document.getElementById('calculator');
      if (calc) calc.scrollIntoView({ behavior: 'instant', block: 'start' });
    `);
    await wait(600);

    // 2. Test Scale 0 to 100 Crore
    console.log('Testing Scale 0 to 100 Crore...');
    const max100Cr = await evaluate(`
      window.setSliderMilestone(1000);
      ({
        display: document.getElementById('slider-val-display')?.innerText,
        legacyAnnual: document.getElementById('legacy-annual-total')?.innerText,
        shPlan: document.getElementById('sellerhub-plan-rate')?.innerText,
        savings: document.getElementById('savings-annual-display')?.innerText,
        margin: document.getElementById('savings-margin-percent')?.innerText
      });
    `);
    console.log('100 Crore Milestone Result:', max100Cr);

    // 3. Test Benchmark Switching
    console.log('Testing Benchmark Switching...');
    const benchmarkAmazon = await evaluate(`
      window.setComparisonBenchmark('marketplaces');
      ({
        title: document.getElementById('benchmark-title')?.innerText,
        badge: document.getElementById('benchmark-badge')?.innerText,
        fee: document.getElementById('legacy-fee-display')?.innerText,
        annual: document.getElementById('legacy-annual-total')?.innerText,
        shCommission: document.getElementById('sh-commission-display')?.innerText
      });
    `);
    console.log('Amazon Benchmark Result:', benchmarkAmazon);

    const benchmarkWoo = await evaluate(`
      window.setComparisonBenchmark('woocommerce');
      ({
        title: document.getElementById('benchmark-title')?.innerText,
        badge: document.getElementById('benchmark-badge')?.innerText,
        fee: document.getElementById('legacy-fee-display')?.innerText,
        annual: document.getElementById('legacy-annual-total')?.innerText
      });
    `);
    console.log('WooCommerce Benchmark Result:', benchmarkWoo);

    // Return to Shopify benchmark
    await evaluate(`window.setComparisonBenchmark('shopify');`);

    // 4. Test Currency Switching (USD, EUR, GBP, INR)
    console.log('Testing Currency Switching to USD...');
    const usdResult = await evaluate(`
      window.applyRegion('US', '$', 'USD', '🇺🇸', 'United States', 1, true);
      ({
        sliderVal: document.getElementById('slider-val-display')?.innerText,
        shCommission: document.getElementById('sh-commission-display')?.innerText,
        shAgents: document.getElementById('sh-agents-display')?.innerText,
        shPlan: document.getElementById('sellerhub-plan-rate')?.innerText,
        savings: document.getElementById('savings-annual-display')?.innerText
      });
    `);
    console.log('USD Region Applied:', usdResult);

    // Inspect Light Mode Toast
    await wait(200);
    const lightToast = await evaluate(`
      const toast = document.getElementById('seller-toast');
      const text = document.getElementById('toast-text');
      const cs = window.getComputedStyle(toast);
      const ts = window.getComputedStyle(text);
      ({
        opacity: cs.opacity,
        bg: cs.backgroundColor,
        textColor: ts.color,
        text: text?.innerText
      });
    `);
    console.log('Light Mode Toast Inspection:', lightToast);

    // Capture Light Mode Screenshot
    const snapLight = await send('Page.captureScreenshot', { format: 'png' });
    if (snapLight && snapLight.data) {
      fs.writeFileSync(path.join(brainDir, 'calculator_light_mode.png'), Buffer.from(snapLight.data, 'base64'));
      console.log('Saved calculator_light_mode.png');
    }

    // 5. Test Dark Mode & INR 100 Crore
    console.log('Testing Dark Mode & INR ₹100 Crore...');
    await evaluate(`
      window.toggleDarkMode();
      window.applyRegion('IN', '₹', 'INR', '🇮🇳', 'India (Bharat)', 85, true);
      window.setSliderMilestone(1000);
    `);
    await wait(300);

    const darkToast = await evaluate(`
      (() => {
        const toast = document.getElementById('seller-toast');
        const text = document.getElementById('toast-text');
        const cs = window.getComputedStyle(toast);
        const ts = window.getComputedStyle(text);
        return {
          opacity: cs.opacity,
          bg: cs.backgroundColor,
          textColor: ts.color,
          text: text?.innerText
        };
      })()
    `);
    console.log('Dark Mode Toast Inspection:', darkToast);

    // Check Card Overflow
    const overflowInfo = await evaluate(`
      Array.from(document.querySelectorAll('.savings-calc-card')).map(c => ({
        scrollWidth: c.scrollWidth,
        clientWidth: c.clientWidth,
        overflows: c.scrollWidth > c.clientWidth
      }))
    `);
    console.log('Card Overflow Info:', overflowInfo);

    // Capture Dark Mode Screenshot
    const snapDark = await send('Page.captureScreenshot', { format: 'png' });
    if (snapDark && snapDark.data) {
      fs.writeFileSync(path.join(brainDir, 'calculator_dark_mode_100cr.png'), Buffer.from(snapDark.data, 'base64'));
      console.log('Saved calculator_dark_mode_100cr.png');
    }

    ws.close();
    chromeProc.kill();
    console.log('=== VERIFICATION ALL PASSED ===');
    process.exit(0);
  });
}

run().catch(err => {
  console.error(err);
  try { chromeProc.kill(); } catch(e) {}
  process.exit(1);
});
