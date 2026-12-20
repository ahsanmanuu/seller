const fs = require('fs');
const path = require('path');

const root = process.cwd();
const removed = [];

function rm(p) {
  if (fs.existsSync(p)) {
    fs.rmSync(p, { recursive: true, force: true });
    removed.push(p);
  }
}

// 1. Remove test invoice directories from public/uploads
const uploadsDir = path.join(root, 'public', 'uploads');
if (fs.existsSync(uploadsDir)) {
  for (const entry of fs.readdirSync(uploadsDir)) {
    const full = path.join(uploadsDir, entry);
    const lower = entry.toLowerCase();
    if (lower.startsWith('plan_inv_') || entry === 'darbhnag' || entry === 'test-store') {
      rm(full);
    }
  }
}

// 2. Remove test store from published/
const publishedDir = path.join(root, 'published');
if (fs.existsSync(publishedDir)) {
  for (const entry of fs.readdirSync(publishedDir)) {
    if (entry === 'README.md') continue;
    const full = path.join(publishedDir, entry);
    const lower = entry.toLowerCase();
    if (lower === 'darbhnag' || lower.startsWith('int_test_') || lower.startsWith('store_test_') || lower.startsWith('test_')) {
      rm(full);
    }
  }
}

// 3. Remove test blueprints from data/blueprints
const blueprintsDir = path.join(root, 'data', 'blueprints');
if (fs.existsSync(blueprintsDir)) {
  for (const entry of fs.readdirSync(blueprintsDir)) {
    const lower = entry.toLowerCase();
    if (
      lower === 'darbhnag.json' ||
      lower.startsWith('gps-test-store-') ||
      lower.startsWith('brand-alpha-') ||
      lower.startsWith('antigravity_e2e_')
    ) {
      rm(path.join(blueprintsDir, entry));
    }
  }
}

// 4. Sanitize orders.json - remove test orders
const ordersFile = path.join(root, 'data', 'orders.json');
if (fs.existsSync(ordersFile)) {
  try {
    const orders = JSON.parse(fs.readFileSync(ordersFile, 'utf8'));
    if (Array.isArray(orders)) {
      const cleaned = orders.filter(o => {
        const id = String(o.id || '');
        const storeId = String(o.storeId || '');
        const orderNum = String(o.orderNumber || '');
        const email = String(o.email || '');
        return !(
          /^ord_test_/i.test(id) ||
          /^SOV-268039$/i.test(orderNum) ||
          storeId === 'darbhnag' ||
          /@example\.com$/i.test(email) ||
          /@.*\.test$/i.test(email)
        );
      });
      fs.writeFileSync(ordersFile, JSON.stringify(cleaned, null, 2), 'utf8');
      removed.push(`data/orders.json (sanitized: ${orders.length} -> ${cleaned.length})`);
    }
  } catch (e) {
    removed.push(`data/orders.json (parse error: ${e.message})`);
  }
}

console.log('Cleanup complete. Removed:');
removed.forEach(r => console.log('  -', r));
