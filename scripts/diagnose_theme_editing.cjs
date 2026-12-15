const http = require('http');
const fs = require('fs');
const { spawn } = require('child_process');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const cdpPort = 9422;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJsonWithRetry(url, retries = 25, interval = 400) {
  return new Promise((resolve, reject) => {
    function attempt(count) {
      http.get(url, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try { resolve(JSON.parse(raw)); }
          catch (e) {
            if (count > 0) setTimeout(() => attempt(count - 1), interval);
            else reject(new Error('Invalid JSON from ' + url));
          }
        });
      }).on('error', (err) => {
        if (count > 0) setTimeout(() => attempt(count - 1), interval);
        else reject(err);
      });
    }
    attempt(retries);
  });
}

async function inspectUrl(url) {
  console.log(`\n======================================================`);
  console.log(`🔍 DIAGNOSING PAGE: ${url}`);
  console.log(`======================================================`);

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,900',
    url
  ], { stdio: 'ignore' });

  try {
    const targets = await getJsonWithRetry(`http://127.0.0.1:${cdpPort}/json/list`);
    const target = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://'));
    if (!target) throw new Error('No target page found');

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    let msgId = 1;
    const pending = new Map();
    const consoleLogs = [];
    const errors = [];

    ws.addEventListener('message', (e) => {
      const data = JSON.parse(e.data);
      if (data.method === 'Console.messageAdded') {
        const msg = data.params.message;
        consoleLogs.push(`[Console ${msg.level}] ${msg.text}`);
        if (msg.level === 'error') errors.push(msg.text);
      }
      if (data.method === 'Runtime.exceptionThrown') {
        const desc = data.params.exceptionDetails?.exception?.description || data.params.exceptionDetails?.text;
        errors.push(`[Exception] ${desc}`);
      }
      if (data.id && pending.has(data.id)) {
        const resolve = pending.get(data.id);
        pending.delete(data.id);
        resolve(data.result);
      }
    });

    function sendCmd(method, params = {}) {
      return new Promise((resolve) => {
        const id = msgId++;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCmd('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      return res?.result?.value;
    }

    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    await sendCmd('Console.enable');
    await sendCmd('Runtime.enable');
    await sendCmd('Page.enable');
    await sendCmd('DOM.enable');

    await sleep(2500);

    const checkState = await evaluate(`
      (function() {
        return {
          title: document.title,
          hasVisualEditorJs: typeof window.openVisualCustomizerSidebar === 'function',
          hasVisualFloatingBtn: !!document.getElementById('floating-visual-editor-btn') || !!document.getElementById('btn-open-customizer-sidebar'),
          hasThemeStudioAccordion: !!document.getElementById('theme-customizer-accordion'),
          hasStoreSettingsHub: typeof window.openStoreSettingsHubModal === 'function',
          allScriptSrcs: Array.from(document.querySelectorAll('script[src]')).map(s => s.getAttribute('src'))
        };
      })()
    `);

    console.log('Page State:', JSON.stringify(checkState, null, 2));

    if (errors.length > 0) {
      console.log('🚨 ERRORS DETECTED:');
      errors.forEach(e => console.log('  ❌', e));
    } else {
      console.log('✅ No browser JS errors detected.');
    }

    // Try triggering visual customizer
    console.log('Attempting window.openVisualCustomizerSidebar()...');
    const triggerRes = await evaluate(`
      (function() {
        if (typeof window.openVisualCustomizerSidebar === 'function') {
          window.openVisualCustomizerSidebar();
          const s = document.getElementById('theme-visual-customizer-sidebar');
          return {
            triggered: true,
            sidebarOpen: s ? s.classList.contains('translate-x-0') : false
          };
        }
        return { triggered: false };
      })()
    `);
    console.log('Trigger Result:', triggerRes);

    ws.close();
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

async function run() {
  await inspectUrl('http://127.0.0.1:3000/seller');
  await inspectUrl('http://127.0.0.1:3000/store/artisancrafts');
  await inspectUrl('http://127.0.0.1:3000/seller/themes');
}

run().catch(console.error);

