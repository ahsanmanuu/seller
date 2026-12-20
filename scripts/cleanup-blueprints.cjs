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

// Clean test blueprints from data/blueprints
const blueprintsDir = path.join(root, 'data', 'blueprints');
const TEST_BP_RE = /^(brand-|debug-|final-dash-check|int_test_|kyc-e2e|launch-verify|pw-repro|store_test_|test_security_audit_store|test-branding-store|test-pro-onboard|theme-verify-|verified-bldr|verified-dash|antigravity_e2e_|gps-test-store-)/i;
const KEEP_BP = new Set([
  'antigravity-royal-crafts.json',
  'artisancrafts.json',
  'delhi-store.json',
  'dtech-cart.json',
  'islamic-store.json',
  'shine-computer.json',
  'store_artisan_01.json',
  'store_jaipur_print.json',
  'vanarsigali.json',
  'varanasi-weavers.json',
]);

if (fs.existsSync(blueprintsDir)) {
  for (const entry of fs.readdirSync(blueprintsDir)) {
    if (KEEP_BP.has(entry)) continue;
    if (TEST_BP_RE.test(entry.replace(/\.json$/i, ''))) {
      rm(path.join(blueprintsDir, entry));
    }
  }
}

console.log('Blueprint cleanup complete. Removed:');
removed.forEach(r => console.log('  -', r));
