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
  console.log('Launching headless Chrome via CDP on port 9245...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9245',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/store-ranking'
  ]);

  try {
    await wait(3500);
    const targets = await getJson('http://127.0.0.1:9245/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No page target found');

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

    async function evaluate(expression) {
      const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      return res.result ? res.result.value : res;
    }

    async function captureScreenshot(filename) {
      const res = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(res.data, 'base64');
      const outPath = path.join(artifactDir, filename);
      fs.writeFileSync(outPath, buf);
      console.log('✓ Captured screenshot saved to:', outPath);
    }

    await send('Page.enable');
    await send('DOM.enable');
    await wait(1500);

    // =========================================================================
    // STEP 1: /store-ranking Leaderboard Page
    // =========================================================================
    console.log('\n--- Step 1: /store-ranking Verification ---');
    const rowCount = await evaluate(`document.querySelectorAll('#ranking-table-tbody tr').length`);
    console.log('Store rows count in ranking table:', rowCount);
    await captureScreenshot('store_ranking_leaderboard.png');

    // Open Store Analytics Modal on first store
    console.log('Clicking first store row to open Store Analytics Modal...');
    await evaluate(`window.openStoreAnalyticsModal('store_artisan_01')`);
    await wait(1200);

    const isModalVisible = await evaluate(`!document.getElementById('store-analytics-modal').classList.contains('hidden')`);
    const modalTitle = await evaluate(`document.getElementById('analytics-modal-title').textContent`);
    const modalSales = await evaluate(`document.getElementById('analytics-stat-sales').textContent`);
    const modalGrowth = await evaluate(`document.getElementById('analytics-stat-growth').textContent`);
    console.log('Store Analytics Modal visible:', isModalVisible);
    console.log('Modal Title:', modalTitle);
    console.log('Modal Sales:', modalSales, 'Growth:', modalGrowth);

    await captureScreenshot('store_ranking_analytics_modal.png');

    // Close modal and switch to cards view
    await evaluate(`window.closeStoreAnalyticsModal(); setRankingView('cards')`);
    await wait(800);
    await captureScreenshot('store_ranking_cards_view.png');

    // =========================================================================
    // STEP 2: /registered-stores Universal Card Modal
    // =========================================================================
    console.log('\n--- Step 2: /registered-stores Universal Modal Verification ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/registered-stores' });
    await wait(2500);

    const dirCardCount = await evaluate(`document.querySelectorAll('#stores-directory-grid > div').length`);
    console.log('Registered stores directory card count:', dirCardCount);

    // Click on card to open universal modal
    console.log('Opening analytics modal from registered-stores card...');
    await evaluate(`window.openStoreAnalyticsModal('store_artisan_01')`);
    await wait(1200);

    const isRegModalOpen = await evaluate(`!document.getElementById('store-analytics-modal').classList.contains('hidden')`);
    console.log('Modal open on /registered-stores:', isRegModalOpen);
    await captureScreenshot('registered_stores_card_analytics_modal.png');

    // =========================================================================
    // STEP 3: /admin SuperAdmin Store Ranking & Merchant Oversight Tab
    // =========================================================================
    console.log('\n--- Step 3: SuperAdmin Console Store Ranking Verification ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/admin#ranking' });
    await wait(2500);

    // Ensure ranking tab active
    await evaluate(`window.switchAdminTab('ranking')`);
    await wait(1000);

    const adminTableRows = await evaluate(`document.querySelectorAll('#admin-stores-table-body tr').length`);
    console.log('Admin store rows count in ranking tab:', adminTableRows);
    await captureScreenshot('superadmin_store_ranking_tab.png');

    // Click on store row to open Administrative Store Insights Modal
    console.log('Opening Administrative Store Insights Modal...');
    await evaluate(`window.openAdminStoreInsightsModal('store_artisan_01')`);
    await wait(1200);

    const adminModalVisible = await evaluate(`!document.getElementById('admin-store-insights-modal').classList.contains('hidden')`);
    const adminOwner = await evaluate(`document.getElementById('admin-modal-owner-name').textContent`);
    const adminCityState = await evaluate(`document.getElementById('admin-modal-city-state').textContent`);
    const adminCoords = await evaluate(`document.getElementById('admin-modal-coords').textContent`);
    const adminRevenue = await evaluate(`document.getElementById('admin-modal-revenue').textContent`);
    const adminOrders = await evaluate(`document.getElementById('admin-modal-orders').textContent`);
    const adminReturns = await evaluate(`document.getElementById('admin-modal-returns').textContent`);

    console.log('Admin Modal Visible:', adminModalVisible);
    console.log('Admin Owner:', adminOwner);
    console.log('Admin Geolocation:', adminCityState, adminCoords);
    console.log('Admin Operational Metrics:', adminRevenue, adminOrders, 'Returns:', adminReturns);

    await captureScreenshot('superadmin_store_insights_modal.png');

    console.log('\n======================================================');
    console.log('🎉 ALL VISUAL VERIFICATIONS & SCREENSHOTS COMPLETED!');
    console.log('======================================================');

    ws.close();
  } catch (e) {
    console.error('CDP verification error:', e);
  } finally {
    chromeProc.kill();
  }
}

run();

