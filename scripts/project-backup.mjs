#!/usr/bin/env node
/**
 * SellerHub Dynamic Project Backup, Live Change Recorder & Restore Tool
 *
 * Stores content-addressed file blobs under `.backups/objects/<sha256>`,
 * incremental point-in-time restore points under `.backups/snapshots/`,
 * change history in `.backups/history.jsonl`, and an always-current mirror
 * in `.backups/latest/`.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const DEFAULT_IGNORED_DIRS = new Set([
  '.git',
  '.backups',
  'node_modules',
  '.next',
  'dist',
  'out',
  'build',
  '.vercel',
  'test-results',
  'scratch',
]);

export const DEFAULT_IGNORED_PREFIXES = [
  'temp_',
];

export const DEFAULT_IGNORED_SUFFIXES = [
  '.tsbuildinfo',
  '.db-wal',
  '.db-shm',
];

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

export function shouldIgnoreRelPath(relPath) {
  const norm = toPosix(relPath).replace(/^\/+/, '');
  if (!norm) return false;
  const parts = norm.split('/');
  for (const seg of parts) {
    if (DEFAULT_IGNORED_DIRS.has(seg)) return true;
    if (DEFAULT_IGNORED_PREFIXES.some((p) => seg.startsWith(p))) return true;
  }
  if (DEFAULT_IGNORED_SUFFIXES.some((s) => norm.endsWith(s))) return true;
  return false;
}

function getBackupDirs(rootDir, backupRootOverride) {
  const root = path.resolve(rootDir || process.cwd());
  const backupRoot = path.resolve(backupRootOverride || path.join(root, '.backups'));
  return {
    root,
    backupRoot,
    objectsDir: path.join(backupRoot, 'objects'),
    snapshotsDir: path.join(backupRoot, 'snapshots'),
    latestDir: path.join(backupRoot, 'latest'),
    historyFile: path.join(backupRoot, 'history.jsonl'),
    latestMetaFile: path.join(backupRoot, 'latest-snapshot.json'),
  };
}

function ensureBackupDirs(dirs) {
  fs.mkdirSync(dirs.objectsDir, { recursive: true });
  fs.mkdirSync(dirs.snapshotsDir, { recursive: true });
  fs.mkdirSync(dirs.latestDir, { recursive: true });
}

function hashBuffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function walkProjectFiles(rootDir) {
  const files = [];
  function visit(currentDir, relBase) {
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (shouldIgnoreRelPath(rel)) continue;
      const abs = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        visit(abs, rel);
      } else if (entry.isFile()) {
        files.push({ rel, abs });
      }
    }
  }
  visit(rootDir, '');
  files.sort((a, b) => a.rel.localeCompare(b.rel));
  return files;
}

function readLatestSnapshot(dirs) {
  if (!fs.existsSync(dirs.latestMetaFile)) return null;
  try {
    const meta = JSON.parse(fs.readFileSync(dirs.latestMetaFile, 'utf8'));
    if (meta?.snapshotFile && fs.existsSync(meta.snapshotFile)) {
      return JSON.parse(fs.readFileSync(meta.snapshotFile, 'utf8'));
    }
  } catch {}
  const snaps = listSnapshots({ rootDir: dirs.root, backupDir: dirs.backupRoot });
  if (snaps.length === 0) return null;
  return JSON.parse(fs.readFileSync(snaps[0].filePath, 'utf8'));
}

function formatSnapshotId(date = new Date(), seq = 1) {
  const iso = date.toISOString().replace(/[:.]/g, '-');
  return `${iso}_${String(seq).padStart(3, '0')}`;
}

function syncLatestMirror(dirs, prevFilesMap, nextFilesMap) {
  for (const [rel, prevMeta] of Object.entries(prevFilesMap || {})) {
    if (!nextFilesMap[rel]) {
      const mirrorPath = path.join(dirs.latestDir, rel);
      try {
        if (fs.existsSync(mirrorPath)) fs.unlinkSync(mirrorPath);
      } catch {}
    } else {
      void prevMeta;
    }
  }

  for (const [rel, entry] of Object.entries(nextFilesMap)) {
    const mirrorPath = path.join(dirs.latestDir, rel);
    const prev = prevFilesMap?.[rel];
    if (prev && prev.hash === entry.hash && fs.existsSync(mirrorPath)) continue;
    const objPath = path.join(dirs.objectsDir, entry.hash);
    fs.mkdirSync(path.dirname(mirrorPath), { recursive: true });
    fs.copyFileSync(objPath, mirrorPath);
  }
}

/**
 * Capture a full or incremental snapshot of the project.
 * Only creates a new snapshot file when changes are detected (unless force=true).
 */
export function runSnapshot(options = {}) {
  const dirs = getBackupDirs(options.rootDir, options.backupDir);
  ensureBackupDirs(dirs);

  const prevSnap = readLatestSnapshot(dirs);
  const prevFiles = prevSnap?.files || {};
  const scanned = walkProjectFiles(dirs.root);

  const nextFiles = {};
  const added = [];
  const updated = [];
  const deleted = [];

  for (const item of scanned) {
    let stat;
    try {
      stat = fs.statSync(item.abs);
    } catch {
      continue;
    }
    const mtimeMs = Math.round(stat.mtimeMs);
    const prev = prevFiles[item.rel];

    // Fast-path: reuse previous content hash when size and mtime are unchanged
    if (!options.checksum && prev && prev.size === stat.size && prev.mtimeMs === mtimeMs && fs.existsSync(path.join(dirs.objectsDir, prev.hash))) {
      nextFiles[item.rel] = prev;
      continue;
    }

    let buf;
    try {
      buf = fs.readFileSync(item.abs);
    } catch {
      continue;
    }
    const hash = hashBuffer(buf);
    const objPath = path.join(dirs.objectsDir, hash);
    if (!fs.existsSync(objPath)) {
      fs.writeFileSync(objPath, buf);
    }

    nextFiles[item.rel] = {
      hash,
      size: stat.size,
      mtimeMs,
    };

    if (!prev) {
      added.push(item.rel);
    } else if (prev.hash !== hash) {
      updated.push(item.rel);
    }
  }

  for (const rel of Object.keys(prevFiles)) {
    if (!nextFiles[rel]) {
      deleted.push(rel);
    }
  }

  const changedCount = added.length + updated.length + deleted.length;
  if (changedCount === 0 && prevSnap && !options.force) {
    return {
      created: false,
      snapshotId: prevSnap.id,
      fileCount: Object.keys(prevFiles).length,
      added: [],
      updated: [],
      deleted: [],
      backupRoot: dirs.backupRoot,
      latestDir: dirs.latestDir,
    };
  }

  const existingCount = fs.readdirSync(dirs.snapshotsDir).filter((f) => f.endsWith('.json')).length;
  const now = new Date();
  const snapshotId = formatSnapshotId(now, existingCount + 1);
  const snapshotFile = path.join(dirs.snapshotsDir, `${snapshotId}.json`);
  const note = options.note || (prevSnap ? 'auto-incremental' : 'initial-baseline');

  const snapshot = {
    id: snapshotId,
    createdAt: now.toISOString(),
    note,
    rootDir: dirs.root,
    fileCount: Object.keys(nextFiles).length,
    changes: { added, updated, deleted },
    files: nextFiles,
  };

  fs.writeFileSync(snapshotFile, JSON.stringify(snapshot, null, 2));
  fs.writeFileSync(
    dirs.latestMetaFile,
    JSON.stringify({ id: snapshotId, createdAt: snapshot.createdAt, snapshotFile }, null, 2)
  );

  syncLatestMirror(dirs, prevFiles, nextFiles);

  const historyLine = JSON.stringify({
    id: snapshotId,
    createdAt: snapshot.createdAt,
    note,
    fileCount: snapshot.fileCount,
    addedCount: added.length,
    updatedCount: updated.length,
    deletedCount: deleted.length,
    added: added.slice(0, 25),
    updated: updated.slice(0, 25),
    deleted: deleted.slice(0, 25),
  });
  fs.appendFileSync(dirs.historyFile, historyLine + '\n');

  return {
    created: true,
    snapshotId,
    snapshotFile,
    note,
    fileCount: snapshot.fileCount,
    added,
    updated,
    deleted,
    backupRoot: dirs.backupRoot,
    latestDir: dirs.latestDir,
  };
}

/**
 * List recorded snapshots newest-first.
 */
export function listSnapshots(options = {}) {
  const dirs = getBackupDirs(options.rootDir, options.backupDir);
  if (!fs.existsSync(dirs.snapshotsDir)) return [];
  const files = fs
    .readdirSync(dirs.snapshotsDir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .reverse();

  const out = [];
  for (const name of files) {
    const filePath = path.join(dirs.snapshotsDir, name);
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      out.push({
        id: data.id,
        createdAt: data.createdAt,
        note: data.note || 'snapshot',
        fileCount: data.fileCount || Object.keys(data.files || {}).length,
        addedCount: data.changes?.added?.length || 0,
        updatedCount: data.changes?.updated?.length || 0,
        deletedCount: data.changes?.deleted?.length || 0,
        filePath,
      });
    } catch {}
  }
  return out;
}

/**
 * Restore the project (or a subset via `only`) from a recorded snapshot.
 * Automatically captures a pre-restore safety snapshot before overwriting files.
 */
export function restoreSnapshot(options = {}) {
  const dirs = getBackupDirs(options.rootDir, options.backupDir);
  const snapshots = listSnapshots(options);
  if (snapshots.length === 0) {
    throw new Error('No backup snapshots found. Run `npm run backup` first.');
  }

  let targetMeta = snapshots[0];
  if (options.snapshotId && options.snapshotId !== 'latest') {
    const exact = snapshots.find(
      (s) => s.id === options.snapshotId || s.id.startsWith(options.snapshotId)
    );
    if (!exact) {
      throw new Error(`Backup snapshot "${options.snapshotId}" not found.`);
    }
    targetMeta = exact;
  }

  const targetSnap = JSON.parse(fs.readFileSync(targetMeta.filePath, 'utf8'));
  const onlyPrefix = options.only ? toPosix(options.only).replace(/^\/+/, '') : '';

  if (!options.dryRun && options.safetySnapshot !== false) {
    runSnapshot({
      rootDir: dirs.root,
      backupDir: dirs.backupRoot,
      note: `pre-restore-safety-before-${targetSnap.id}`,
    });
  }

  let restoredCount = 0;
  let skippedUnchanged = 0;
  let prunedCount = 0;
  const restoredPaths = [];
  const prunedPaths = [];

  for (const [rel, meta] of Object.entries(targetSnap.files || {})) {
    if (onlyPrefix && !rel.startsWith(onlyPrefix)) continue;
    const destPath = path.join(dirs.root, rel);

    if (!options.checksum && fs.existsSync(destPath)) {
      try {
        const st = fs.statSync(destPath);
        if (st.size === meta.size && Math.round(st.mtimeMs) === meta.mtimeMs) {
          skippedUnchanged++;
          continue;
        }
      } catch {}
    }

    const objPath = path.join(dirs.objectsDir, meta.hash);
    if (!fs.existsSync(objPath)) {
      throw new Error(`Missing backup blob ${meta.hash} for ${rel}`);
    }
    const blob = fs.readFileSync(objPath);
    if (hashBuffer(blob) !== meta.hash) {
      throw new Error(`Checksum verification failed for backup blob ${meta.hash} (${rel})`);
    }

    if (fs.existsSync(destPath)) {
      try {
        const curHash = hashBuffer(fs.readFileSync(destPath));
        if (curHash === meta.hash) {
          skippedUnchanged++;
          continue;
        }
      } catch {}
    }

    restoredCount++;
    restoredPaths.push(rel);
    if (!options.dryRun) {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.writeFileSync(destPath, blob);
    }
  }

  if (options.prune) {
    const currentFiles = walkProjectFiles(dirs.root);
    for (const item of currentFiles) {
      if (onlyPrefix && !item.rel.startsWith(onlyPrefix)) continue;
      if (!targetSnap.files[item.rel]) {
        prunedCount++;
        prunedPaths.push(item.rel);
        if (!options.dryRun) {
          try {
            fs.unlinkSync(item.abs);
          } catch {}
        }
      }
    }
  }

  return {
    dryRun: Boolean(options.dryRun),
    snapshotId: targetSnap.id,
    createdAt: targetSnap.createdAt,
    restoredCount,
    skippedUnchanged,
    prunedCount,
    restoredPaths,
    prunedPaths,
  };
}

/**
 * Watch project files in real time and record incremental backups automatically
 * whenever files are added, modified, or deleted.
 */
export function startBackupWatcher(options = {}) {
  const dirs = getBackupDirs(options.rootDir, options.backupDir);
  const debounceMs = Number.isFinite(options.debounceMs) ? options.debounceMs : 500;
  const onEvent = typeof options.onEvent === 'function' ? options.onEvent : () => {};

  const baseline = runSnapshot({
    rootDir: dirs.root,
    backupDir: dirs.backupRoot,
    note: 'watcher-startup',
  });
  onEvent({ type: 'startup', result: baseline });

  let timer = null;
  let dirtyFiles = new Set();
  let closed = false;

  const flush = () => {
    if (closed) return;
    const touched = Array.from(dirtyFiles);
    dirtyFiles.clear();
    const note =
      touched.length > 0
        ? `auto-watch (${touched.slice(0, 3).join(', ')}${touched.length > 3 ? ` +${touched.length - 3} more` : ''})`
        : 'auto-watch';
    const result = runSnapshot({
      rootDir: dirs.root,
      backupDir: dirs.backupRoot,
      note,
    });
    if (result.created) {
      onEvent({ type: 'snapshot', result });
    }
  };

  const watcher = fs.watch(dirs.root, { recursive: true }, (_eventType, filename) => {
    if (closed) return;
    const rel = filename ? toPosix(String(filename)) : '';
    if (rel && shouldIgnoreRelPath(rel)) return;
    if (rel) dirtyFiles.add(rel);
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, debounceMs);
  });

  return {
    baseline,
    flushNow: flush,
    close: () => {
      closed = true;
      if (timer) clearTimeout(timer);
      watcher.close();
    },
  };
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const cmd = args[0] && !args[0].startsWith('-') ? args[0] : 'snapshot';
  const flags = {};
  const positional = [];
  for (let i = args[0] === cmd ? 1 : 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--dry-run') flags.dryRun = true;
    else if (a === '--prune') flags.prune = true;
    else if (a === '--force') flags.force = true;
    else if (a === '--checksum') flags.checksum = true;
    else if (a === '--snapshot' && args[i + 1]) flags.snapshotId = args[++i];
    else if (a === '--only' && args[i + 1]) flags.only = args[++i];
    else if (a === '--note' && args[i + 1]) flags.note = args[++i];
    else if (a === '--dest' && args[i + 1]) flags.backupDir = args[++i];
    else positional.push(a);
  }
  return { cmd, flags, positional };
}

function runCli() {
  const { cmd, flags, positional } = parseArgs(process.argv);
  const rootDir = process.cwd();

  if (cmd === 'snapshot') {
    const res = runSnapshot({
      rootDir,
      backupDir: flags.backupDir,
      note: flags.note || positional[0],
      force: flags.force,
      checksum: flags.checksum,
    });
    if (!res.created) {
      console.log(`[Backup] Up to date (${res.fileCount} files, latest snapshot: ${res.snapshotId}).`);
    } else {
      console.log(
        `[Backup] Snapshot ${res.snapshotId} saved (${res.fileCount} files | +${res.added.length} added, ~${res.updated.length} updated, -${res.deleted.length} deleted).`
      );
      console.log(`[Backup] Live mirror updated at: ${res.latestDir}`);
    }
    return;
  }

  if (cmd === 'list') {
    const snaps = listSnapshots({ rootDir, backupDir: flags.backupDir });
    if (snaps.length === 0) {
      console.log('[Backup] No snapshots recorded yet. Run `npm run backup`.');
      return;
    }
    console.log(`[Backup] Recorded snapshots (${snaps.length}):`);
    for (const s of snaps) {
      console.log(
        `  - ${s.id} | ${s.createdAt} | ${s.fileCount} files (+${s.addedCount}/~${s.updatedCount}/-${s.deletedCount}) | ${s.note}`
      );
    }
    return;
  }

  if (cmd === 'restore') {
    const snapshotId = flags.snapshotId || positional[0] || 'latest';
    const res = restoreSnapshot({
      rootDir,
      backupDir: flags.backupDir,
      snapshotId,
      only: flags.only,
      prune: flags.prune,
      dryRun: flags.dryRun,
      checksum: flags.checksum,
    });
    console.log(
      `[Restore${res.dryRun ? ' DRY-RUN' : ''}] Snapshot ${res.snapshotId}: ${res.restoredCount} files restored, ${res.skippedUnchanged} unchanged, ${res.prunedCount} pruned.`
    );
    return;
  }

  if (cmd === 'watch') {
    const handle = startBackupWatcher({
      rootDir,
      backupDir: flags.backupDir,
      onEvent: (ev) => {
        if (ev.type === 'startup') {
          console.log(
            `[BackupWatch] Active on ${rootDir} (snapshot ${ev.result.snapshotId}, ${ev.result.fileCount} files tracked). Recording additions/updates/deletes automatically...`
          );
        } else if (ev.type === 'snapshot') {
          const r = ev.result;
          console.log(
            `[BackupWatch] Recorded ${r.snapshotId}: +${r.added.length} added, ~${r.updated.length} updated, -${r.deleted.length} deleted (${r.note})`
          );
        }
      },
    });
    const shutdown = () => {
      handle.close();
      console.log('[BackupWatch] Stopped cleanly.');
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    return;
  }

  console.error(`Unknown command "${cmd}". Use: snapshot | watch | list | restore`);
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
