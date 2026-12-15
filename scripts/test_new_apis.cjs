const http = require('http');

function get(path) {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:3000' + path, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

function post(path, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request('http://127.0.0.1:3000' + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function testEndpoints() {
  console.log('Testing GET /api/seller/orders/cancelled...');
  const cancelledRes = await get('/api/seller/orders/cancelled');
  console.log('Cancelled count:', cancelledRes.count, 'Total refunded:', cancelledRes.totalRefunded, 'Rate:', cancelledRes.cancellationRate + '%');
  console.log('Reason breakdown:', cancelledRes.reasonBreakdown);

  console.log('\nTesting GET /api/seller/catalog/low-stock...');
  const lowStockRes = await get('/api/seller/catalog/low-stock');
  console.log('Low stock count:', lowStockRes.count, 'Value at risk: ₹' + lowStockRes.valueAtRisk, 'Avg days remaining:', lowStockRes.avgDaysRemaining);
  lowStockRes.products.forEach(p => console.log(' - ' + p.title.substring(0, 30) + ' Stock: ' + p.stockQuantity + '/' + p.lowStockThreshold));

  console.log('\nTesting POST /api/seller/catalog/prod_tanjore_01/restock (+10)...');
  const restockRes = await post('/api/seller/catalog/prod_tanjore_01/restock', { quantity: 10, note: 'Quick restock test' });
  console.log(restockRes.message);

  console.log('\nTesting POST /api/seller/orders/ord_101/cancel...');
  const cancelRes = await post('/api/seller/orders/ord_101/cancel', {
    reason: 'CUSTOMER_REQUEST',
    customReason: 'Customer requested cancellation via WhatsApp',
    refundMode: 'UPI_INSTANT',
    autoRestock: true,
    notifyCustomer: true
  });
  console.log(cancelRes.message);
}

testEndpoints().catch(console.error);

