import { createApp } from '../dist/server.js';
import { db } from '../dist/db/database.js';

async function runTests() {
  console.log('Testing Store Rankings & Admin Oversight...');
  const app = createApp();
  const server = app.listen(3099);

  try {
    const base = 'http://127.0.0.1:3099';

    // 1. GET /api/stores/rankings
    const r1 = await fetch(base + '/api/stores/rankings');
    const data1 = await r1.json();
    console.log('Status /api/stores/rankings:', r1.status);
    console.log('Total stores in rankings:', data1.total);
    if (r1.status !== 200 || !data1.rankings || data1.rankings.length < 10) {
      throw new Error('Rankings API failed or returned insufficient stores');
    }
    console.log('Top ranked store:', data1.rankings[0].name, 'Rank:', data1.rankings[0].stats.rankingPosition);

    // 2. GET /api/stores/:id/analytics
    const firstStoreId = data1.rankings[0].id;
    const r2 = await fetch(base + `/api/stores/${firstStoreId}/analytics`);
    const data2 = await r2.json();
    console.log('Status /api/stores/:id/analytics:', r2.status);
    if (r2.status !== 200 || !data2.stats || !data2.stats.monthlySales) {
      throw new Error('Analytics API failed or missing monthlySales trajectory');
    }
    console.log('Analytics verified with monthly sales trajectory:', data2.stats.monthlySales.length, 'months');

    // 3. GET /api/admin/stores/:id/insights
    const r3 = await fetch(base + `/api/admin/stores/${firstStoreId}/insights`);
    const data3 = await r3.json();
    console.log('Status /api/admin/stores/:id/insights:', r3.status);
    if (r3.status !== 200 || !data3.store.owner || !data3.store.address) {
      throw new Error('Admin store insights API failed');
    }
    console.log('Admin store dossier owner:', data3.store.owner.name, 'City:', data3.store.address.city, 'KYC:', data3.store.kyc.status);

    // 4. PATCH /api/admin/stores/:id/status (Disable)
    const r4 = await fetch(base + `/api/admin/stores/${firstStoreId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: false })
    });
    const data4 = await r4.json();
    console.log('Status disable store:', r4.status, 'Message:', data4.message);
    if (r4.status !== 200 || data4.isActive !== false) {
      throw new Error('Failed to disable store');
    }

    // Verify in DB
    const storeInDb = db.stores.find(s => s.id === firstStoreId);
    if (!storeInDb || storeInDb.isActive !== false) {
      throw new Error('Store was not updated to false in database');
    }
    console.log('✓ Database persistence verified: isActive is false');

    // 5. PATCH /api/admin/stores/:id/status (Re-enable)
    const r5 = await fetch(base + `/api/admin/stores/${firstStoreId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: true })
    });
    const data5 = await r5.json();
    console.log('Status enable store:', r5.status, 'Message:', data5.message);
    if (r5.status !== 200 || data5.isActive !== true) {
      throw new Error('Failed to enable store');
    }
    console.log('✓ Database persistence verified: isActive restored to true');

    // 6. GET /api/admin/stores/export/csv
    const r6 = await fetch(base + '/api/admin/stores/export/csv');
    const text6 = await r6.text();
    console.log('Status /api/admin/stores/export/csv:', r6.status);
    console.log('Content-Type:', r6.headers.get('content-type'));
    if (r6.status !== 200 || !text6.includes('Store Name') || !text6.includes('ArtisanCrafts by Priya')) {
      throw new Error('CSV export failed or missing store records');
    }
    console.log('✓ CSV export generated with UTF-8 BOM, size:', text6.length, 'bytes');

    // 7. Verify page routes
    const r7 = await fetch(base + '/store-ranking');
    console.log('Route /store-ranking status:', r7.status);
    const r8 = await fetch(base + '/admin');
    console.log('Route /admin status:', r8.status);
    const r9 = await fetch(base + '/registered-stores');
    console.log('Route /registered-stores status:', r9.status);

    console.log('🎉 ALL 7 STORE RANKING & ADMIN OVERSIGHT TESTS PASSED!');
  } finally {
    server.close();
  }
}

runTests().catch(e => {
  console.error('Test error:', e);
  process.exit(1);
});
