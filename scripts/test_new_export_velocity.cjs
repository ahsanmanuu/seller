const http = require('http');

function get(path) {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:3000' + path, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          data
        });
      });
    }).on('error', reject);
  });
}

async function run() {
  console.log('Testing Export & Velocity endpoints...');

  // 1. Export Excel / CSV
  const excelRes = await get('/api/seller/store_artisan_01/orders/export?format=excel');
  console.log('1. Export Excel Status:', excelRes.statusCode, 'Content-Type:', excelRes.headers['content-type'], 'Has BOM:', excelRes.data.startsWith('\uFEFF'), 'Length:', excelRes.data.length);
  if (excelRes.statusCode !== 200 || !excelRes.data.includes('Order Number') && !excelRes.data.includes('Order ID')) {
    throw new Error('Export Excel failed');
  }

  // 2. Export PDF
  const pdfRes = await get('/api/seller/store_artisan_01/orders/export?format=pdf');
  console.log('2. Export PDF Status:', pdfRes.statusCode, 'Content-Type:', pdfRes.headers['content-type'], 'Contains HTML:', pdfRes.data.includes('Orders & Dispatch Register'));
  if (pdfRes.statusCode !== 200 || !pdfRes.data.includes('Orders & Dispatch Register')) {
    throw new Error('Export PDF failed');
  }

  // 3. Velocity Analytics with 14d and sorting
  const velRes = await get('/api/seller/store_artisan_01/orders/analytics?preset=14d&sortBy=volume');
  const json = JSON.parse(velRes.data);
  console.log('3. Velocity Analytics Status:', velRes.statusCode, 'Days Count:', json.velocitySeries?.length, 'Preset:', json.preset, 'SortBy:', json.sortBy);
  if (json.velocitySeries?.length !== 14 || json.preset !== '14d') {
    throw new Error('Velocity Analytics failed');
  }

  console.log('🎉 ALL EXPORT & VELOCITY ENDPOINT TESTS PASSED!');
}

run().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});

