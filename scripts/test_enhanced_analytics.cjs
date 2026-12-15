const http = require('http');

function get(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(new Error('Parse error: ' + data.slice(0, 100))); }
      });
    }).on('error', reject);
  });
}

async function testPresets() {
  const presets = ['7d', '14d', '30d', '3m', '6m', '1y', '2y', '3y', '5y', '6y'];
  for (const p of presets) {
    const res = await get(`http://localhost:3000/api/seller/store_artisan_01/orders/analytics?preset=${p}`);
    console.log(`Preset ${p.padEnd(4)}: points=${res.pointsCount}, mode=${res.mode}, range="${res.rangeLabel}", totalOrders=${res.totalOrders}`);
  }

  // Test custom range
  const customRes = await get('http://localhost:3000/api/seller/store_artisan_01/orders/analytics?startDate=2024-01-01&endDate=2026-10-31');
  console.log(`Custom Range: points=${customRes.pointsCount}, mode=${customRes.mode}, range="${customRes.rangeLabel}", totalOrders=${customRes.totalOrders}`);
}

testPresets().catch(console.error);

