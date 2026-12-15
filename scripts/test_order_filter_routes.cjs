const http = require('http');

function get(path) {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:3000' + path, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve({ raw: data, status: res.statusCode });
        }
      });
    }).on('error', reject);
  });
}

async function run() {
  console.log('Testing Orders API endpoints...');

  // 1. All Orders
  const all = await get('/api/seller/store_artisan_01/orders');
  console.log('1. All Orders Count:', all.orders?.length, 'Total:', all.totalOrders);
  if (!all.orders || all.orders.length < 15) throw new Error('Expected at least 15 orders');

  // 2. Region Filter: WEST
  const west = await get('/api/seller/store_artisan_01/orders?region=WEST');
  console.log('2. Region WEST Count:', west.orders?.length);
  const nonWest = west.orders.filter(o => o.customer?.region !== 'WEST');
  if (nonWest.length > 0) throw new Error('Found non-WEST order in WEST filter');

  // 3. City Filter: Mumbai
  const mumbai = await get('/api/seller/store_artisan_01/orders?city=Mumbai');
  console.log('3. City Mumbai Count:', mumbai.orders?.length);
  const nonMumbai = mumbai.orders.filter(o => !o.customer?.city?.toLowerCase().includes('mumbai'));
  if (nonMumbai.length > 0) throw new Error('Found non-Mumbai order in Mumbai filter');

  // 4. Customer Filter: Aarav
  const customer = await get('/api/seller/store_artisan_01/orders?customer=aarav');
  console.log('4. Customer Aarav Count:', customer.orders?.length);
  if (!customer.orders.every(o => o.customer?.name?.toLowerCase().includes('aarav'))) {
    throw new Error('Customer filter failed');
  }

  // 5. OrderId Filter: 8841
  const byId = await get('/api/seller/store_artisan_01/orders?orderId=8841');
  console.log('5. Order ID 8841 Count:', byId.orders?.length);
  if (byId.orders.length === 0 || (!byId.orders[0].id.includes('8841') && !byId.orders[0].orderNumber.includes('8841'))) {
    throw new Error('Order ID filter failed');
  }

  // 6. Sort by Amount descending
  const sorted = await get('/api/seller/store_artisan_01/orders?sortBy=amount&sortOrder=desc');
  console.log('6. Highest Order Value:', sorted.orders[0]?.totalAmount, 'Lowest:', sorted.orders[sorted.orders.length - 1]?.totalAmount);
  for (let i = 0; i < sorted.orders.length - 1; i++) {
    if (sorted.orders[i].totalAmount < sorted.orders[i + 1].totalAmount) {
      throw new Error('Sort by amount desc failed at index ' + i);
    }
  }

  // 7. Calendar endpoint
  const calendar = await get('/api/seller/store_artisan_01/orders/calendar?month=2026-10');
  const daysKeys = Object.keys(calendar.dailySummary || {});
  console.log('7. Calendar Days Count:', daysKeys.length, 'Month:', calendar.month, 'Total Orders:', calendar.totalOrders);
  if (daysKeys.length !== 31) throw new Error('Expected 31 days in October 2026, got ' + daysKeys.length);
  const day31 = calendar.dailySummary['2026-10-31'];
  console.log('Day 31 Count:', day31?.count, 'GMV:', day31?.gmv, 'Peak:', day31?.isFestivePeak);

  // 8. Regions catalog
  const regions = await get('/api/seller/store_artisan_01/orders/regions');
  console.log('8. Macro-regions Count:', regions.regions?.length, 'Cities Count:', regions.cities?.length);
  if (!regions.regions || regions.regions.length < 5) throw new Error('Expected macro regions');

  console.log('🎉 ALL 8 ORDERS API TESTS PASSED SUCCESSFULLY!');
}

run().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
