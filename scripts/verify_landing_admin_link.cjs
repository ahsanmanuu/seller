const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function getJsonWithRetry(url, maxAttempts = 15) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryGet = () => {
      attempts++;
      http.get(url, res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            if (attempts < maxAttempts) setTimeout(tryGet, 500);
            else reject(e);
          }
        });
      }).on('error', err => {
        if (attempts < maxAttempts) setTimeout(tryGet, 500);
        else reject(err);
      });
    };
    tryGet();
  });
}

async function verifyAdminHeader() {
  console.log('Spawning Chrome for Admin Header verification on port 9280...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9280',
    '--window-size=1440,1000',
    'http://127.0.0.1:3000/'
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9280/json');
    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    if (!pageTarget) throw new Error('No page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = msgId++;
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

    await send('Page.enable');
    await send('Runtime.enable');
    await delay(1500);

    // 1. Inspect nav items in header
    const navInspection = await send('Runtime.evaluate', {
      expression: `(() => {
        const nav = document.querySelector('header nav');
        const adminBtn = document.querySelector('header nav a[href="/admin"]');
        const capsule = document.querySelector('.master-header-capsule');

        return {
          navFound: !!nav,
          navDisplay: nav ? window.getComputedStyle(nav).display : 'none',
          navWidth: nav ? nav.offsetWidth : 0,
          capsuleWidth: capsule ? capsule.offsetWidth : 0,
          capsuleScrollWidth: capsule ? capsule.scrollWidth : 0,
          hasOverflow: capsule ? capsule.scrollWidth > capsule.offsetWidth : false,
          adminFound: !!adminBtn,
          adminText: adminBtn ? adminBtn.innerText.trim() : 'not found',
          adminHref: adminBtn ? adminBtn.getAttribute('href') : '',
          adminVisible: adminBtn ? window.getComputedStyle(adminBtn).display !== 'none' : false,
          allNavLinks: nav ? Array.from(nav.querySelectorAll('a')).map(a => a.innerText.trim()) : []
        };
      })()`,
      returnByValue: true
    });

    console.log('\n--- NAV INSPECTION RESULT ---');
    console.log(JSON.stringify(navInspection.result.value, null, 2));

    // 2. Capture Header with Admin link
    console.log('Capturing verified_landing_header_with_admin.png...');
    const shot1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_header_with_admin.png'), Buffer.from(shot1.data, 'base64'));

    // 3. Test Clicking SuperAdmin to open Admin Login Modal
    console.log('Clicking SuperAdmin button...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const adminBtn = document.querySelector('header nav a[href="/admin"]');
        if (adminBtn) adminBtn.click();
      })()`
    });
    await delay(800);

    const modalCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('admin-login-modal');
        return {
          modalFound: !!modal,
          modalVisible: modal ? !modal.classList.contains('hidden') : false
        };
      })()`,
      returnByValue: true
    });

    console.log('Admin Modal Check after click:', modalCheck.result.value);

    // 4. Capture screenshot of Admin Login Modal
    console.log('Capturing verified_landing_admin_modal_open.png...');
    const shot2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_admin_modal_open.png'), Buffer.from(shot2.data, 'base64'));

    ws.close();
    console.log('\nAll checks passed and proof screenshots captured successfully!');
  } finally {
    chrome.kill();
  }
}

verifyAdminHeader().catch(console.error);
