const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9240',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/registered-stores'
  ]);

  try {
    await wait(3000);
    const targets = await getJson('http://127.0.0.1:9240/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise(r => ws.addEventListener('open', r));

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

    await send('Page.enable');

    // 1. Audit View Directory page controls
    const dirAudit = await send('Runtime.evaluate', {
      expression: `(() => {
        const trendingContainer = document.getElementById('trending-tabs-container');
        const tabs = trendingContainer ? Array.from(trendingContainer.children).map(btn => ({
          id: btn.id,
          text: btn.innerText.replace(/\\n/g, ' ').trim(),
          hasNoScrollbarClass: trendingContainer.classList.contains('no-scrollbar')
        })) : [];

        const pillsContainer = document.getElementById('dynamic-category-pills');
        const pills = pillsContainer ? Array.from(pillsContainer.children).map(btn => ({
          id: btn.id,
          text: btn.innerText.replace(/\\n/g, ' ').trim(),
          hasNoScrollbarClass: pillsContainer.classList.contains('no-scrollbar')
        })) : [];

        const popupBtn = document.getElementById('btn-open-category-popup');
        const popupBadge = document.getElementById('category-badge-count');
        const searchInput = document.getElementById('store-search-input');

        return {
          tabs,
          pills,
          popupBadgeText: popupBadge ? popupBadge.innerText.trim() : null,
          searchInputPlaceholder: searchInput ? searchInput.placeholder : null,
          trendingScrollWidth: trendingContainer ? trendingContainer.scrollWidth : 0,
          trendingClientWidth: trendingContainer ? trendingContainer.clientWidth : 0,
          pillsScrollWidth: pillsContainer ? pillsContainer.scrollWidth : 0,
          pillsClientWidth: pillsContainer ? pillsContainer.clientWidth : 0
        };
      })()`,
      returnByValue: true
    });

    console.log('=== View Directory Page Controls Audit ===');
    console.log(JSON.stringify(dirAudit.result.value, null, 2));

    // Capture screenshot of View Directory Controls Deck
    const dirControlsShot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 0, y: 140, width: 1440, height: 350, scale: 1 }
    });
    fs.writeFileSync(path.join(artifactDir, 'registered_stores_view_directory_controls_verified.png'), Buffer.from(dirControlsShot.data, 'base64'));
    console.log('Saved registered_stores_view_directory_controls_verified.png');

    // 2. Navigate to Landing Page and Audit Registered Store Modal
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await wait(2500);

    // Open Modal
    await send('Runtime.evaluate', { expression: `window.openLiveStoresModal()` });
    await wait(1000);

    const modalAudit = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('live-stores-modal');
        if (!modal) return { error: 'Modal not found' };

        const trendingContainer = document.getElementById('modal-trending-tabs-container');
        const tabs = trendingContainer ? Array.from(trendingContainer.children).map(btn => ({
          id: btn.id,
          text: btn.innerText.replace(/\\n/g, ' ').trim()
        })) : [];

        const pillsContainer = document.getElementById('modal-category-pills');
        const pills = pillsContainer ? Array.from(pillsContainer.children).map(btn => ({
          id: btn.id,
          text: btn.innerText.replace(/\\n/g, ' ').trim()
        })) : [];

        const searchInput = document.getElementById('modal-store-search-input');
        const popupBtn = document.getElementById('modal-btn-open-category-popup');
        const cardGrid = document.getElementById('live-stores-card-grid');

        return {
          tabs,
          pills,
          hasSearchInput: !!searchInput,
          searchInputPlaceholder: searchInput ? searchInput.placeholder : null,
          hasPopupBtn: !!popupBtn,
          cardCount: cardGrid ? cardGrid.children.length : 0
        };
      })()`,
      returnByValue: true
    });

    console.log('=== Registered Store Modal Controls Audit ===');
    console.log(JSON.stringify(modalAudit.result.value, null, 2));

    // Capture modal screenshot
    const modalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'registered_stores_modal_controls_verified.png'), Buffer.from(modalShot.data, 'base64'));
    console.log('Saved registered_stores_modal_controls_verified.png');

    // 3. Test clicking "Trending Drops (6)" in Modal
    await send('Runtime.evaluate', { expression: `window.filterLiveStoresByTab('trending')` });
    await wait(500);

    const trendingCardCount = await send('Runtime.evaluate', {
      expression: `document.getElementById('live-stores-card-grid').children.length`,
      returnByValue: true
    });
    console.log('Trending Card Count in Modal (expected 6):', trendingCardCount.result.value);

    // 4. Test opening category popup in Modal
    await send('Runtime.evaluate', { expression: `window.toggleLiveStoreCategoryPopup(true)` });
    await wait(500);

    const popupShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'registered_stores_modal_category_popup_verified.png'), Buffer.from(popupShot.data, 'base64'));
    console.log('Saved registered_stores_modal_category_popup_verified.png');

    ws.close();
    chromeProc.kill();
    process.exit(0);
  } catch (err) {
    console.error(err);
    chromeProc.kill();
    process.exit(1);
  }
}

run();

