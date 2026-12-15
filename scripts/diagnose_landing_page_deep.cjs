const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => resolve(JSON.parse(raw)));
    }).on('error', reject);
  });
}

async function runDiagnosis() {
  console.log('Spawning Chrome headless for landing page diagnosis on port 9240...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9240',
    '--hide-scrollbars',
    '--window-size=1440,1200',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(2500);

    const targets = await getJson('http://127.0.0.1:9240/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    if (!pageTarget || !pageTarget.webSocketDebuggerUrl) {
      throw new Error('No page WebSocket target found');
    }

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve);
      ws.addEventListener('error', reject);
    });

    console.log('Connected to Chrome DevTools WebSocket.');

    const consoleLogs = [];
    const pageErrors = [];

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

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        consoleLogs.push({
          type: msg.params.type,
          args: msg.params.args ? msg.params.args.map(a => a.value || a.description) : []
        });
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(msg.params.exceptionDetails);
      }
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await delay(1500);

    // 1. Capture Top Hero View
    console.log('1. Capturing landing_hero_top.png...');
    const shot1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_hero_top.png'), Buffer.from(shot1.data, 'base64'));

    // 2. Scroll to Fee Calculator
    console.log('2. Scrolling to Fee Calculator (#calculator)...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.getElementById('calculator');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(600);
    const shot2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_calculator.png'), Buffer.from(shot2.data, 'base64'));

    // 3. Scroll to Themes Showcase / Features
    console.log('3. Scrolling to Themes Gallery Showcase (#themes)...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.getElementById('themes') || document.querySelector('[href="/themes"]')?.closest('section');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(600);
    const shot3 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_themes_section.png'), Buffer.from(shot3.data, 'base64'));

    // 4. Scroll to Agent Swarm / Features section
    console.log('4. Scrolling to Agents / Exclusive Features section...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.getElementById('features') || document.getElementById('agents') || document.querySelector('section:nth-of-type(4)');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(600);
    const shot4 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_features_agents.png'), Buffer.from(shot4.data, 'base64'));

    // 5. Scroll to Pricing Plans (#pricing)
    console.log('5. Scrolling to Pricing (#pricing)...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.getElementById('pricing');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(600);
    const shot5 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_pricing.png'), Buffer.from(shot5.data, 'base64'));

    // 6. Scroll to FAQ (#faq)
    console.log('6. Scrolling to FAQ (#faq)...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.getElementById('faq');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(600);
    const shot6 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_faq.png'), Buffer.from(shot6.data, 'base64'));

    // 7. Scroll to Footer
    console.log('7. Scrolling to Footer...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('footer');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(600);
    const shot7 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_footer.png'), Buffer.from(shot7.data, 'base64'));

    // 8. Test Light Mode switch
    console.log('8. Testing Light Mode switch...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        if (window.toggleDarkMode) window.toggleDarkMode();
        window.scrollTo({ top: 0, behavior: 'instant' });
      })()`
    });
    await delay(600);
    const shot8 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'landing_light_mode_hero.png'), Buffer.from(shot8.data, 'base64'));

    // Switch back to dark mode
    await send('Runtime.evaluate', {
      expression: `(() => {
        if (window.toggleDarkMode) window.toggleDarkMode();
      })()`
    });
    await delay(300);

    // 9. Inspect DOM diagnostics
    console.log('9. Evaluating DOM diagnostics in page...');
    const domDiagnostics = await send('Runtime.evaluate', {
      expression: `(() => {
        const results = {
          brokenImages: [],
          brokenLinks: [],
          elementsWithHorizontalOverflow: [],
          modalsPresent: [],
          calculatorWorking: false,
          missingIds: []
        };

        // Check broken images
        document.querySelectorAll('img').forEach(img => {
          if (!img.naturalWidth && img.complete) {
            results.brokenImages.push({ src: img.src, alt: img.alt });
          }
        });

        // Check anchors
        document.querySelectorAll('a').forEach(a => {
          const href = a.getAttribute('href');
          if (!href || href === '#' || href.startsWith('javascript:')) {
            // might be intentional placeholder
          } else if (href.startsWith('#')) {
            const target = document.querySelector(href);
            if (!target) {
              results.missingIds.push(href);
            }
          }
        });

        // Check horizontal overflow
        const docWidth = document.documentElement.offsetWidth;
        document.querySelectorAll('*').forEach(el => {
          if (el.offsetWidth > docWidth + 2 && !['HTML', 'BODY', 'svg', 'path'].includes(el.tagName)) {
            results.elementsWithHorizontalOverflow.push({
              tag: el.tagName,
              id: el.id,
              className: el.className ? String(el.className).slice(0, 50) : '',
              width: el.offsetWidth,
              docWidth
            });
          }
        });

        // Check modals
        ['seller-login-modal', 'admin-login-modal', 'language-modal', 'region-modal', 'live-stores-modal'].forEach(id => {
          const m = document.getElementById(id);
          results.modalsPresent.push({ id, exists: !!m });
        });

        // Check calculator
        const calcInput = document.getElementById('calc-gmv-input') || document.querySelector('input[type="range"]');
        const calcRes = document.getElementById('calc-savings-total') || document.getElementById('savings-amount');
        results.calculatorWorking = !!(calcInput && calcRes);

        return results;
      })()`,
      returnByValue: true
    });

    console.log('\n--- DOM DIAGNOSTICS RESULT ---');
    console.log(JSON.stringify(domDiagnostics.result.value, null, 2));

    console.log('\n--- CONSOLE LOGS ---');
    console.log(JSON.stringify(consoleLogs, null, 2));

    console.log('\n--- PAGE ERRORS / EXCEPTIONS ---');
    console.log(JSON.stringify(pageErrors, null, 2));

    ws.close();
    console.log('\nDiagnosis complete!');
  } finally {
    chrome.kill();
  }
}

runDiagnosis().catch(err => {
  console.error('Diagnosis failed:', err);
  process.exit(1);
});

