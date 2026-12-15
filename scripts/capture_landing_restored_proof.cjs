const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9272;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 1;
    this.callbacks = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) cb.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else cb.resolve(msg.result);
        }
      };
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.id++;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
    return res.result ? res.result.value : undefined;
  }
  async screenshot(filePath, clip = null) {
    const params = { format: 'png' };
    if (clip) params.clip = clip;
    const res = await this.send('Page.captureScreenshot', params);
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
    console.log(`Saved screenshot: ${filePath}`);
  }
  close() {
    try { this.ws.close(); } catch(e) {}
  }
}

(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-landing-'));
  const chromeProcess = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check'
  ]);

  try {
    let connected = false;
    for (let i = 0; i < 30; i++) {
      await sleep(250);
      try {
        const ver = await getJson(`http://localhost:${port}/json/version`);
        if (ver) { connected = true; break; }
      } catch(e) {}
    }
    if (!connected) throw new Error('Could not connect to Chrome');

    const tabs = await getJson(`http://localhost:${port}/json`);
    const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
    const client = new CdpClient(pageTab.webSocketDebuggerUrl);
    await client.connect();

    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false
    });

    console.log('Navigating to http://localhost:3000/ ...');
    await client.send('Page.navigate', { url: 'http://localhost:3000/' });
    await sleep(2500);

    // Capture Header Bar with restored nav links
    const headerInfo = await client.evaluate(`(() => {
      const header = document.querySelector('header');
      if (!header) return null;
      const rect = header.getBoundingClientRect();
      const navLinks = Array.from(header.querySelectorAll('nav a, nav button')).map(el => el.innerText.trim().replace(/\\n/g, ' '));
      return {
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        navLinks
      };
    })()`);
    console.log('Landing page header nav links:', headerInfo?.navLinks);

    const clipHeader = {
      x: 0,
      y: 0,
      width: 1440,
      height: 90,
      scale: 2
    };
    await client.screenshot(path.join(artifactsDir, 'verified_landing_header_restored.png'), clipHeader);

    // Full landing view screenshot
    await client.screenshot(path.join(artifactsDir, 'verified_landing_page_restored.png'));

    // Check footer links
    const footerLinks = await client.evaluate(`(() => {
      const footer = document.querySelector('footer');
      if (!footer) return null;
      return Array.from(footer.querySelectorAll('ul a, ul button')).map(el => el.innerText.trim());
    })()`);
    console.log('Footer links count:', footerLinks?.length, footerLinks);

    console.log('>>> Verification completed successfully! <<<');
    client.close();
  } finally {
    try { chromeProcess.kill('SIGKILL'); } catch(e) {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch(e) {}
  }
})();

