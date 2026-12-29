import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import {
  syncStoreDomainSettingToSupabase,
  fetchSupabaseDomainStates,
} from '@/lib/storage/supabase-settings-sync';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export interface MotionEffectsMap {
  toggleSquash: boolean;
  holdToConfirm: boolean;
  magneticButtons: boolean;
  tapPillGlide: boolean;
  skeletonHandoff: boolean;
  buttonToProgress: boolean;
  originAwareMenus: boolean;
  searchExpand: boolean;
  velocityTilt: boolean;
  liquidHearts: boolean;
}

export interface MotionConfig {
  enabled: boolean;
  preset: 'snappy' | 'luxury' | 'playful' | 'minimal';
  intensity: number; // 0.3 to 1.5
  speedMultiplier: number; // 0.5 to 1.8
  holdDurationMs: number; // 500 to 2500
  magneticStrengthPx: number; // 2 to 18
  tiltMaxDeg: number; // 2 to 14
  heartColor: string;
  respectReducedMotion: boolean;
  effects: MotionEffectsMap;
  updatedAt: string;
}

export const MOTION_EFFECT_META: Array<{
  key: keyof MotionEffectsMap;
  label: string;
  desc: string;
}> = [
  { key: 'toggleSquash', label: 'Toggle Squash', desc: 'Elastic squash & stretch spring on switches & checkboxes.' },
  { key: 'holdToConfirm', label: 'Hold to Confirm', desc: 'Press-and-hold progress fill on destructive actions.' },
  { key: 'magneticButtons', label: 'Magnetic Buttons', desc: 'Subtle cursor pull on primary CTAs (desktop hover).' },
  { key: 'tapPillGlide', label: 'Tap Pill Glide', desc: 'Spring-gliding active pill indicator across tabs & filters.' },
  { key: 'skeletonHandoff', label: 'Skeleton Handoff', desc: 'Smooth cross-fade from shimmer skeleton to live content.' },
  { key: 'buttonToProgress', label: 'Button to Progress', desc: 'Buttons morph smoothly into inline progress spinners.' },
  { key: 'originAwareMenus', label: 'Origin-Aware Menus', desc: 'Menus & popovers spring open from exact click origin.' },
  { key: 'searchExpand', label: 'Search Expand', desc: 'Fluid expanding search bar width & glow on focus.' },
  { key: 'velocityTilt', label: 'Velocity Tilt', desc: 'Subtle pointer-driven 3D tilt on product & hero cards.' },
  { key: 'liquidHearts', label: 'Liquid Hearts', desc: 'Gooey splash & burst animation on wishlist/like hearts.' },
];

export const MOTION_PRESETS: Record<MotionConfig['preset'], Partial<MotionConfig>> = {
  snappy: { intensity: 1.0, speedMultiplier: 1.15, magneticStrengthPx: 8, tiltMaxDeg: 6, holdDurationMs: 850 },
  luxury: { intensity: 0.75, speedMultiplier: 0.75, magneticStrengthPx: 5, tiltMaxDeg: 4, holdDurationMs: 1000 },
  playful: { intensity: 1.35, speedMultiplier: 1.25, magneticStrengthPx: 12, tiltMaxDeg: 9, holdDurationMs: 750 },
  minimal: { intensity: 0.45, speedMultiplier: 1.0, magneticStrengthPx: 3, tiltMaxDeg: 2, holdDurationMs: 900 },
};

export const DEFAULT_MOTION_CONFIG: MotionConfig = {
  enabled: true,
  preset: 'snappy',
  intensity: 1.0,
  speedMultiplier: 1.0,
  holdDurationMs: 900,
  magneticStrengthPx: 8,
  tiltMaxDeg: 6,
  heartColor: '#f43f5e',
  respectReducedMotion: true,
  effects: {
    toggleSquash: true,
    holdToConfirm: true,
    magneticButtons: true,
    tapPillGlide: true,
    skeletonHandoff: true,
    buttonToProgress: true,
    originAwareMenus: true,
    searchExpand: true,
    velocityTilt: true,
    liquidHearts: true,
  },
  updatedAt: new Date(0).toISOString(),
};

function clamp(num: unknown, min: number, max: number, fallback: number): number {
  const n = Number(num);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeMotionConfig(raw: any): MotionConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const presetRaw = String(src.preset || 'snappy').toLowerCase();
  const preset: MotionConfig['preset'] =
    presetRaw === 'luxury' || presetRaw === 'playful' || presetRaw === 'minimal' ? presetRaw : 'snappy';
  const rawEffects = src.effects && typeof src.effects === 'object' ? src.effects : {};
  const effects: MotionEffectsMap = {
    toggleSquash: rawEffects.toggleSquash !== false,
    holdToConfirm: rawEffects.holdToConfirm !== false,
    magneticButtons: rawEffects.magneticButtons !== false,
    tapPillGlide: rawEffects.tapPillGlide !== false,
    skeletonHandoff: rawEffects.skeletonHandoff !== false,
    buttonToProgress: rawEffects.buttonToProgress !== false,
    originAwareMenus: rawEffects.originAwareMenus !== false,
    searchExpand: rawEffects.searchExpand !== false,
    velocityTilt: rawEffects.velocityTilt !== false,
    liquidHearts: rawEffects.liquidHearts !== false,
  };
  const colorRaw = String(src.heartColor || DEFAULT_MOTION_CONFIG.heartColor).trim();
  const heartColor = /^#[0-9a-fA-F]{3,8}$/.test(colorRaw) ? colorRaw : DEFAULT_MOTION_CONFIG.heartColor;

  return {
    enabled: src.enabled !== false,
    preset,
    intensity: Number(clamp(src.intensity, 0.3, 1.5, 1.0).toFixed(2)),
    speedMultiplier: Number(clamp(src.speedMultiplier, 0.5, 1.8, 1.0).toFixed(2)),
    holdDurationMs: Math.round(clamp(src.holdDurationMs, 500, 2500, 900)),
    magneticStrengthPx: Math.round(clamp(src.magneticStrengthPx, 2, 18, 8)),
    tiltMaxDeg: Math.round(clamp(src.tiltMaxDeg, 2, 14, 6)),
    heartColor,
    respectReducedMotion: src.respectReducedMotion !== false,
    effects,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
  };
}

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
