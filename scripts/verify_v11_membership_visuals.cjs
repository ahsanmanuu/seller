const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactsDir = path.resolve('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87');
const port = 9226;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(new Error('Failed to parse JSON: ' + data.slice(0, 100))); }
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
          if (msg.error) cb.reject(msg.error);
          else cb.resolve(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    return res.result ? res.result.value : null;
  }

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outputPath, Buffer.from(res.data, 'base64'));
    console.log('Saved screenshot:', outputPath);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
    '--window-size=1440,1150',
    '--no-sandbox',
    '--user-data-dir=C:\\Users\\MANUU\\AppData\\Local\\Temp\\chrome-test-profile-v11',
    'http://localhost:3000/seller'
  ]);

  console.log('Spawned headless Chrome on port', port);
  await sleep(3500);

  try {
    const tabs = await getJson(`http://127.0.0.1:${port}/json/list`);
    const targetTab = tabs.find(t => t.type === 'page' && t.webSocketDebuggerUrl) || tabs[0];
    console.log('Target tab:', targetTab.title);

    const client = new CdpClient(targetTab.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('DOM.enable');

    await sleep(2000);

    // 1. LIGHT MODE: SCROLL TO MEMBERSHIP & GOOGLE CARDS
    console.log('1. Capturing Membership & Google Business Cards in Light Mode...');
    await client.evaluate(`
      document.documentElement.classList.remove('dark');
      localStorage.setItem('sellerhub_theme_mode', 'light');
      window.fetchMembershipSilently();
      window.fetchGoogleBusinessSilently();
      const el = document.getElementById('seller-membership-card');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(1000);

    const lightCardsImg = path.join(artifactsDir, 'seller_dashboard_v11_membership_and_google_cards_light.png');
    await client.captureScreenshot(lightCardsImg);

    // 2. OPEN MEMBERSHIP RENEW MODAL
    console.log('2. Opening Membership Renew Modal...');
    await client.evaluate(`
      window.openRenewModal();
    `);
    await sleep(800);

    const renewModalImg = path.join(artifactsDir, 'seller_dashboard_v11_membership_renew_modal.png');
    await client.captureScreenshot(renewModalImg);

    // 3. CLOSE RENEW & OPEN UPGRADE MODAL
    console.log('3. Opening Membership Upgrade Modal...');
    await client.evaluate(`
      window.closeRenewModal();
      window.openUpgradeModal();
    `);
    await sleep(800);

    const upgradeModalImg = path.join(artifactsDir, 'seller_dashboard_v11_membership_upgrade_modal.png');
    await client.captureScreenshot(upgradeModalImg);

    // 4. DARK MODE: CLOSE ALL MODALS & SCROLL TO CARDS
    console.log('4. Capturing Membership & Google Business Cards in Dark Mode...');
    await client.evaluate(`
      document.querySelectorAll('#membership-upgrade-modal, #membership-renew-modal, #network-diagnostics-modal, #merchant-profile-modal, #typography-studio-modal, #seasonal-festival-modal').forEach(m => {
        m.classList.add('hidden');
        m.classList.remove('flex');
        m.style.setProperty('display', 'none', 'important');
      });
      document.documentElement.classList.add('dark');
      localStorage.setItem('sellerhub_theme_mode', 'dark');
      window.fetchMembershipSilently();
      window.fetchGoogleBusinessSilently();
      const el = document.getElementById('seller-membership-card');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
    `);
    await sleep(1200);

    const darkCardsImg = path.join(artifactsDir, 'seller_dashboard_v11_membership_and_google_cards_dark.png');
    await client.captureScreenshot(darkCardsImg);

    client.close();
  } catch (err) {
    console.error('Error during verification:', err);
  } finally {
    chromeProcess.kill();
    console.log('Terminated Chrome process.');
  }
}

run();
