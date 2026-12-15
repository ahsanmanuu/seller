const fs = require('fs');
const path = require('path');

const filePath = path.resolve('src/routes/sellerRoutes.ts');
let code = fs.readFileSync(filePath, 'utf8');

const targetAnchor = '// GET /api/seller/:storeId/orders/analytics (Charts, Velocity & Courier Benchmark)';
const oldStart = code.indexOf(targetAnchor);
const nextRouteIdx = code.indexOf('// GET /api/seller/:storeId/gst-export', oldStart);

if (oldStart === -1 || nextRouteIdx === -1) {
  console.error('Anchors not found:', { oldStart, nextRouteIdx });
  process.exit(1);
}

const exportRouteFile = path.resolve('scripts/export_routes_snippet.txt');
const snippet = fs.readFileSync(exportRouteFile, 'utf8');

code = code.slice(0, oldStart) + snippet + '\n\n' + code.slice(nextRouteIdx);
fs.writeFileSync(filePath, code);
console.log('Successfully patched sellerRoutes.ts!');
