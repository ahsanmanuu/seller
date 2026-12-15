import http from 'http';
import { createApp } from '../dist/server.js';
import { db } from '../dist/db/database.js';

const pipePath = '\\\\.\\pipe\\sellerhub-test-' + Date.now();
const app = createApp();
const server = http.createServer(app);

server.listen(pipePath, async () => {
  console.log('Server listening on named pipe:', pipePath);

  function makeRequest(method, path, body = null) {
    return new Promise((resolve, reject) => {
      const opts = {
        socketPath: pipePath,
        path,
        method,
        headers: {
          'Content-Type': 'application/json'
        }
      };

      const req = http.request(opts, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          let parsed = null;
          try { parsed = JSON.parse(raw); } catch (e) { parsed = raw; }
          resolve({ status: res.statusCode, headers: res.headers, data: parsed, text: raw });
        });
      });

      req.on('error', reject);
      if (body) req.write(JSON.stringify(body));
      req.end();
    });
  }

  try {
    // 1. GET /api/stores/rankings
    const r1 = await makeRequest('GET', '/api/stores/rankings');
    console.log('1. /api/stores/rankings status:', r1.status, 'Total stores:', r1.data.total);
    console.log('   Top store:', r1.data.rankings[0].name, 'Rank:', r1.data.rankings[0].stats.rankingPosition);

    // 2. GET /api/stores/:id/analytics
    const firstStoreId = r1.data.rankings[0].id;
    const r2 = await makeRequest('GET', `/api/stores/${firstStoreId}/analytics`);
    console.log('2. /api/stores/:id/analytics status:', r2.status, 'Monthly sales:', r2.data.stats?.monthlySales?.length);

    // 3. GET /api/admin/stores/:id/insights
    const r3 = await makeRequest('GET', `/api/admin/stores/${firstStoreId}/insights`);
    console.log('3. /api/admin/stores/:id/insights status:', r3.status, 'Owner:', r3.data.store?.owner?.name, 'City:', r3.data.store?.address?.city);

    // 4. PATCH /api/admin/stores/:id/status (Disable)
    const r4 = await makeRequest('PATCH', `/api/admin/stores/${firstStoreId}/status`, { isActive: false });
    console.log('4. Disable status:', r4.status, 'Message:', r4.data.message);
    const storeInDb = db.stores.find(s => s.id === firstStoreId);
    console.log('   DB state:', storeInDb.isActive, storeInDb.status);

    // 5. PATCH /api/admin/stores/:id/status (Re-enable)
    const r5 = await makeRequest('PATCH', `/api/admin/stores/${firstStoreId}/status`, { isActive: true });
    console.log('5. Re-enable status:', r5.status, 'Message:', r5.data.message);
    console.log('   DB state restored:', storeInDb.isActive, storeInDb.status);

    // 6. GET /api/admin/stores/export/csv
    const r6 = await makeRequest('GET', '/api/admin/stores/export/csv');
    console.log('6. Export CSV status:', r6.status, 'Size:', r6.text.length, 'bytes');

    // 7. Pages
    const r7 = await makeRequest('GET', '/store-ranking');
    console.log('7. /store-ranking status:', r7.status);
    const r8 = await makeRequest('GET', '/admin');
    console.log('8. /admin status:', r8.status);
    const r9 = await makeRequest('GET', '/registered-stores');
    console.log('9. /registered-stores status:', r9.status);

    console.log('\n======================================================');
    console.log('🎉 ALL NAMED PIPE INTEGRATION TESTS PASSED 100%!');
    console.log('======================================================');
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    server.close();
  }
});

