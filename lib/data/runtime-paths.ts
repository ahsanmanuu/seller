import fs from 'fs';
import path from 'path';

export const DATA_DIR = path.resolve(
  process.env.SELLERHUB_DATA_DIR || path.join(process.cwd(), 'data')
);
export const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
export const LEGACY_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
export const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');
export const LEGACY_FALLBACK_DIR = path.resolve(process.cwd(), 'lib', 'data', 'fallback');
export const LEGACY_DOT_DATA_DIR = path.resolve(process.cwd(), '.data');

export function ensureDirExists(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Resolves a canonical runtime data file inside persistent DATA_DIR (`data/`).
 * If missing in DATA_DIR, automatically migrates/copies any existing legacy
 * `.data/*` or `lib/data/fallback/*` file once without destroying legacy reads.
 */
export function resolveRuntimeDataFile(
  relativeName: string,
  legacyCandidates: string[] = []
): string {
  const target = path.join(DATA_DIR, relativeName);
  try {
    ensureDirExists(path.dirname(target));
    if (!fs.existsSync(target)) {
      for (const candidate of legacyCandidates) {
        if (candidate && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          fs.copyFileSync(candidate, target);
          break;
        }
      }
    }
  } catch {
    // Non-fatal migration fallback
  }
  return target;
}

/**
 * Atomically writes JSON to disk via temp file + rename to prevent partial reads/corruption.
 */
export function atomicWriteJsonFile(targetPath: string, value: unknown): void {
  ensureDirExists(path.dirname(targetPath));
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(value, null, 2), 'utf-8');
  try {
    fs.renameSync(tmpPath, targetPath);
  } catch {
    fs.writeFileSync(targetPath, JSON.stringify(value, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
  }
}

/**
 * Migrates any missing files from a legacy directory (e.g. lib/data/fallback/blueprints)
 * into persistent DATA_DIR subdirectory (`data/blueprints`).
 */
export function migrateLegacyDirToDataSubdir(legacyDir: string, dataSubdir: string): number {
  const targetDir = path.join(DATA_DIR, dataSubdir);
  ensureDirExists(targetDir);
  if (!fs.existsSync(legacyDir)) return 0;
  let migrated = 0;
  try {
    for (const entry of fs.readdirSync(legacyDir)) {
      const src = path.join(legacyDir, entry);
      const dst = path.join(targetDir, entry);
      if (fs.statSync(src).isFile() && !fs.existsSync(dst)) {
        fs.copyFileSync(src, dst);
        migrated++;
      }
    }
  } catch {}
  return migrated;
}
