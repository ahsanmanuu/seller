const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9227',
  '--hide-scrollbars',
  '--window-size=1440,1100',
  'http://127.0.0.1:3000/registered-stores'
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

async function run() {
  try {
    await wait(2500);
    const targets = await getJson('http://127.0.0.1:9227/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No target page found');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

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
        return res && res.result ? res.result.value : (res ? res.value : null);
      }

      async function captureScreenshot(filepath, clip = null) {
        const params = { format: 'png' };
        if (clip) params.clip = clip;
        const res = await send('Page.captureScreenshot', params);
        if (res && res.data) {
          fs.writeFileSync(filepath, Buffer.from(res.data, 'base64'));
          console.log(`Saved screenshot: ${filepath}`);
        }
      }

      await send('Page.enable');
      await send('DOM.enable');

      await wait(2000);

      // 1. Comprehensive Overflow Audit
      console.log('--- Checking for Overflow Elements ---');
      const overflowReport = await evaluate(`(() => {
        const docWidth = document.documentElement.clientWidth;
        const overflowing = [];
        document.querySelectorAll('*').forEach(el => {
          const rect = el.getBoundingClientRect();
          if (rect.right > docWidth + 1) {
            overflowing.push({
              tag: el.tagName,
              id: el.id,
              className: el.className,
              rectRight: rect.right,
              docWidth
            });
          }
          if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'auto' && getComputedStyle(el).overflowX !== 'scroll') {
            overflowing.push({
              tag: el.tagName,
              id: el.id,
              className: el.className,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              type: 'internal_overflow_x'
            });
          }
        });

        const cards = Array.from(document.querySelectorAll('[id^="dir-card-"]'));
        const cardMetrics = cards.map(c => {
          const topBar = c.querySelector('.visit-store-btn-top')?.parentElement;
          const liveBadge = topBar?.querySelector('.notranslate');
          const topBtn = c.querySelector('.visit-store-btn-top');
          const topBarRect = topBar?.getBoundingClientRect();
          const liveBadgeRect = liveBadge?.getBoundingClientRect();
          const topBtnRect = topBtn?.getBoundingClientRect();
          
          let collided = false;
          if (liveBadgeRect && topBtnRect) {
            collided = liveBadgeRect.right > topBtnRect.left;
          }

          // Check if any internal element in this card overflows
          const cardInternalOverflow = Array.from(c.querySelectorAll('*')).filter(el => {
            return el.scrollWidth > el.clientWidth + 2 && 
              getComputedStyle(el).overflowX !== 'auto' && 
              getComputedStyle(el).overflowX !== 'scroll';
          }).length;

          return {
            id: c.id,
            cardWidth: c.offsetWidth,
            collided,
            cardInternalOverflow
          };
        });

        return {
          docWidth,
          overflowingTotal: overflowing.length,
          overflowingSamples: overflowing.slice(0, 5),
          cardsCount: cards.length,
          cardsCollisions: cardMetrics.filter(m => m.collided).length,
          cardsWithInternalOverflow: cardMetrics.filter(m => m.cardInternalOverflow > 0).length
        };
      })()`);

      console.log('Overflow Audit Result:', JSON.stringify(overflowReport, null, 2));

      // 2. Capture Directory Screenshot (no overflow)
      await captureScreenshot(path.join(artifactDir, 'registered_stores_directory_no_overflow.png'));

      // 3. Test Popular and Trending Tabs
      console.log('--- Testing Trending & Popular Tabs ---');
      const trendingTest = await evaluate(`(() => {
        const tabTrending = document.getElementById('tab-trending');
        if (tabTrending) tabTrending.click();
        const visibleCards = document.querySelectorAll('#stores-directory-grid > div:not(.hidden)');
        return {
          tabFound: !!tabTrending,
          visibleCardsCount: visibleCards.length
        };
      })()`);
      console.log('Trending Tab Click Result:', trendingTest);

      await wait(500);

      // Reset to all
      await evaluate(`(() => {
        const tabAll = document.getElementById('tab-all');
        if (tabAll) tabAll.click();
      })()`);

      // 4. Test Category Pop-Up Menu
      console.log('--- Testing Category Pop-Up Menu ---');
      const popupOpenResult = await evaluate(`(() => {
        const btn = document.getElementById('btn-open-category-popup');
        if (btn) btn.click();
        const modal = document.getElementById('category-popup-modal');
        const grid = document.getElementById('popup-categories-grid');
        return {
          btnFound: !!btn,
          modalVisible: modal && !modal.classList.contains('hidden'),
          categoriesRendered: grid ? grid.children.length : 0
        };
      })()`);
      console.log('Popup Open Result:', popupOpenResult);

      await wait(800);

      // Capture screenshot of Category Pop-up Menu
      await captureScreenshot(path.join(artifactDir, 'registered_stores_category_popup.png'));

      // Close popup
      await evaluate(`(() => {
        window.toggleCategoryPopup(false);
      })()`);

      // 5. Capture Close-up of First Card
      const cardClip = await evaluate(`(() => {
        const card = document.querySelector('[id^="dir-card-"]');
        if (!card) return null;
        const rect = card.getBoundingClientRect();
        return {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          scale: 1
        };
      })()`);

      if (cardClip) {
        await captureScreenshot(path.join(artifactDir, 'registered_stores_card_perfect_fit.png'), cardClip);
      }

      ws.close();
      chromeProc.kill();
      console.log('CDP Verification finished successfully.');
      process.exit(0);
    });
  } catch (err) {
    console.error('CDP script failed:', err);
    chromeProc.kill();
    process.exit(1);
  }
}

run();

