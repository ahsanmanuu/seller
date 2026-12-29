import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import {
  syncStoreDomainSettingToSupabase,
  fetchSupabaseDomainStates,
} from '@/lib/storage/supabase-settings-sync';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  DEFAULT_MOTION_CONFIG,
  sanitizeMotionConfig,
  type MotionConfig,
} from './motion-shared';

export * from './motion-shared';

export async function getStoreMotionConfig(rawStoreId: string): Promise<MotionConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  // 1. Try Prisma AppStateRecord
  try {
    const row = await (prisma as any).appStateRecord?.findUnique?.({
      where: { namespace_scopeKey: { namespace: 'seller_settings:motion', scopeKey: storeId } },
    });
    if (row?.payloadJson) {
      return sanitizeMotionConfig(JSON.parse(row.payloadJson));
    }
  } catch {}
  // 2. Try Supabase store_settings.settings.motion
  try {
    const allMotion = await fetchSupabaseDomainStates<Partial<MotionConfig>>('motion');
    const hit = allMotion.find((r) => normalizeTenantStoreId(r.storeId, '') === storeId);
    if (hit) return sanitizeMotionConfig(hit);
  } catch {}
  return { ...DEFAULT_MOTION_CONFIG, updatedAt: new Date().toISOString() };
}

export async function saveStoreMotionConfig(rawStoreId: string, patch: Partial<MotionConfig>): Promise<MotionConfig> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const current = await getStoreMotionConfig(storeId);
  const merged = sanitizeMotionConfig({
    ...current,
    ...patch,
    effects: {
      ...current.effects,
      ...(patch && patch.effects && typeof patch.effects === 'object' ? patch.effects : {}),
    },
    updatedAt: new Date().toISOString(),
  });
  await syncStoreDomainSettingToSupabase(storeId, 'motion', merged);
  return merged;
}

export function writeMotionConfigToPublishedDir(storeId: string, outputDir: string, config?: MotionConfig): void {
  try {
    const dataDir = path.join(outputDir, 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const safeCfg = sanitizeMotionConfig(config || DEFAULT_MOTION_CONFIG);
    fs.writeFileSync(path.join(dataDir, 'motion.json'), JSON.stringify(safeCfg, null, 2), 'utf-8');
  } catch {}
}
