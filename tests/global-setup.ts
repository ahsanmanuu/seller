import fs from 'fs';
import path from 'path';

/**
 * Ensures the gitignored published/artisancrafts fixture exists before tests run.
 * Many published-storefront suites assert against generated HTML/CSS/JS/data
 * snapshots; on a fresh checkout /published/ is empty because it is gitignored.
 */
export default async function globalSetup() {
  const indexPath = path.resolve(process.cwd(), 'published', 'artisancrafts', 'index.html');
  if (fs.existsSync(indexPath)) return;
  await import('../scripts/republish-artisancrafts');
}
