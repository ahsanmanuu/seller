import { createApp } from '../dist/server.js';
import { db } from '../dist/db/database.js';

function mockReqRes(method, url, body = {}) {
  let statusCode = 200;
  let headers = {};
  let responseData = null;
  let endResolve;
  const promise = new Promise((resolve) => { endResolve = resolve; });

  const req = {
    method,
    url,
    originalUrl: url,
    params: {},
    query: {},
    body,
    headers: { host: 'localhost' },
    get(name) { return this.headers[name.toLowerCase()]; },
    header(name) { return this.headers[name.toLowerCase()]; }
  };

  const res = {
    status(code) { statusCode = code; return this; },
    setHeader(key, val) { headers[key.toLowerCase()] = val; return this; },
    header(key, val) { headers[key.toLowerCase()] = val; return this; },
    json(data) { responseData = data; endResolve({ status: statusCode, headers, body: data }); return this; },
    send(data) { responseData = data; endResolve({ status: statusCode, headers, text: data, body: data }); return this; },
    sendFile(path) { responseData = path; endResolve({ status: statusCode, headers, filePath: path }); return this; },
    end(data) { endResolve({ status: statusCode, headers, body: data }); return this; }
  };

  return { req, res, promise };
}

async function run() {
  console.log('Testing Store Ranking & Admin Routes in-memory...');
  const app = createApp();

  // Test 1: GET /api/stores/rankings
  const t1 = mockReqRes('GET', '/api/stores/rankings');
  app(t1.req, t1.res);
  const r1 = await t1.promise;
  console.log('1. /api/stores/rankings status:', r1.status, 'Total stores:', r1.body.total);
  if (r1.status !== 200 || r1.body.total < 10) throw new Error('Failed rankings');
  console.log('   Top store:', r1.body.rankings[0].name, 'Rank:', r1.body.rankings[0].stats.rankingPosition);

  // Test 2: GET /api/stores/:id/analytics
  const firstId = r1.body.rankings[0].id;
  const t2 = mockReqRes('GET', `/api/stores/${firstId}/analytics`);
  app(t2.req, t2.res);
  const r2 = await t2.promise;
  console.log('2. /api/stores/:id/analytics status:', r2.status, 'Monthly sales:', r2.body.stats?.monthlySales?.length);
  if (r2.status !== 200 || !r2.body.stats?.monthlySales) throw new Error('Failed analytics');

  // Test 3: GET /api/admin/stores/:id/insights
  const t3 = mockReqRes('GET', `/api/admin/stores/${firstId}/insights`);
  app(t3.req, t3.res);
  const r3 = await t3.promise;
  console.log('3. /api/admin/stores/:id/insights status:', r3.status, 'Owner:', r3.body.store?.owner?.name, 'City:', r3.body.store?.address?.city);
  if (r3.status !== 200 || !r3.body.store?.owner) throw new Error('Failed admin insights');

  // Test 4: PATCH /api/admin/stores/:id/status (Disable)
  const t4 = mockReqRes('PATCH', `/api/admin/stores/${firstId}/status`, { isActive: false });
  app(t4.req, t4.res);
  const r4 = await t4.promise;
  console.log('4. Disable store status:', r4.status, 'Message:', r4.body.message);
  if (r4.status !== 200 || r4.body.isActive !== false) throw new Error('Failed disable');
  const storeInDb = db.stores.find(s => s.id === firstId);
  if (storeInDb?.isActive !== false) throw new Error('DB not updated to false');
  console.log('   ✓ DB persistence verified: isActive = false, status =', storeInDb.status);

  // Test 5: PATCH /api/admin/stores/:id/status (Re-enable)
  const t5 = mockReqRes('PATCH', `/api/admin/stores/${firstId}/status`, { isActive: true });
  app(t5.req, t5.res);
  const r5 = await t5.promise;
  console.log('5. Re-enable store status:', r5.status, 'Message:', r5.body.message);
  if (r5.status !== 200 || r5.body.isActive !== true) throw new Error('Failed re-enable');
  if (storeInDb?.isActive !== true) throw new Error('DB not updated to true');
  console.log('   ✓ DB persistence verified: isActive = true, status =', storeInDb.status);

  // Test 6: GET /api/admin/stores/export/csv
  const t6 = mockReqRes('GET', '/api/admin/stores/export/csv');
  app(t6.req, t6.res);
  const r6 = await t6.promise;
  console.log('6. Export CSV status:', r6.status, 'Size:', r6.text?.length, 'bytes');
  if (r6.status !== 200 || !r6.text?.includes('Store Name')) throw new Error('Failed CSV export');

  // Test 7: GET /store-ranking
  const t7 = mockReqRes('GET', '/store-ranking');
  app(t7.req, t7.res);
  const r7 = await t7.promise;
  console.log('7. GET /store-ranking file served:', r7.filePath);
  if (r7.status !== 200 || !r7.filePath?.includes('store_ranking.html')) throw new Error('Failed /store-ranking');

  console.log('\n======================================================');
  console.log('🎉 ALL 7 ENDPOINTS & WORKFLOWS VERIFIED IN-MEMORY 100%!');
  console.log('======================================================');
}

run().catch(e => {
  console.error('Test error:', e);
  process.exit(1);
});

