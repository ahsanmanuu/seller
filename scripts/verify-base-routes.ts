import http from 'http';

const routes = [
  { path: '/api/health', expectedJson: { status: 'ok' } },
  { path: '/', expectedText: 'Sovereign AI' },
  { path: '/builder', expectedText: 'Build Store Studio' },
  { path: '/admin/inventory', expectedText: 'Inventory & SKU Warehouse' },
  { path: '/admin/orders', expectedText: 'Order Management' },
  { path: '/admin/logistics', expectedText: 'Logistics & Shipping Carriers' },
  { path: '/admin/store-settings', expectedText: 'Store Business Settings' },
  { path: '/preview/draft', expectedText: 'Live Storefront Sandbox Preview' },
];

function fetchRoute(path: string): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:3000${path}`, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ statusCode: res.statusCode || 0, body }));
    }).on('error', reject);
  });
}

async function verify() {
  console.log('🔍 Testing Next.js Dev Server Base Routes on http://127.0.0.1:3000 ...\n');
  let passed = true;

  for (const route of routes) {
    try {
      const res = await fetchRoute(route.path);
      if (res.statusCode !== 200) {
        console.error(`❌ ${route.path} returned status ${res.statusCode}`);
        passed = false;
        continue;
      }

      if (route.expectedJson) {
        const parsed = JSON.parse(res.body);
        if (JSON.stringify(parsed) !== JSON.stringify(route.expectedJson)) {
          console.error(`❌ ${route.path} JSON mismatch:`, parsed);
          passed = false;
          continue;
        }
      }

      if (route.expectedText && !res.body.includes(route.expectedText)) {
        console.error(`❌ ${route.path} missing expected text: ${route.expectedText}`);
        passed = false;
        continue;
      }

      console.log(`✅ ${route.path.padEnd(25)} -> HTTP 200 OK`);
    } catch (err: any) {
      console.error(`❌ ${route.path} fetch failed:`, err.message);
      passed = false;
    }
  }

  if (!passed) {
    process.exit(1);
  }
  console.log('\n🎉 ALL BASE ROUTES RENDERED CLEANLY WITHOUT CRASH!');
}

verify();

