const http = require('http');

function get(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function verify() {
  const html = await get('http://localhost:3000/seller/orders');
  console.log('HTML size:', html.length);
  console.log('Has getSmoothCubicSpline:', html.includes('getSmoothCubicSpline'));
  console.log('Has 6Y button:', html.includes('data-preset="6y"'));
  console.log('Has 5Y button:', html.includes('data-preset="5y"'));
  console.log('Has 3Y button:', html.includes('data-preset="3y"'));
  console.log('Has 2Y button:', html.includes('data-preset="2y"'));
  console.log('Has 1Y button:', html.includes('data-preset="1y"'));
  console.log('Has Specific Date Period:', html.includes('Specific Date Period'));
  console.log('Has graph-custom-start:', html.includes('graph-custom-start'));
  console.log('Has graph-custom-end:', html.includes('graph-custom-end'));
  console.log('Has snug padding (p-3.5 sm:p-4 rounded-2xl):', html.includes('p-3.5 sm:p-4 rounded-2xl'));
}

verify().catch(console.error);

