import fs from 'fs';
import path from 'path';
import { normalizeTenantStoreId } from '../security/tenant';
import { listPolicyVersions } from './policy-service';

export interface PolicyAcceptanceRecord {
  policyKey: string;
  version: number;
  voter: string; // hashed only — never raw email/IP
  at: string;
}

const ACCEPTANCES_FILE = path.resolve(process.cwd(), 'data', 'policy-acceptances.json');
const LOCK_FILE = `${ACCEPTANCES_FILE}.lock`;

function withLock<T>(fn: () => T): T {
  let fd: number | undefined;
  const deadline = Date.now() + 10000;
  while (fd === undefined && Date.now() < deadline) {
    try {
      fd = fs.openSync(LOCK_FILE, 'wx');
    } catch {
      try {
        if (Date.now() - fs.statSync(LOCK_FILE).mtimeMs > 30000) fs.unlinkSync(LOCK_FILE);
      } catch {}
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
  try {
    return fn();
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
        fs.unlinkSync(LOCK_FILE);
      } catch {}
    }
  }
}

function readAll(): Record<string, PolicyAcceptanceRecord[]> {
  try {
    if (!fs.existsSync(ACCEPTANCES_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(ACCEPTANCES_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, PolicyAcceptanceRecord[]>) {
  const dir = path.dirname(ACCEPTANCES_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${ACCEPTANCES_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, ACCEPTANCES_FILE);
  } catch {
    fs.writeFileSync(ACCEPTANCES_FILE, JSON.stringify(all, null, 2), 'utf-8');
  }
}

export function recordPolicyAcceptance(input: {
  storeId: string;
  policyKey: string;
  version?: number;
  voterHash: string;
}): { recorded: boolean; total: number; version: number } {
  const storeId = normalizeTenantStoreId(input.storeId, 'artisancrafts');
  const policyKey = String(input.policyKey || '').trim();
  const versions = listPolicyVersions(storeId);
  const version = input.version && Number.isFinite(input.version)
    ? Math.floor(input.version)
    : versions.length > 0
      ? versions[versions.length - 1].version
      : 0;

  return withLock(() => {
    const all = readAll();
    const list = Array.isArray(all[storeId]) ? all[storeId] : [];
    const exists = list.some(
      (r) => r.policyKey === policyKey && r.version === version && r.voter === input.voterHash
    );
    if (!exists) {
      list.push({ policyKey, version, voter: input.voterHash, at: new Date().toISOString() });
      all[storeId] = list.slice(-5000);
      writeAll(all);
    }
    return {
      recorded: !exists,
      total: list.filter((r) => r.policyKey === policyKey && r.version === version).length,
      version,
    };
  });
}

export interface PolicyAcceptanceStats {
  [policyKey: string]: { total: number; latestVersion: number; byVersion: Record<string, number> };
}

export function getPolicyAcceptanceStats(rawStoreId: string): PolicyAcceptanceStats {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const list = readAll()[storeId] || [];
  const stats: PolicyAcceptanceStats = {};
  for (const r of list) {
    if (!stats[r.policyKey]) stats[r.policyKey] = { total: 0, latestVersion: 0, byVersion: {} };
    const s = stats[r.policyKey];
    s.total += 1;
    s.latestVersion = Math.max(s.latestVersion, r.version);
    const k = String(r.version);
    s.byVersion[k] = (s.byVersion[k] || 0) + 1;
  }
  return stats;
}
