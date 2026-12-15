const { spawn } = require('child_process');
const http = require('http');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const cdpPort = 9488;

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

async function check() {
  const cp = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    '--no-sandbox',
    'http://127.0.0.1:3000/seller'
  ]);

  try {
    const list = await getJsonWithRetry(`http://127.0.0.1:${cdpPort}/json/list`);
    const pageTarget = list.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://'));
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.id && pending.has(data.id)) {
        const resolve = pending.get(data.id);
        pending.delete(data.id);
        resolve(data.result);
      }
    };

    function sendCmd(method, params = {}) {
      return new Promise((resolve) => {
        const id = msgId++;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCmd('Runtime.evaluate', { expression, returnByValue: true });
      return res?.result?.value;
    }

    await new Promise(r => ws.onopen = r);

    await sendCmd('Runtime.enable');
    await sendCmd('Console.enable');

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.method === 'Runtime.exceptionThrown') {
        console.error('EXCEPTION:', data.params.exceptionDetails?.exception?.description || data.params.exceptionDetails?.text);
      }
      if (data.method === 'Console.messageAdded') {
        console.log('CONSOLE:', data.params.message?.level, data.params.message?.text);
      }
      if (data.id && pending.has(data.id)) {
        const resolve = pending.get(data.id);
        pending.delete(data.id);
        resolve(data.result);
      }
    };

    for (let i = 0; i < 30; i++) {
      const ready = await evaluate(`typeof window.openSellerSettingsOverlay === 'function' && typeof window.openVisualCustomizerSidebar === 'function'`);
      if (ready) {
        console.log(`Page scripts ready after ${i * 300}ms!`);
        break;
      }
      await new Promise(r => setTimeout(r, 300));
    }

    const res = await evaluate(`
      (function() {
        try {
          window.openSellerSettingsOverlay('theme');
          return {
            success: true,
            overlayMounted: !!document.getElementById('seller-settings-overlay'),
            workspaceScrollMounted: !!document.getElementById('settings-workspace-scroll'),
            workspaceHtmlLength: document.getElementById('settings-workspace-scroll')?.innerHTML?.length || 0,
            previewHeaderFound: !!document.getElementById('preview-section-sec_header')
          };
        } catch (err) {
          return { error: err.message, stack: err.stack };
        }
      })()
    `);

    console.log('Immediate check:', res);

    await new Promise(r => setTimeout(r, 1000));

    const res2 = await evaluate(`
      (function() {
        return {
          workspaceHtmlLength: document.getElementById('settings-workspace-scroll')?.innerHTML?.length || 0,
          previewHeaderFound: !!document.getElementById('preview-section-sec_header'),
          previewHeroFound: !!document.getElementById('preview-section-sec_hero')
        };
      })()
    `);
    console.log('After 1s check:', res2);

    console.log('\n--- Testing Click on #preview-section-sec_header ---');
    const clickHeaderRes = await evaluate(`
      (function() {
        const header = document.getElementById('preview-section-sec_header');
        if (!header) return { error: 'header not found' };
        header.click();
        const customizerSidebar = document.getElementById('theme-visual-customizer-sidebar');
        const inspectorSidebar = document.getElementById('theme-component-inspector-sidebar');
        return {
          headerClicked: true,
          customizerOpen: customizerSidebar ? customizerSidebar.classList.contains('translate-x-0') : false,
          inspectorOpen: inspectorSidebar ? inspectorSidebar.classList.contains('translate-x-0') : false,
          inspectorTitle: document.getElementById('sidebar-inspector-title')?.innerText,
          activeSectionId: window.activeCustomizerSectionId
        };
      })()
    `);
    console.log('Click header result:', clickHeaderRes);

    console.log('\n--- Testing Click on #preview-hero-title ---');
    const clickHeroRes = await evaluate(`
      (function() {
        const title = document.getElementById('preview-hero-title');
        if (!title) return { error: 'hero title not found' };
        title.click();
        const customizerSidebar = document.getElementById('theme-visual-customizer-sidebar');
        const inspectorSidebar = document.getElementById('theme-component-inspector-sidebar');
        return {
          titleClicked: true,
          customizerOpen: customizerSidebar ? customizerSidebar.classList.contains('translate-x-0') : false,
          inspectorOpen: inspectorSidebar ? inspectorSidebar.classList.contains('translate-x-0') : false,
          inspectorTitle: document.getElementById('sidebar-inspector-title')?.innerText,
          activeSectionId: window.activeCustomizerSectionId
        };
      })()
    `);
    console.log('Click hero title result:', clickHeroRes);

    ws.close();
  } finally {
    try { cp.kill(); } catch (e) {}
  }
}

check().catch(console.error);
