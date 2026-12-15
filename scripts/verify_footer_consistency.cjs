const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const brainDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87\\';

const port = 9228;
const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  `--remote-debugging-port=${port}`,
  '--hide-scrollbars',
  'about:blank'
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

async function waitForCdp(port) {
  for (let i = 0; i < 30; i++) {
    try {
      const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
      if (targets && targets.length > 0) return targets;
    } catch (e) {
      // waiting for chrome to listen
    }
    await wait(250);
  }
  throw new Error(`Failed to connect to Chrome on port ${port}`);
}

async function run() {
  const targets = await waitForCdp(port);
  const pageTarget = targets.find(t => t.type === 'page');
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

    async function navigate(url) {
      console.log(`\nNavigating to ${url}...`);
      await send('Page.navigate', { url });
      // Wait for complete readyState
      for (let i = 0; i < 50; i++) {
        const readyState = await evaluate('document.readyState');
        if (readyState === 'complete') break;
        await wait(150);
      }
      await wait(1000);
    }

    await send('Page.enable');
    await send('DOM.enable');
    await send('Runtime.enable');

    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1200,
      deviceScaleFactor: 1.5,
      mobile: false
    });

    const pagesToTest = [
      { name: 'landing', url: 'http://127.0.0.1:3000/' },
      { name: 'features', url: 'http://127.0.0.1:3000/features' },
      { name: 'themes', url: 'http://127.0.0.1:3000/themes' },
      { name: 'seller', url: 'http://127.0.0.1:3000/seller' }
    ];

    for (const p of pagesToTest) {
      await navigate(p.url);

      const footerInfo = await evaluate(`(() => {
        const footer = document.querySelector('footer');
        if (!footer) return { exists: false, url: window.location.href, title: document.title };
        const cs = window.getComputedStyle(footer);
        const logo = footer.querySelector('img[alt="SellerHub Logo"]');
        const grid = footer.querySelector('.grid');
        const columns = grid ? grid.children.length : 0;
        const regionBtn = footer.querySelector('button[onclick*="openRegionModal"]');
        const flag = footer.querySelector('#footer-flag');
        const country = footer.querySelector('#footer-country');
        const currency = footer.querySelector('#footer-currency');
        const links = Array.from(footer.querySelectorAll('a')).map(a => ({ text: a.innerText.trim(), href: a.getAttribute('href') }));

        return {
          exists: true,
          tagName: footer.tagName,
          className: footer.className,
          backgroundColor: cs.backgroundColor,
          borderTop: cs.borderTop,
          paddingTop: cs.paddingTop,
          paddingBottom: cs.paddingBottom,
          hasLogo: !!logo,
          columnsCount: columns,
          hasRegionBtn: !!regionBtn,
          flagText: flag ? flag.innerText.trim() : null,
          countryText: country ? country.innerText.trim() : null,
          currencyText: currency ? currency.innerText.trim() : null,
          totalLinks: links.length,
          sampleLinks: links.slice(0, 5)
        };
      })()`);

      console.log(`[${p.name}] Footer Audit:`, JSON.stringify(footerInfo, null, 2));

      await evaluate(`(() => {
        const footer = document.querySelector('footer');
        if (footer) footer.scrollIntoView();
      })()`);
      await wait(600);

      const shot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(brainDir, `${p.name}_footer.png`), Buffer.from(shot.data, 'base64'));
      console.log(`Saved ${p.name}_footer.png`);
    }

    console.log('\n=== ALL FOOTER CONSISTENCY AUDITS COMPLETED SUCCESSFULLY ===');
    ws.close();
    chromeProc.kill();
    process.exit(0);
  });
}

run().catch(err => {
  console.error('Audit failure:', err);
  if (chromeProc) chromeProc.kill();
  process.exit(1);
});
