import fs from 'fs';
import path from 'path';
import { getStoreRankings, StoreRankingItem } from './store-ranking-service';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';

export interface RankSnapshot {
  date: string; // YYYY-MM-DD
  rank: number;
  categoryRank: number;
  popularityScore: number;
}

export interface SellerLeaderboardHub {
  storeId: string;
  store: StoreRankingItem | null;
  rank: number | null;
  categoryRank: number | null;
  totalStores: number;
  percentile: number | null;
  gapToAbove: { slug: string; name: string; popularityGap: number; revenueGapInr: number } | null;
  cushionBelow: { slug: string; name: string; popularityGap: number } | null;
  movement: { previousRank: number | null; delta: number | null; previousDate: string | null };
  history: RankSnapshot[];
  tips: string[];
  summary: Awaited<ReturnType<typeof getStoreRankings>>['summary'];
  lastSyncedAt: string;
}

const HISTORY_FILE = path.resolve(process.cwd(), 'data', 'store-rank-history.json');
const LOCK_FILE = `${HISTORY_FILE}.lock`;

function withHistoryLock<T>(fn: () => T): T {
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

function readHistory(): Record<string, RankSnapshot[]> {
  try {
    if (!fs.existsSync(HISTORY_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function recordTodaySnapshot(storeKey: string, snapshot: Omit<RankSnapshot, 'date'>): RankSnapshot[] {
  return withHistoryLock(() => {
    const all = readHistory();
    const list = Array.isArray(all[storeKey]) ? all[storeKey] : [];
    const today = new Date().toISOString().slice(0, 10);
    if (!list.some((s) => s.date === today)) {
      list.push({ date: today, ...snapshot });
      all[storeKey] = list.slice(-90);
      const dir = path.dirname(HISTORY_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const tmp = `${HISTORY_FILE}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(all, null, 2), 'utf-8');
      try {
        fs.renameSync(tmp, HISTORY_FILE);
      } catch {
        fs.writeFileSync(HISTORY_FILE, JSON.stringify(all, null, 2), 'utf-8');
      }
    }
    return all[storeKey];
  });
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildTips(mine: StoreRankingItem, all: StoreRankingItem[]): string[] {
  const tips: string[] = [];
  const m = mine.metrics;
  if (mine.rating > 0 && mine.rating < 4.5) tips.push(`Lift your rating (${mine.rating}/5) — collect more buyer reviews. Rating carries 15 of 100 popularity points.`);
  if (mine.reviewCount < 10) tips.push('Ask recent buyers to leave a review — review volume feeds your likes and rating signals.');
  if (m.productCount < Math.max(3, Math.floor(median(all.map((s) => s.metrics.productCount))))) tips.push('Add more live products — catalog depth earns popularity points and converts browsing traffic.');
  if (m.likes < median(all.map((s) => s.metrics.likes))) tips.push('Invite buyers to upvote your store on the leaderboard — likes add up to 5 popularity points.');
  if (m.deliveryScore < 80) tips.push(`Improve delivery SLAs (currently ${m.deliverySlaDays.toFixed(1)} days, ${m.onTimeRate.toFixed(1)}% on-time) — delivery quality is worth 15 points.`);
  if (m.complaintScore < 80) tips.push(`Resolve product complaints faster (${m.complaintsCount} recorded) — complaint handling is worth 5 points.`);
  if (m.membershipScore < 60) tips.push(`Your membership (${m.membershipPlan}) contributes only ${m.membershipScore}/100 — a higher plan adds up to 10 base points.`);
  if (m.growthPercent < 0) tips.push(`Revenue is trending down (${m.growthPercent}%). A promotion or new collection launch can reverse momentum.`);
  if (m.ordersCount === 0) tips.push('No active orders yet — share your storefront link and run a promotion to start climbing.');
  return tips.slice(0, 5);
}

export async function getSellerLeaderboardHub(rawStoreId: string): Promise<SellerLeaderboardHub> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const result = await getStoreRankings();
  const all = result.rankings;
  const mine = all.find((s) => isTenantMatch(s.slug, storeId) || isTenantMatch(s.id, storeId)) || null;

  const totalStores = result.summary.totalStores;
  if (!mine) {
    return {
      storeId,
      store: null,
      rank: null,
      categoryRank: null,
      totalStores,
      percentile: null,
      gapToAbove: null,
      cushionBelow: null,
      movement: { previousRank: null, delta: null, previousDate: null },
      history: [],
      tips: ['Publish your storefront and add products to appear on the leaderboard.'],
      summary: result.summary,
      lastSyncedAt: result.lastSyncedAt,
    };
  }

  const categoryPeers = all
    .filter((s) => s.categorySlug === mine.categorySlug)
    .sort((a, b) => a.rank - b.rank);
  const categoryRank = categoryPeers.findIndex((s) => s.slug === mine.slug) + 1;
  const belowCount = all.filter((s) => s.metrics.popularityScore < mine.metrics.popularityScore).length;
  const percentile = totalStores > 1 ? Math.round((belowCount / totalStores) * 1000) / 10 : 100;

  const above = all.find((s) => s.rank === mine.rank - 1) || null;
  const below = all.find((s) => s.rank === mine.rank + 1) || null;

  const history = recordTodaySnapshot(mine.slug, {
    rank: mine.rank,
    categoryRank,
    popularityScore: mine.metrics.popularityScore,
  });
  const previous = history.length >= 2 ? history[history.length - 2] : null;

  return {
    storeId,
    store: mine,
    rank: mine.rank,
    categoryRank,
    totalStores,
    percentile,
    gapToAbove: above
      ? {
          slug: above.slug,
          name: above.name,
          popularityGap: Math.round((above.metrics.popularityScore - mine.metrics.popularityScore) * 10) / 10,
          revenueGapInr: Math.max(0, above.metrics.totalRevenueInr - mine.metrics.totalRevenueInr),
        }
      : null,
    cushionBelow: below
      ? {
          slug: below.slug,
          name: below.name,
          popularityGap: Math.round((mine.metrics.popularityScore - below.metrics.popularityScore) * 10) / 10,
        }
      : null,
    movement: {
      previousRank: previous?.rank ?? null,
      delta: previous ? previous.rank - mine.rank : null,
      previousDate: previous?.date ?? null,
    },
    history,
    tips: buildTips(mine, all),
    summary: result.summary,
    lastSyncedAt: result.lastSyncedAt,
  };
}
