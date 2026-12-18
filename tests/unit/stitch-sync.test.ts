import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const CRITICAL_SYNC_FILES = [
  'superadmin_console.html',
  'seller_dashboard.html',
  'seller_payments.html',
  'landing_page.html',
  'registered_stores.html',
  'seller_catalog.html',
  'dashboard.html',
  'seller_settings_hub.js',
  'sw.js',
];

describe('Stitch Designs & Public Static Parity Guard', () => {
  it('ensures rendered stitch-designs HTML/JS files match public/static updates (zero drift)', () => {
    for (const fileName of CRITICAL_SYNC_FILES) {
      const stitchPath = path.resolve(process.cwd(), 'stitch-designs', fileName);
      const pubPath = path.resolve(process.cwd(), 'public', 'static', fileName);
      expect(fs.existsSync(stitchPath)).toBe(true);
      expect(fs.existsSync(pubPath)).toBe(true);
      const stitchContent = fs.readFileSync(stitchPath, 'utf-8');
      const pubContent = fs.readFileSync(pubPath, 'utf-8');
      expect(stitchContent).toBe(pubContent);
    }
  });
});
