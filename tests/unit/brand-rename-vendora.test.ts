import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOTS = ['app', 'components', 'lib', 'stitch-designs', 'src', 'hooks', 'stores'];
const EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.html', '.css', '.json', '.md']);

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (EXTS.has(path.extname(e.name))) out.push(p);
  }
  return out;
}

describe('SellerHub unified brand identity', () => {
  it('no legacy Sovereign or Vendora brand word remains in app source', () => {
    const offenders: string[] = [];
    for (const root of ROOTS) {
      for (const f of walk(path.resolve(process.cwd(), root))) {
        const c = fs.readFileSync(f, 'utf-8');
        if (/\bSovereign\b/.test(c) || /\bSOVEREIGN\b/.test(c) || /\bVendora\b/i.test(c)) {
          offenders.push(path.relative(process.cwd(), f));
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('layout metadata uses the SellerHub brand', () => {
    const layout = fs.readFileSync(path.resolve(process.cwd(), 'app/layout.tsx'), 'utf-8');
    expect(layout).toContain('SellerHub - AI Store Builder & Merchant Cockpit');
  });
});
