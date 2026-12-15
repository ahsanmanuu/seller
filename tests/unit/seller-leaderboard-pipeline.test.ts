import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { toggleStoreLike } from '@/lib/data/store-ranking-service';
import { getSellerLeaderboardHub } from '@/lib/data/seller-leaderboard-service';
import { GET as sellerLeaderboardGet } from '@/app/api/seller/leaderboard/route';

describe('Leaderboard pipeline (public votes -> seller hub -> admin export)', () => {
  it('dedupes repeat votes per voter and flips correctly on switch', () => {
    const slug = `lbtest-${Date.now()}`;
    const voter = `test-voter-${Date.now()}`;
    // Seed above the zero floor (legacy anonymous votes) so switch arithmetic is deterministic.
    toggleStoreLike(slug, 1);
    toggleStoreLike(slug, 1);
    toggleStoreLike(slug, 1);
    const first = toggleStoreLike(slug, 1, voter);
    expect(first.alreadyVoted).toBeUndefined();

    const repeat = toggleStoreLike(slug, 1, voter);
    expect(repeat.likes).toBe(first.likes);
    expect(repeat.alreadyVoted).toBe(true);

    const switched = toggleStoreLike(slug, -1, voter);
    expect(switched.likes).toBe(first.likes - 2);
    expect(switched.alreadyVoted).toBeUndefined();

    const back = toggleStoreLike(slug, 1, voter);
    expect(back.likes).toBe(first.likes);
  });

  it('legacy toggle without voterKey still applies ±1 (existing contract)', () => {
    const first = toggleStoreLike('artisancrafts', 1);
    const reverted = toggleStoreLike('artisancrafts', -1);
    expect(reverted.likes).toBe(first.likes - 1);
  });

  it('seller hub resolves own rank, percentile, gap, tips and records today snapshot', async () => {
    const hub = await getSellerLeaderboardHub('artisancrafts');
    expect(hub.store).not.toBeNull();
    expect(hub.rank).toBeGreaterThanOrEqual(1);
    expect(hub.totalStores).toBeGreaterThanOrEqual(1);
    expect(hub.percentile).not.toBeNull();
    expect(Array.isArray(hub.tips)).toBe(true);
    const today = new Date().toISOString().slice(0, 10);
    expect(hub.history.some((h) => h.date === today)).toBe(true);
  }, 60000);

  it('seller leaderboard route returns hub for explicit store', async () => {
    const res = await sellerLeaderboardGet(new NextRequest('http://localhost/api/seller/leaderboard?storeId=artisancrafts'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.storeId).toBe('artisancrafts');
  }, 60000);
});
