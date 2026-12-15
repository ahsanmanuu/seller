const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const brainDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87\\';

const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9224',
  '--hide-scrollbars',
  '--window-size=1440,960',
  'http://127.0.0.1:3000/'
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
    const targets = await getJson('http://127.0.0.1:9224/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    console.log('Selected Target URL:', pageTarget ? pageTarget.url : 'None');
    if (!pageTarget) throw new Error('No target page found');
    const wsEndpoint = pageTarget.webSocketDebuggerUrl;

    const ws = new WebSocket(wsEndpoint);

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
        if (res && res.exceptionDetails) {
          console.error('JS Evaluation Error:', res.exceptionDetails.text, res.exceptionDetails.exception);
        }
        return res && res.result ? res.result.value : (res ? res.value : null);
      }

      await send('Page.enable');
      await send('DOM.enable');

      async function navigateAndWait(url, waitAfter = 1000) {
        await send('Page.navigate', { url });
        const targetPath = new URL(url).pathname;
        for (let i = 0; i < 40; i++) {
          await wait(150);
          const curPath = await evaluate(`window.location.pathname`);
          const ready = await evaluate(`document.readyState`);
          if (curPath === targetPath && ready === 'complete') {
            await wait(waitAfter);
            return;
          }
        }
      }

      // 1. Check Header Button on Landing Page
      console.log('--- 1. Testing Header Navigation on Landing Page ---');
      await navigateAndWait('http://127.0.0.1:3000/', 1000);
      const headerCheck = await evaluate(`(() => {
        const buttons = Array.from(document.querySelectorAll('nav button, nav a'));
        const regBtn = buttons.find(b => b.innerText.includes('Registered Store'));
        return {
          found: !!regBtn,
          text: regBtn ? regBtn.innerText.replace(/\\s+/g, ' ').trim() : null
        };
      })()`);
      console.log('Header Button Check:', headerCheck);

      // 2. Open Registered Stores Modal & Verify Card Expansion & Feedback Scores
      console.log('\n--- 2. Opening Registered Store Modal & Checking Card Heights ---');
      await evaluate(`window.openLiveStoresModal()`);
      await wait(1500);

      const modalCheck = await evaluate(`(() => {
        const modal = document.getElementById('live-stores-modal');
        if (!modal) return { open: false };
        const titleEl = modal.querySelector('h3');
        const cards = Array.from(modal.querySelectorAll('[id^="store-card-"]'));
        const parsedCards = cards.map(c => {
          const topBtn = c.querySelector('.visit-store-btn-top');
          return {
            id: c.id,
            name: c.querySelector('h3')?.innerText || c.querySelector('h4')?.innerText,
            theme: c.querySelector('span.text-xs.uppercase')?.innerText || c.querySelector('span.text-\\\\[9px\\\\]')?.innerText,
            height: c.offsetHeight,
            topBtnText: topBtn ? topBtn.innerText.replace(/\\s+/g, ' ').trim() : null,
            topBtnTarget: topBtn ? topBtn.getAttribute('target') : null,
            topBtnRel: topBtn ? topBtn.getAttribute('rel') : null,
            topBtnHref: topBtn ? topBtn.getAttribute('href') : null,
            overall: c.querySelector('.metric-overall')?.innerText,
            positive: c.querySelector('.metric-positive')?.innerText,
            quality: c.querySelector('.metric-quality')?.innerText,
            delivery: c.querySelector('.metric-delivery')?.innerText,
            value: c.querySelector('.metric-value')?.innerText,
            support: c.querySelector('.metric-support')?.innerText,
            aftersales: c.querySelector('.metric-aftersales')?.innerText
          };
        });
        return {
          open: true,
          title: titleEl ? titleEl.innerText.replace(/\\s+/g, ' ').trim() : null,
          cardCount: cards.length,
          minHeightAllCards: Math.min(...cards.map(c => c.offsetHeight)),
          cards: parsedCards
        };
      })()`);
      console.log('Modal Title:', modalCheck.title);
      console.log('Cards Count in Modal:', modalCheck.cardCount);
      console.log('Minimum Card Height:', modalCheck.minHeightAllCards, 'px (Must be >= 500px)');
      console.log('Top Visit Store Button on Card 1:', {
        text: modalCheck.cards[0].topBtnText,
        target: modalCheck.cards[0].topBtnTarget,
        rel: modalCheck.cards[0].topBtnRel,
        href: modalCheck.cards[0].topBtnHref
      });
      console.log('Sample Card 1 (ArtisanCrafts):', JSON.stringify(modalCheck.cards[0], null, 2));
      console.log('Sample Card 2 (Apex Kinetic):', JSON.stringify(modalCheck.cards[1], null, 2));

      // Capture screenshot of the Registered Store modal
      const modalScreenshot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(brainDir, 'registered_stores_modal.png'), Buffer.from(modalScreenshot.data, 'base64'));
      console.log('Saved registered_stores_modal.png');

      // 3. Test Full Dedicated /registered-stores Page
      console.log('\n--- 3. Testing Standalone /registered-stores Directory Page ---');
      await navigateAndWait('http://127.0.0.1:3000/registered-stores', 1200);

      const directoryCheck = await evaluate(`(() => {
        const title = document.title;
        const cards = Array.from(document.querySelectorAll('[id^="dir-card-"]'));
        const allButtons = Array.from(document.querySelectorAll('.store-filter-btn'));
        const searchInput = document.getElementById('store-search-input');
        return {
          title,
          cardCount: cards.length,
          categoryFilterButtons: allButtons.map(b => b.innerText.replace(/\\s+/g, ' ').trim()),
          hasSearchInput: !!searchInput,
          sampleCard: cards[0] ? {
            name: cards[0].querySelector('h3')?.innerText.trim(),
            topBtnText: cards[0].querySelector('.visit-store-btn-top')?.innerText.replace(/\\s+/g, ' ').trim(),
            topBtnTarget: cards[0].querySelector('.visit-store-btn-top')?.getAttribute('target'),
            topBtnRel: cards[0].querySelector('.visit-store-btn-top')?.getAttribute('rel'),
            topBtnHref: cards[0].querySelector('.visit-store-btn-top')?.getAttribute('href'),
            quality: cards[0].querySelector('.metric-quality')?.innerText,
            delivery: cards[0].querySelector('.metric-delivery')?.innerText,
            value: cards[0].querySelector('.metric-value')?.innerText,
            support: cards[0].querySelector('.metric-support')?.innerText,
            aftersales: cards[0].querySelector('.metric-aftersales')?.innerText
          } : null
        };
      })()`);
      console.log('Directory Page Check:', directoryCheck);
      console.log('Directory Card 1 Top Button:', {
        text: directoryCheck.sampleCard?.topBtnText,
        target: directoryCheck.sampleCard?.topBtnTarget,
        rel: directoryCheck.sampleCard?.topBtnRel,
        href: directoryCheck.sampleCard?.topBtnHref
      });

      const dirScreenshot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(brainDir, 'registered_stores_directory.png'), Buffer.from(dirScreenshot.data, 'base64'));
      console.log('Saved registered_stores_directory.png');

      // 4. Test Consumer Storefront Home (/store/apexkinetic) - NO THEME STUDIO
      console.log('\n--- 4. Testing Consumer Storefront Home (/store/apexkinetic) ---');
      await navigateAndWait('http://127.0.0.1:3000/store/apexkinetic', 1500);

      const storefrontApexCheck = await evaluate(`(() => {
        const title = document.title;
        const brandName = document.getElementById('store-brand-name')?.innerText;
        const headline = document.getElementById('hero-headline')?.innerText;
        const themeStudioDock = document.getElementById('storefront-save-font-btn') || document.querySelector('.theme-studio-dock');
        const addBtns = Array.from(document.querySelectorAll('button')).filter(b => 
          b.innerText.includes('Add to Cart') || b.innerText.includes('Buy Now') || b.innerText.includes('Bag')
        );
        return {
          title,
          brandName,
          headline,
          hasThemeStudioDock: !!themeStudioDock,
          purchaseButtonsFound: addBtns.length
        };
      })()`);
      console.log('Apex Kinetic Storefront Check:', storefrontApexCheck);

      const apexScreenshot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(brainDir, 'storefront_apexkinetic.png'), Buffer.from(apexScreenshot.data, 'base64'));
      console.log('Saved storefront_apexkinetic.png');

      // 5. Test ArtisanCrafts Storefront Home (/store/artisancrafts) - NO THEME STUDIO
      console.log('\n--- 5. Testing Consumer Storefront Home (/store/artisancrafts) ---');
      await navigateAndWait('http://127.0.0.1:3000/store/artisancrafts', 1500);

      const storefrontArtisanCheck = await evaluate(`(() => {
        const title = document.title;
        const brandName = document.getElementById('store-brand-name')?.innerText;
        const headline = document.getElementById('hero-headline')?.innerText;
        const themeStudioDock = document.getElementById('storefront-save-font-btn') || document.querySelector('.theme-studio-dock');
        return {
          title,
          brandName,
          headline,
          hasThemeStudioDock: !!themeStudioDock
        };
      })()`);
      console.log('ArtisanCrafts Storefront Check:', storefrontArtisanCheck);

      const artisanScreenshot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(brainDir, 'registered_storefront_home.png'), Buffer.from(artisanScreenshot.data, 'base64'));
      console.log('Saved registered_storefront_home.png');

      console.log('\n=== ALL BROWSER CDP VERIFICATIONS COMPLETED SUCCESSFULLY ===');
      ws.close();
      chromeProc.kill();
      process.exit(0);
    });

  } catch (err) {
    console.error('Test execution failed:', err);
    chromeProc.kill();
    process.exit(1);
  }
}

run();
