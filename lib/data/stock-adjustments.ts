import fs from 'fs';
import path from 'path';
import { normalizeTenantStoreId } from '../security/tenant';

export interface StockAdjustment {
  id: string;
  storeId: string;
  productId: string;
  sku?: string;
  delta: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string;
  actor: string;
  createdAt: string;
}

const ADJUSTMENTS_FILE = path.resolve(process.cwd(), 'data', 'stock-adjustments.json');
const LOCK_FILE = `${ADJUSTMENTS_FILE}.lock`;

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

function readAll(): Record<string, StockAdjustment[]> {
  try {
    if (!fs.existsSync(ADJUSTMENTS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(ADJUSTMENTS_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, StockAdjustment[]>) {
  const dir = path.dirname(ADJUSTMENTS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${ADJUSTMENTS_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, ADJUSTMENTS_FILE);
  } catch {
    fs.writeFileSync(ADJUSTMENTS_FILE, JSON.stringify(all, null, 2), 'utf-8');
  }
}

export function recordStockAdjustment(input: {
  storeId: string;
  productId: string;
  sku?: string;
  delta: number;
  quantityBefore: number;
  quantityAfter: number;
  reason?: string;
  actor?: string;
}): StockAdjustment {
  const storeId = normalizeTenantStoreId(input.storeId, 'artisancrafts');
  const quantityAfter = Math.max(0, Math.floor(Number(input.quantityAfter) || 0));
  const quantityBefore = Math.max(0, Math.floor(Number(input.quantityBefore) || 0));
  const adjustment: StockAdjustment = {
    id: `adj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    storeId,
    productId: String(input.productId),
    sku: input.sku ? String(input.sku) : undefined,
    delta: Math.floor(Number(input.delta) || quantityAfter - quantityBefore),
    quantityBefore,
    quantityAfter,
    reason: String(input.reason || 'Manual stock adjustment'),
    actor: String(input.actor || 'seller'),
    createdAt: new Date().toISOString(),
  };
  withLock(() => {
    const all = readAll();
    const list = Array.isArray(all[storeId]) ? all[storeId] : [];
    list.unshift(adjustment);
    all[storeId] = list.slice(0, 2000);
    writeAll(all);
  });
  return adjustment;
}

export function listStockAdjustments(rawStoreId: string, productId?: string, limit = 100): StockAdjustment[] {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const list = readAll()[storeId] || [];
  const filtered = productId ? list.filter((a) => a.productId === productId) : list;
  return filtered.slice(0, Math.max(1, Math.min(500, Math.floor(limit) || 100)));
}
