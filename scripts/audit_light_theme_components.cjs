const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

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

async function run() {
  const port = 9394;
  const chromeProcess = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--window-size=1520,980',
    '--disable-gpu',
    '--disable-extensions',
    'http://127.0.0.1:3000/seller'
  ], { stdio: 'ignore' });

  let ws = null;
  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:' + port + '/json/list');
    const target = targets.find(t => t.type === 'page' && !t.url.startsWith('chrome-extension://') && t.url.includes('3000'));
    ws = new WebSocket(target.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();
    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      }
    });

    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', rej);
    });

    async function sendCommand(method, params = {}) {
      const id = msgId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCommand('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
      return res.result?.value;
    }

    async function captureScreenshot(filename) {
      const shot = await sendCommand('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(ARTIFACT_DIR, filename), Buffer.from(shot.data, 'base64'));
      console.log('Saved screenshot:', filename);
    }

    await new Promise(r => setTimeout(r, 2000));

    // Force Light Mode
    await evaluate(`(() => {
      localStorage.setItem('sellerhub_mode', 'light');
      localStorage.setItem('sellerhub_theme', 'light');
      localStorage.setItem('theme', 'light');
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    })()`);

    // Wait for openSellerSettingsOverlay
    await evaluate(`new Promise((resolve) => {
      let attempts = 0;
      function check() {
        if (typeof window.openSellerSettingsOverlay === 'function' && typeof window.initVisualEditor === 'function') {
          resolve(true);
        } else {
          attempts++;
          if (attempts > 60) resolve(false);
          else setTimeout(check, 100);
        }
      }
      check();
    })`);

    // Open Theme Settings Hub
    await evaluate(`window.openSellerSettingsOverlay('theme')`);
    await new Promise(r => setTimeout(r, 1200));

    await captureScreenshot('audit_light_theme_settings_hub.png');

    // Open Visual Inspector Modal on an element
    await evaluate(`(() => {
      const el = document.getElementById('preview-hero-title');
      if (el && window.openVisualInspectorForElement) {
        window.openVisualInspectorForElement(el);
      }
    })()`);
    await new Promise(r => setTimeout(r, 600));

    await captureScreenshot('audit_light_theme_inspector_modal.png');

    // Inspect colors and visibility of modal and theme panel in Light Mode
    const auditResults = await evaluate(`(() => {
      const modal = document.getElementById('visual-inspector-modal');
      const dialog = document.getElementById('visual-inspector-dialog');
      const headerTitle = document.getElementById('inspector-header-title');
      
      const labels = Array.from(dialog ? dialog.querySelectorAll('label') : []).map(l => ({
        text: l.innerText,
        color: window.getComputedStyle(l).color
      }));
      const inputs = Array.from(dialog ? dialog.querySelectorAll('input, select, textarea') : []).map(i => ({
        id: i.id,
        bg: window.getComputedStyle(i).backgroundColor,
        color: window.getComputedStyle(i).color
      }));

      // Audit theme gallery filter pills in light mode
      const filterPills = Array.from(document.querySelectorAll('.theme-gallery-filter-pill')).map(p => ({
        text: p.innerText,
        bg: window.getComputedStyle(p).backgroundColor,
        color: window.getComputedStyle(p).color
      }));

      // Audit preview canvas sections
      const canvasTextColors = {
        canvasBg: window.getComputedStyle(document.querySelector('#settings-workspace-scroll')).backgroundColor,
        kpiThemeTitle: window.getComputedStyle(document.getElementById('kpi-theme-name-display') || document.body).color,
        card1Text: window.getComputedStyle(document.querySelector('#settings-workspace-scroll .grid > div') || document.body).color
      };

      return {
        isLightClass: document.documentElement.classList.contains('light'),
        isDarkClass: document.documentElement.classList.contains('dark'),
        dialogBg: dialog ? window.getComputedStyle(dialog).backgroundColor : null,
        dialogColor: dialog ? window.getComputedStyle(dialog).color : null,
        headerTitleColor: headerTitle ? window.getComputedStyle(headerTitle).color : null,
        labelsSample: labels.slice(0, 5),
        inputsSample: inputs.slice(0, 5),
        filterPillsSample: filterPills.slice(0, 5),
        canvasTextColors
      };
    })()`);

    console.log('Audit Results:', JSON.stringify(auditResults, null, 2));

  } catch(e) {
    console.error('Error in audit:', e);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}
run();

