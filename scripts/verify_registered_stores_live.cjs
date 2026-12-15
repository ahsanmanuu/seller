const http = require('http');

function get(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ statusCode: res.statusCode, data }));
    }).on('error', reject);
  });
}

async function verifyLive() {
  console.log('Testing http://localhost:3000/registered-stores...');
  const res = await get('http://localhost:3000/registered-stores');
  console.log('Status:', res.statusCode);
  console.log('HTML size:', res.data.length);
  
  const checks = [
    ['Home Overview in header', res.data.includes('Home Overview')],
    ['Exclusive Features in header', res.data.includes('Exclusive Features')],
    ['Themes Gallery in header', res.data.includes('Themes Gallery')],
    ['Fee Calculator in header', res.data.includes('Fee Calculator')],
    ['Pricing Plans in header', res.data.includes('Pricing Plans')],
    ['FAQ & Guides in header', res.data.includes('FAQ &amp; Guides')],
    ['ArtisanCrafts by Priya pre-rendered', res.data.includes('ArtisanCrafts by Priya')],
    ['Apex Kinetic Footwear pre-rendered', res.data.includes('Apex Kinetic Footwear')],
    ['Lumina Spatial Acoustics pre-rendered', res.data.includes('Lumina Spatial Acoustics')],
    ['Satva Pure Organics pre-rendered', res.data.includes('Satva Pure Organics')],
    ['toggleCardTelemetry function call present', res.data.includes('window.toggleCardTelemetry')],
    ['Collapsible drawer present', res.data.includes('telemetry-store_artisan_01')],
    ['FAQ Section present', res.data.includes('id="faq"')],
    ['Trust & Governance in footer', res.data.includes('Trust &amp; Governance')],
    ['Zero-Commission Guarantee in footer', res.data.includes('Zero-Commission Guarantee')],
    ['No seller/admin links in footer', !res.data.slice(res.data.indexOf('<footer')).includes('href="/seller"')]
  ];

  let passed = 0;
  for (const [desc, result] of checks) {
    console.log(`[${result ? 'PASS' : 'FAIL'}] ${desc}`);
    if (result) passed++;
  }

  console.log(`\nResult: ${passed}/${checks.length} checks passed!`);
}

verifyLive().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});

