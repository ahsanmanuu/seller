const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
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

const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

async function auditPopup(port, pageUrl, openScript, popupId, screenShotPrefix) {
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=${port}`,
    '--hide-scrollbars',
    '--window-size=1440,1100',
    pageUrl
  ]);

  try {
    await wait(2500);
    const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise(r => ws.addEventListener('open', r));

    let id = 1;
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const curId = id++;
        const timeout = setTimeout(() => {
          ws.removeEventListener('message', handler);
          reject(new Error(`Timeout calling ${method}`));
        }, 10000);
        const handler = (event) => {
          const resp = JSON.parse(event.data);
          if (resp.id === curId) {
            clearTimeout(timeout);
            ws.removeEventListener('message', handler);
            resolve(resp.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    // Call opening script
    await send('Runtime.evaluate', { expression: openScript });
    await wait(1000);

    const evalRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const popup = document.getElementById('${popupId}');
        if (!popup) return { error: 'Popup not found: ${popupId}' };
        
        const popupBox = popup.querySelector('.relative.w-full');
        const pRect = popup.getBoundingClientRect();
        const bRect = popupBox ? popupBox.getBoundingClientRect() : null;
        const cs = window.getComputedStyle(popup);
        
        // Element at center of popup
        const centerX = bRect ? bRect.left + bRect.width / 2 : 720;
        const centerY = bRect ? bRect.top + bRect.height / 2 : 500;
        const topEl = document.elementFromPoint(centerX, centerY);

        const titleEl = popup.querySelector('h3');
        const titleCs = titleEl ? window.getComputedStyle(titleEl) : null;
        const descEl = popup.querySelector('p');
        const descCs = descEl ? window.getComputedStyle(descEl) : null;

        const cardElements = Array.from(popup.querySelectorAll('.grid > div')).map(c => {
          const cr = c.getBoundingClientRect();
          const title = c.querySelector('h4');
          const p = c.querySelector('p');
          const badge = c.querySelector('.font-mono');
          const tCs = title ? window.getComputedStyle(title) : null;
          const pCs = p ? window.getComputedStyle(p) : null;
          const bCs = badge ? window.getComputedStyle(badge) : null;
          return {
            title: title ? title.innerText.trim() : '',
            titleFontSize: tCs ? tCs.fontSize : '',
            descFontSize: pCs ? pCs.fontSize : '',
            badgeFontSize: bCs ? bCs.fontSize : '',
            width: cr.width,
            height: cr.height
          };
        });

        // Parent hierarchy
        let parent = popup.parentElement;
        const parents = [];
        while (parent && parent !== document.documentElement) {
          parents.push({
            tag: parent.tagName,
            id: parent.id,
            cls: (parent.className || '').slice(0, 40),
            overflow: window.getComputedStyle(parent).overflow
          });
          parent = parent.parentElement;
        }

        return {
          popupId: '${popupId}',
          zIndex: cs.zIndex,
          position: cs.position,
          parentIsBody: popup.parentElement === document.body,
          topElementAtCenter: {
            tag: topEl ? topEl.tagName : null,
            id: topEl ? topEl.id : null,
            cls: topEl ? (topEl.className || '').slice(0, 40) : null,
            isInsidePopup: topEl ? popup.contains(topEl) : false
          },
          header: {
            titleText: titleEl ? titleEl.innerText.split('\\n')[0].trim() : '',
            titleFontSize: titleCs ? titleCs.fontSize : '',
            descFontSize: descCs ? descCs.fontSize : ''
          },
          parents,
          totalCards: cardElements.length,
          cardElements
        };
      })()`,
      returnByValue: true
    });

    const auditData = evalRes && evalRes.result ? evalRes.result.value : evalRes;
    console.log(`\n========================================`);
    console.log(`AUDIT FOR: ${pageUrl} -> #${popupId}`);
    console.log(`========================================`);
    console.log(JSON.stringify(auditData, null, 2));

    // Capture Dark Mode Screenshot
    const darkShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, `${screenShotPrefix}_dark.png`), Buffer.from(darkShot.data, 'base64'));
    console.log(`Saved screenshot: ${screenShotPrefix}_dark.png`);

    // Switch to Light Mode and Screenshot
    await send('Runtime.evaluate', {
      expression: `
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        localStorage.setItem('theme', 'light');
      `
    });
    await wait(400);

    const lightShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, `${screenShotPrefix}_light.png`), Buffer.from(lightShot.data, 'base64'));
    console.log(`Saved screenshot: ${screenShotPrefix}_light.png`);

    ws.close();
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

async function main() {
  // Test 1: Landing Page modal -> Live store category popup modal
  await auditPopup(
    9247,
    'http://127.0.0.1:3000/',
    `window.openLiveStoresModal(); setTimeout(() => window.toggleLiveStoreCategoryPopup(true), 400);`,
    'live-stores-cat-popup-modal',
    'landing_live_stores_category_popup'
  );

  await wait(1500);

  // Test 2: Registered Stores Directory Page -> Category popup modal
  await auditPopup(
    9248,
    'http://127.0.0.1:3000/registered-stores',
    `window.toggleCategoryPopup(true);`,
    'category-popup-modal',
    'directory_category_popup'
  );
}

main().catch(err => {
  console.error("Audit error:", err);
  process.exit(1);
});
