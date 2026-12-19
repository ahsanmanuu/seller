import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  runSnapshot,
  listSnapshots,
  restoreSnapshot,
  startBackupWatcher,
  shouldIgnoreRelPath,
} from '../../scripts/project-backup.mjs';

const tempDirs: string[] = [];

function createTempWorkspace(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-backup-test-'));
  tempDirs.push(dir);
  fs.mkdirSync(path.join(dir, 'app'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'node_modules', 'pkg'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'app', 'page.tsx'), 'export default function Home() { return "v1"; }\n');
  fs.writeFileSync(path.join(dir, 'README.md'), '# Initial Docs\n');
  fs.writeFileSync(path.join(dir, 'node_modules', 'pkg', 'index.js'), 'ignored');
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d && fs.existsSync(d)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  }
});

describe('Dynamic Project Backup & Restore System', () => {
  it('ignores build artifacts, dependencies, and backup directories', () => {
    expect(shouldIgnoreRelPath('node_modules/react/index.js')).toBe(true);
    expect(shouldIgnoreRelPath('.next/cache/webpack')).toBe(true);
    expect(shouldIgnoreRelPath('.backups/objects/abc')).toBe(true);
    expect(shouldIgnoreRelPath('.git/HEAD')).toBe(true);
    expect(shouldIgnoreRelPath('app/admin/page.tsx')).toBe(false);
    expect(shouldIgnoreRelPath('lib/data/orders.ts')).toBe(false);
  });

  it('captures baseline snapshot, skips no-op runs, and records incremental changes', async () => {
    const root = createTempWorkspace();

    const snap1 = runSnapshot({ rootDir: root });
    expect(snap1.created).toBe(true);
    expect(snap1.fileCount).toBe(2);
    expect([...snap1.added].sort()).toEqual(['README.md', 'app/page.tsx']);
    expect(fs.existsSync(path.join(root, '.backups', 'latest', 'app', 'page.tsx'))).toBe(true);

    // Identical state does not duplicate snapshots
    const noop = runSnapshot({ rootDir: root });
    expect(noop.created).toBe(false);

    // Update existing file & add new file
    fs.writeFileSync(path.join(root, 'app', 'page.tsx'), 'export default function Home() { return "v2"; }\n');
    fs.writeFileSync(path.join(root, 'app', 'extra.ts'), 'export const extra = 42;\n');

    await new Promise((r) => setTimeout(r, 20));
    const snap2 = runSnapshot({ rootDir: root, note: 'manual-update' });
    expect(snap2.created).toBe(true);
    expect(snap2.added).toEqual(['app/extra.ts']);
    expect(snap2.updated).toEqual(['app/page.tsx']);
    expect(fs.readFileSync(path.join(root, '.backups', 'latest', 'app', 'page.tsx'), 'utf8')).toContain('"v2"');

    // Simulate unsaved local edit right before restore; safety snapshot must capture it
    fs.writeFileSync(path.join(root, 'README.md'), '# Unsaved Edit\n');
    await new Promise((r) => setTimeout(r, 20));

    // Restore back to initial baseline (with prune to remove extra.ts added later)
    const restored = restoreSnapshot({
      rootDir: root,
      snapshotId: snap1.snapshotId,
      prune: true,
    });
    expect(restored.restoredCount).toBe(2);
    expect(restored.prunedCount).toBe(1);
    expect(fs.readFileSync(path.join(root, 'README.md'), 'utf8')).toContain('# Initial Docs');
    expect(fs.readFileSync(path.join(root, 'app', 'page.tsx'), 'utf8')).toContain('"v1"');
    expect(fs.existsSync(path.join(root, 'app', 'extra.ts'))).toBe(false);

    // Pre-restore safety snapshot should also be preserved in history
    const list = listSnapshots({ rootDir: root });
    expect(list.some((s) => s.note.startsWith('pre-restore-safety-before-'))).toBe(true);
  });

  it('automatically records file additions and updates via startBackupWatcher', async () => {
    const root = createTempWorkspace();
    const events: any[] = [];
    const watcher = startBackupWatcher({
      rootDir: root,
      debounceMs: 80,
      onEvent: (ev: any) => events.push(ev),
    });

    try {
      expect(events.some((e) => e.type === 'startup')).toBe(true);
      fs.writeFileSync(path.join(root, 'app', 'live-added.ts'), 'export const live = true;\n');

      // Wait for debounce + snapshot write
      const deadline = Date.now() + 2500;
      while (Date.now() < deadline && !events.some((e) => e.type === 'snapshot')) {
        await new Promise((r) => setTimeout(r, 50));
      }

      const snapEvents = events.filter((e) => e.type === 'snapshot');
      expect(snapEvents.length).toBeGreaterThanOrEqual(1);
      expect(snapEvents[snapEvents.length - 1].result.added).toContain('app/live-added.ts');
      expect(fs.existsSync(path.join(root, '.backups', 'latest', 'app', 'live-added.ts'))).toBe(true);
    } finally {
      watcher.close();
    }
  });
});
